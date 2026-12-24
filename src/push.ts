/**
 * Vybase Push (MASTER_PLAN item 13): notifications to your app's users.
 *
 * In a browser (and Android apps made from a site on Vybase):
 *   await zyv.push.enable();                      // asks permission, then this device gets notifications
 *   zyv.push.onMessage((m) => toast(m.title));    // while the app is open
 *   await zyv.push.subscribe("offers");           // topics
 * On your server or in a Vybase Function (secret key):
 *   await zyv.push.send({ title: "Your order is ready", url: "/orders/42", to: { users: [userId] } });
 *
 * The device follows the signed-in user: sign in and it gets that user's notifications, sign out and it only gets
 * ones sent to everyone or to its topics.
 */
import type { KeyValueStorage, Result } from "./index.js";

export interface PushMessage {
  id: string;
  title: string;
  body?: string | null;
  url?: string | null;
  image?: string | null;
  data?: Record<string, unknown>;
}
export type PushTarget =
  | {
      all: true;
    }
  | {
      users: string[];
    }
  | {
      topic: string;
    };
export interface SendPushInput {
  title: string;
  body?: string;
  /** Opened when the notification is tapped: a path of your app ("/orders/42") or a full https link. */
  url?: string;
  image?: string;
  data?: Record<string, unknown>;
  to: PushTarget;
  /** Send later (up to 30 days ahead). */
  sendAt?: string | Date;
}
export interface PushNotification {
  id: string;
  title: string;
  status: "scheduled" | "sending" | "sent" | "cancelled" | "failed";
  devices: number;
  delivered: number;
  in_app: number;
  failed: number;
  opened: number;
  send_at: string;
  sent_at: string | null;
  error: string | null;
  [k: string]: unknown;
}
export interface EnablePushOptions {
  /** Your service worker (default "/vybase-push-sw.js": sites on Vybase have it already). */
  serviceWorker?: string;
  topics?: string[];
  appVersion?: string;
}
type Raw = <T>(method: string, path: string, body?: BodyInit, contentType?: string) => Promise<Result<T>>;
interface Ctx {
  raw: Raw;
  storage: KeyValueStorage;
  onAuthChange(fn: () => void): void;
  userId(): Promise<string | null>;
  channel(name: string): {
    on(kind: "broadcast", event: string, fn: (p: any) => void): unknown;
    subscribe(): Promise<void>;
    unsubscribe(): void;
  };
}

const DEVICE = "vybase-push-device";
const json = (v: unknown) => JSON.stringify(v);
const fail = (code: string, message: string) => ({ data: null, error: { code, message, status: 0 } });
function urlB64ToBytes(s: string) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (ch: any) => ch.charCodeAt(0));
}

