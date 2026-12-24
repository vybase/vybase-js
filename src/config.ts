/**
 * Remote config, feature flags and A/B tests (MASTER_PLAN item 22): values you change in the console without
 * shipping a new version of the app.
 *
 *   await zyv.config.fetch({ defaults: { welcome_text: "Hi!", new_checkout: false } });
 *   if (zyv.config.get("new_checkout", false)) showNewCheckout();
 *   zyv.analytics.track("purchase");   // the goal of an A/B test is one of your analytics events
 *
 * Values are kept on the device, so the app starts with the last ones even offline; fetch() asks again only when they
 * are older than the time the server sets (5 minutes), unless you pass { force: true }.
 */
import type { KeyValueStorage, Result } from "./index.js";

export type ConfigValue = string | number | boolean | null | Record<string, unknown> | unknown[];
export interface ConfigFetchOptions {
  /** Used for keys the server doesn't have (and before the first fetch). */
  defaults?: Record<string, ConfigValue>;
  /** Ask the server even when the kept values are fresh. */
  force?: boolean;
  /** Your app's version, for rules like "version 2.0 and up". */
  appVersion?: string;
  /** "web" in browsers by default; "android" / "ios" / "desktop" for native apps. */
  platform?: "web" | "android" | "ios" | "desktop" | "server";
  /** Your own facts about this user or device for rules, e.g. { plan: "gold", city: "Pune" }. */
  attributes?: Record<string, string | number | boolean>;
}
export interface RemoteConfig {
  /** Gets the values for this device (kept ones when they are fresh). Never throws: on an error the kept values stay. */
  fetch(opts: ConfigFetchOptions): Promise<Result<Record<string, ConfigValue>>>;
  /** One value; `fallback` when the key isn't there. */
  get<T extends ConfigValue>(key: string, fallback: T): T;
  get(key: string): ConfigValue | undefined;
  /** Every value (defaults first, server values over them). */
  getAll(): Record<string, ConfigValue>;
  /** The A/B test variant this device got for a key, if it is in a test. */
  variant(key: string): string | null;
  /** Called after new values arrive. Returns a function that stops listening. */
  onChange(fn: (values: Record<string, ConfigValue>) => void): () => void;
}
interface Ctx {
  key: string;
  storage: KeyValueStorage;
  raw: <T>(method: string, path: string, body?: string, contentType?: string) => Promise<Result<T>>;
}

const rand = (n: number) => {
  const a = new Uint8Array(n);
  globalThis.crypto.getRandomValues(a);
  return Array.from(a, (b: any) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
};

export function createConfig(
  ctx: Ctx & {
    userId: () => Promise<string | null>;
  },
): RemoteConfig {
  const keptKey = `zyv-rc-${ctx.key.slice(0, 12)}`;
  /** The same device id analytics uses, so A/B test goals (analytics events) match the device's variant. */
  const visitorKey = `zyv-an-${ctx.key.slice(0, 12)}-id`;
  let defaults: Record<string, ConfigValue> = {};
  let kept: { values: Record<string, ConfigValue>; experiments: Record<string, string>; at: number; ttl: number; user: string | null } | null = null;
  let loaded = false;
  const listeners = new Set<(values: Record<string, ConfigValue>) => void>();
  const browser = typeof globalThis.document !== "undefined";

  async function load() {
    if (loaded) return;
    loaded = true;
    const s = await ctx.storage.get(keptKey);
    if (s)
      try {
        kept = JSON.parse(s) as typeof kept;
      } catch {
        kept = null;
      }
  }
  async function visitor() {
    let v = await ctx.storage.get(visitorKey);
    if (!v || !/^[A-Za-z0-9_-]{8,64}$/.test(v)) {
      v = rand(20);
      await ctx.storage.set(visitorKey, v);
    }
    return v;
  }
  const all = () => ({ ...defaults, ...(kept?.values ?? {}) });
  const api: RemoteConfig = {
    async fetch(opts: any = {}) {
      if (opts.defaults) defaults = { ...defaults, ...opts.defaults };
      await load();
      const user = await ctx.userId();
      if (!opts.force && kept && kept.user === user && Date.now() - kept.at < kept.ttl * 1000) return { data: all(), error: null };
      const r = await ctx.raw<{ values: Record<string, ConfigValue>; experiments: Record<string, string>; ttl: number }>(
        "POST",
        "/v1/config",
        JSON.stringify({
          visitor: await visitor(),
          platform: opts.platform ?? (browser ? "web" : undefined),
          app_version: opts.appVersion,
          attributes: opts.attributes ?? {},
        }),
        "application/json",
      );
      if (r.error) return kept ? { data: all(), error: null } : { data: null, error: r.error };
      kept = { values: r.data.values, experiments: r.data.experiments, at: Date.now(), ttl: r.data.ttl, user };
      await ctx.storage.set(keptKey, JSON.stringify(kept));
      const v = all();
      listeners.forEach((fn: any) => {
        try {
          fn(v);
        } catch {
          /* a listener's error is the app's */
        }
      });
      return { data: v, error: null };
    },
    get(key: string, fallback?: ConfigValue) {
      const v = all();
      return (key in v ? v[key] : fallback) as never;
    },
    getAll: all,
    variant: (key: any) => kept?.experiments[key] ?? null,
    onChange(fn: any) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  void load();
  return api;
}
