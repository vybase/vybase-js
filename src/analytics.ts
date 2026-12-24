/**
 * App analytics (MASTER_PLAN item 11): how an app is used, counted by Vybase with no extra tool.
 * On by default in browsers: a visit (session), page views, errors, and your own events with `zyv.analytics.track()`.
 * No names, emails or IP addresses are kept: a random id per device, the page, the device type and the city.
 * Nothing is shown to the app's users. The developer sees it's on in the console (and can turn it off there), or turns
 * it off in code with createClient(url, key, { analytics: false }); zyv.analytics.optOut() stops it for one device
 * (for an app that offers its users that choice).
 */
import type { KeyValueStorage } from "./index.js";

export interface AnalyticsOptions {
  /** Default: true in browsers, false elsewhere (servers, tests). */
  enabled?: boolean;
  /** Count page views on navigation (history and back/forward). Default true. */
  pageViews?: boolean;
  /** Count errors the page doesn't catch. Default true. */
  errors?: boolean;
  /** Your app's version (shown in the console's Versions list). */
  appVersion?: string;
}
type Props = Record<string, string | number | boolean | null>;
export interface Analytics {
  /** Counts an event of your own, e.g. track("purchase", { plan: "pro", amount: 499 }). */
  track(name: string, props?: Props): void;
  /** Counts a screen or page view (pages are counted by themselves in browsers). */
  screen(name: string, props?: Props): void;
  /** Stops counting on this device (remembered). */
  optOut(): Promise<void>;
  /** Counts again on this device. */
  optIn(): Promise<void>;
  /** True when this device has turned analytics off (or the app did). */
  isOptedOut(): Promise<boolean>;
  /** Sends what is waiting now (it is sent every few seconds and when the page is hidden anyway). */
  flush(): Promise<void>;
}
interface Ctx {
  base: string;
  key: string;
  storage: KeyValueStorage;
  doFetch: typeof fetch;
  token: () => Promise<string | null>;
  options: AnalyticsOptions;
}

const SESSION_IDLE = 30 * 60 * 1000;
const rand = (n: number) => {
  const a = new Uint8Array(n);
  globalThis.crypto.getRandomValues(a);
  return Array.from(a, (b: any) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
};
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);

export function createAnalytics(ctx: Ctx): Analytics {
  const g = globalThis as typeof globalThis & {
    window?: Window;
    document?: Document;
    navigator?: Navigator & { globalPrivacyControl?: boolean };
  };
  const browser = typeof g.window !== "undefined" && typeof g.document !== "undefined";
  const enabled = ctx.options.enabled ?? browser;
  const prefix = `zyv-an-${ctx.key.slice(0, 12)}`;
  let queue: Record<string, unknown>[] = [];
  let visitor: string | null = null;
  let session = rand(16);
  let lastSeen = 0;
  let off: boolean | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  async function isOff() {
    if (!enabled) return true;
    if (off === null) off = (await ctx.storage.get(`${prefix}-off`)) === "1" || g.navigator?.globalPrivacyControl === true;
    return off;
  }
  async function visitorId() {
    if (visitor) return visitor;
    visitor = await ctx.storage.get(`${prefix}-id`);
    if (!visitor || !/^[A-Za-z0-9_-]{8,64}$/.test(visitor)) {
      visitor = rand(20);
      await ctx.storage.set(`${prefix}-id`, visitor);
    }
    return visitor;
  }
  function push(e: Record<string, unknown>) {
    void (async () => {
      if (await isOff()) return;
      const now = Date.now();
      if (now - lastSeen > SESSION_IDLE) {
        if (lastSeen) session = rand(16);
        queue.push({ type: "session", at: new Date(now).toISOString() });
      }
      lastSeen = now;
      if (e.type !== "session") queue.push({ ...e, at: new Date(now).toISOString() });
      if (queue.length >= 20) void flush();
      else if (!timer) timer = setTimeout(() => void flush(), 5000);
    })();
  }
  async function flush() {
    if (timer) clearTimeout(timer);
    timer = null;
    if (!queue.length || (await isOff())) {
      queue = [];
      return;
    }
    const events = queue.splice(0, 50);
    const headers: Record<string, string> = { "content-type": "application/json", "x-zyvraon-key": ctx.key };
    const token = await ctx.token().catch(() => null);
    if (token) headers.authorization = `Bearer ${token}`;
    const body = JSON.stringify({
      visitor: await visitorId(),
      session,
      platform: "web",
      ...(ctx.options.appVersion ? { app_version: clip(ctx.options.appVersion, 40) } : {}),
      events,
    });
    try {
      await ctx.doFetch(`${ctx.base}/v1/analytics/events`, { method: "POST", headers, body, keepalive: true });
    } catch {
      /* offline: these few events are dropped, the app carries on */
    }
    if (queue.length) await flush();
  }
  const api: Analytics = {
    track: (name: any, props?: any) => push({ type: "event", name: clip(String(name), 300), props }),
    screen: (name: any, props?: any) => push({ type: "screen", name: clip(String(name), 300), props }),
    async optOut() {
      off = true;
      queue = [];
      await ctx.storage.set(`${prefix}-off`, "1");
    },
    async optIn() {
      await ctx.storage.remove(`${prefix}-off`);
      off = null;
    },
    isOptedOut: isOff,
    flush,
  };
  if (enabled && browser) {
    const w = g.window!;
    const page = () => api.screen(w.location.pathname || "/");
    page();
    if (ctx.options.pageViews !== false) {
      let last = w.location.pathname;
      const changed = () => {
        if (w.location.pathname === last) return;
        last = w.location.pathname;
        page();
      };
      for (const m of ["pushState", "replaceState"] as const) {
        const orig = w.history[m].bind(w.history);
        w.history[m] = (...a: Parameters<History["pushState"]>) => {
          orig(...a);
          changed();
        };
      }
      w.addEventListener("popstate", changed);
    }
    if (ctx.options.errors !== false) {
      w.addEventListener("error", (e: any) =>
        push({ type: "error", name: clip(String(e.message || "Error"), 300), props: e.filename ? { source: clip(`${e.filename}:${e.lineno}`, 200) } : undefined }),
      );
      w.addEventListener("unhandledrejection", (e: any) =>
        push({ type: "error", name: clip(String((e.reason as { message?: string } | undefined)?.message ?? e.reason ?? "Unhandled promise"), 300) }),
      );
    }
    g.document!.addEventListener("visibilitychange", () => {
      if (g.document!.visibilityState === "hidden") void flush();
    });
  }
  return api;
}