export function createPush(ctx: Ctx) {
  const g = globalThis as typeof globalThis & { navigator?: Navigator; Notification?: typeof Notification };
  const listeners = new Set<(m: PushMessage) => void>();
  const opened = new Set<(m: PushMessage) => void>();
  const seen: string[] = [];
  let live: { uid: string; ch: ReturnType<Ctx["channel"]> } | null = null;
  const emit = (m: PushMessage) => {
    if (!m?.id || seen.includes(m.id)) return;
    seen.push(m.id);
    if (seen.length > 50) seen.shift();
    for (const fn of listeners) fn(m);
  };
  /** While the app is open: the signed-in user's live channel. */
  async function follow() {
    if (!listeners.size) return;
    const uid = await ctx.userId();
    if (live?.uid === uid) return;
    live?.ch.unsubscribe();
    live = null;
    if (!uid) return;
    const ch = ctx.channel(`user-${uid}`);
    ch.on("broadcast", "push", (p: any) => emit(p as PushMessage));
    live = { uid, ch };
    void ch.subscribe();
  }
  if (g.navigator?.serviceWorker?.addEventListener) {
    g.navigator.serviceWorker.addEventListener("message", (e: MessageEvent) => {
      if (e.data?.vybasePush) emit(e.data.vybasePush);
      if (e.data?.vybasePushOpened) for (const fn of opened) fn(e.data.vybasePushOpened);
    });
  }
  ctx.onAuthChange(() => {
    void (async () => {
      const id = await ctx.storage.get(DEVICE);
      if (id) await ctx.raw("PUT", `/v1/push/devices/${encodeURIComponent(id)}`, "{}", "application/json");
      await follow();
    })();
  });
  async function register(p: { platform: string; subscription?: unknown; token?: string; topics?: string[]; appVersion?: string }) {
    const r = await ctx.raw<{ id: string }>(
      "POST",
      "/v1/push/devices",
      json({ platform: p.platform, subscription: p.subscription, token: p.token, topics: p.topics, app_version: p.appVersion }),
      "application/json",
    );
    if (r.data) await ctx.storage.set(DEVICE, r.data.id);
    return r;
  }
  async function deviceOr<T>(fn: (id: string) => Promise<Result<T>>): Promise<Result<T>> {
    const id = await ctx.storage.get(DEVICE);
    if (!id) return fail("push_not_enabled", "Notifications aren't turned on on this device yet: call zyv.push.enable() first.");
    return fn(id);
  }
  return {
    /** True when this browser can get notifications at all. */
    isSupported() {
      return Boolean(g.navigator?.serviceWorker && (g as { PushManager?: unknown }).PushManager && g.Notification);
    },
    /** "granted", "denied" or "default" (not asked yet). */
    permission() {
      return g.Notification?.permission ?? "denied";
    },
    /**
     * Browsers: asks the person for permission (call it from a button tap), then registers this device.
     * Sites on Vybase hosting already serve the service worker; elsewhere add a file /vybase-push-sw.js with one line:
     * importScripts("https://<your Vybase API>/v1/push-sw.js");
     */
    async enable(opts: EnablePushOptions = {}) {
      if (!this.isSupported()) return fail("push_unsupported", "This browser can't get notifications.");
      const perm = await g.Notification!.requestPermission();
      if (perm !== "granted") return fail("push_permission_denied", "Notifications were not allowed. They can be allowed again in the browser's site settings.");
      const cfg = await ctx.raw<{ web_public_key: string }>("GET", "/v1/push/config");
      if (cfg.error) return cfg;
      try {
        const reg = await g.navigator!.serviceWorker.register(opts.serviceWorker ?? "/vybase-push-sw.js");
        await g.navigator!.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToBytes(cfg.data.web_public_key) });
        const r = await register({ platform: "web", subscription: sub.toJSON(), topics: opts.topics, appVersion: opts.appVersion });
        await follow();
        return r;
      } catch (e: any) {
        return fail("push_unsupported", `Couldn't turn on notifications: ${(e as Error).message}`);
      }
    },
    /** Native apps (Android): register the device's push token from your Android push setup. */
    register: (p: { platform: "android"; token: string; topics?: string[]; appVersion?: string }) => register(p),
    /** Stop notifications on this device (it forgets the device). */
    async disable() {
      const id = await ctx.storage.get(DEVICE);
      if (!id) return { data: { deleted: true as const }, error: null };
      const r = await ctx.raw<{ deleted: true }>("DELETE", `/v1/push/devices/${encodeURIComponent(id)}`);
      await ctx.storage.remove(DEVICE);
      try {
        const reg = await g.navigator?.serviceWorker?.getRegistration?.();
        await (await reg?.pushManager?.getSubscription())?.unsubscribe();
      } catch {
        /* nothing to undo */
      }
      return r;
    },
    /** This device's id (null until enabled). */
    deviceId: async () => (await ctx.storage.get(DEVICE)) ?? null,
    subscribe: (topic: string) => deviceOr<{ topics: string[] }>((id: any) => ctx.raw("POST", `/v1/push/devices/${encodeURIComponent(id)}/topics`, json({ subscribe: [topic] }), "application/json")),
    unsubscribe: (topic: string) =>
      deviceOr<{ topics: string[] }>((id: any) => ctx.raw("POST", `/v1/push/devices/${encodeURIComponent(id)}/topics`, json({ unsubscribe: [topic] }), "application/json")),
    /** Notifications that arrive while the app is open (shown by you, not by the system). Returns a function to stop. */
    onMessage(fn: (m: PushMessage) => void) {
      listeners.add(fn);
      void follow();
      return () => {
        listeners.delete(fn);
        if (!listeners.size) {
          live?.ch.unsubscribe();
          live = null;
        }
      };
    },
    /** A notification was tapped (web: the app was already open). */
    onOpened(fn: (m: PushMessage) => void) {
      opened.add(fn);
      return () => void opened.delete(fn);
    },
    /** Counts a tap you handled yourself (native apps). */
    opened: (id: string) => ctx.raw<null>("POST", "/v1/push/opened", json({ id }), "application/json"),
    /** Server or Function only (secret key): send now or later. */
    async send(m: SendPushInput) {
      const body = { title: m.title, body: m.body, url: m.url, image: m.image, data: m.data, to: m.to, send_at: m.sendAt ? new Date(m.sendAt).toISOString() : undefined };
      const r = await ctx.raw<{ notification: PushNotification }>("POST", "/v1/push/send", json(body), "application/json");
      return r.error ? r : { data: r.data.notification, error: null };
    },
    /** Server only: one notification's status and counts. */
    async get(id: string) {
      const r = await ctx.raw<{ notification: PushNotification }>("GET", `/v1/push/sends/${encodeURIComponent(id)}`);
      return r.error ? r : { data: r.data.notification, error: null };
    },
    /** Server only: cancel a scheduled notification. */
    async cancel(id: string) {
      const r = await ctx.raw<{ notification: PushNotification }>("DELETE", `/v1/push/sends/${encodeURIComponent(id)}`);
      return r.error ? r : { data: r.data.notification, error: null };
    },
  };
}
export type Push = ReturnType<typeof createPush>;
