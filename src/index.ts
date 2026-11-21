/**
 * Vybase JavaScript SDK.
 *
 *   import { createClient } from "@vybase/js";
 *   const zyv = createClient("https://auth.zyvraone.site", "pk_...");
 *   const { data, error } = await zyv.auth.signUp({ email, password });
 *
 * Every method resolves to { data, error } and never throws for API errors. `error.code` is stable —
 * branch on it, not on `message`.
 */

export interface ZyvUser {
  id: string;
  email: string | null;
  email_verified: boolean;
  phone: string | null;
  phone_verified: boolean;
  metadata: Record<string, unknown>;
  providers: string[];
  banned: boolean;
  created_at: string;
  last_sign_in_at: string | null;
}

export interface ZyvSession {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
  expires_in: number;
  /** Epoch milliseconds when the access token expires. */
  expires_at: number;
  user: ZyvUser;
}

export interface ZyvError {
  code: string;
  message: string;
  status: number;
}

export type Result<T> = { data: T; error: null } | { data: null; error: ZyvError };
export type AuthResult = Result<{ user: ZyvUser; session: ZyvSession | null; verification_required?: boolean; type?: "recovery" }>;
/** "vybase" is the product name; "zyvraon" is the same provider (accepted for older apps). */
export type Provider = "google" | "vybase" | "zyvraon";
export type AuthEvent = "SIGNED_IN" | "SIGNED_OUT" | "TOKEN_REFRESHED" | "USER_UPDATED" | "PASSWORD_RECOVERY";

export interface AuthSettings {
  email_password: boolean;
  email_otp: boolean;
  require_email_verification: boolean;
  google: boolean;
  google_client_ids: string[];
  sms: boolean;
  whatsapp: boolean;
  /** "Continue with Zyvraon" is on. */
  vybase: boolean;
  /** Same as `vybase` (older name). */
  zyvraon: boolean;
}

export interface KeyValueStorage {
  get(key: string): string | null | Promise<string | null>;
  set(key: string, value: string): void | Promise<void>;
  remove(key: string): void | Promise<void>;
}

export interface ClientOptions {
  /** Where the session is kept. Default: localStorage in browsers, memory elsewhere. */
  storage?: KeyValueStorage;
  /** Refresh the access token shortly before it expires. Default true. */
  autoRefresh?: boolean;
  /** In browsers, finish OAuth / email-link sign-ins found in the URL on startup. Default true. */
  detectSessionInUrl?: boolean;
  fetch?: typeof fetch;
  /** Where the hosted login page lives (Zyvraon Account). Default https://id.zyvraone.site */
  hostedUrl?: string;
}

interface RawAuth {
  user: ZyvUser;
  session: Omit<ZyvSession, "expires_at" | "user"> | null;
  verification_required?: boolean;
  type?: "recovery";
}

function memoryStorage(): KeyValueStorage {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) };
}

function browserStorage(): KeyValueStorage | null {
  try {
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    if (!ls) return null;
    const probe = "__zyv_probe__";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return { get: (k) => ls.getItem(k), set: (k, v) => ls.setItem(k, v), remove: (k) => ls.removeItem(k) };
  } catch {
    return null;
  }
}

function base64url(bytes: Uint8Array): string {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function pkcePair() {
  const verifier = base64url(globalThis.crypto.getRandomValues(new Uint8Array(48)));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return { verifier, challenge: base64url(new Uint8Array(digest)) };
}

const err = (code: string, message: string, status = 0): { data: null; error: ZyvError } => ({ data: null, error: { code, message, status } });

export function createClient(url: string, key: string, options: ClientOptions = {}) {
  if (!url) throw new Error("createClient: url is required, e.g. https://auth.zyvraone.site");
  if (!key) throw new Error("createClient: key is required — your project's publishable key (pk_…)");
  if (key.startsWith("sk_") && typeof (globalThis as { window?: unknown }).window !== "undefined") {
    console.warn("[zyvraon] A secret key (sk_…) is being used in a browser. Use the publishable key (pk_…) in client code.");
  }
  const base = url.replace(/\/+$/, "");
  const storage = options.storage ?? browserStorage() ?? memoryStorage();
  const doFetch = options.fetch ?? globalThis.fetch.bind(globalThis);
  const autoRefresh = options.autoRefresh ?? true;
  const storageKey = `zyv-auth-${key.slice(0, 12)}`;
  const verifierKey = `${storageKey}-pkce`;
  const listeners = new Set<(event: AuthEvent, session: ZyvSession | null) => void>();
  let refreshing: Promise<Result<ZyvSession>> | null = null;

  async function request<T>(method: string, path: string, body?: unknown, token?: string): Promise<Result<T>> {
    const headers: Record<string, string> = { "x-zyvraon-key": key };
    if (body !== undefined) headers["content-type"] = "application/json";
    if (token) headers.authorization = `Bearer ${token}`;
    let res: Response;
    try {
      res = await doFetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (e) {
      return err("network_error", String((e as Error)?.message ?? e));
    }
    if (res.status === 204) return { data: null as T, error: null };
    const json = (await res.json().catch(() => null)) as ({ error?: { code: string; message: string } } & T) | null;
    if (!res.ok) return err(json?.error?.code ?? "http_error", json?.error?.message ?? res.statusText, res.status);
    return { data: json as T, error: null };
  }

  async function load(): Promise<ZyvSession | null> {
    const raw = await storage.get(storageKey);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as ZyvSession;
    } catch {
      return null;
    }
  }

  function emit(event: AuthEvent, session: ZyvSession | null) {
    listeners.forEach((fn) => {
      try {
        fn(event, session);
      } catch (e) {
        console.error(e);
      }
    });
  }

  async function save(raw: RawAuth, event: AuthEvent): Promise<ZyvSession | null> {
    if (!raw.session) return null;
    const session: ZyvSession = { ...raw.session, expires_at: Date.now() + raw.session.expires_in * 1000, user: raw.user };
    await storage.set(storageKey, JSON.stringify(session));
    emit(event, session);
    return session;
  }

  async function clear() {
    await storage.remove(storageKey);
    emit("SIGNED_OUT", null);
  }

  async function toAuth(r: Result<RawAuth>, event: AuthEvent = "SIGNED_IN"): Promise<AuthResult> {
    if (r.error) return r;
    const ev = r.data.type === "recovery" ? "PASSWORD_RECOVERY" : event;
    const session = await save(r.data, ev);
    return { data: { user: r.data.user, session, verification_required: r.data.verification_required, type: r.data.type }, error: null };
  }

  async function currentToken(): Promise<Result<string>> {
    const s = await auth.getSession();
    if (s.error) return s;
    if (!s.data) return err("no_session", "Not signed in.", 401);
    return { data: s.data.access_token, error: null };
  }

  const auth = {
    /** Which sign-in methods this project has turned on — use it to render the sign-in screen. */
    getSettings: () => request<AuthSettings>("GET", "/v1/auth/settings"),

    signUp(p: { email: string; password: string; metadata?: Record<string, unknown>; redirectTo?: string }) {
      return request<RawAuth>("POST", "/v1/auth/signup", { email: p.email, password: p.password, metadata: p.metadata, redirect_to: p.redirectTo }).then((r) =>
        toAuth(r),
      );
    },

    signInWithPassword(p: { email: string; password: string }) {
      return request<RawAuth>("POST", "/v1/auth/login", p).then((r) => toAuth(r));
    },

    /** Sends a 6-digit code by email, SMS or WhatsApp. The account is created on first verify. */
    signInWithOtp(p: { email: string } | { phone: string; channel?: "auto" | "sms" | "whatsapp" }) {
      return request<{ sent: boolean; channel: string; expires_in: number }>("POST", "/v1/auth/otp/send", p);
    },

    verifyOtp(p: { email: string; code: string } | { phone: string; code: string }) {
      return request<RawAuth>("POST", "/v1/auth/otp/verify", p).then((r) => toAuth(r));
    },

    /** Sends the confirmation link again (only to accounts that are not confirmed yet). */
    resendVerification(p: { email: string; redirectTo?: string }) {
      return request<{ sent: boolean }>("POST", "/v1/auth/verify/resend", { email: p.email, redirect_to: p.redirectTo });
    },

    /** Emails a reset link. The link returns to `redirectTo` with ?code=…&type=recovery; then call updateUser({ password }). */
    resetPasswordForEmail(p: { email: string; redirectTo?: string }) {
      return request<{ sent: boolean }>("POST", "/v1/auth/recover", { email: p.email, redirect_to: p.redirectTo });
    },

    /**
     * Browser redirect to Google or Vybase. Returns the URL; in browsers it also navigates unless
     * `skipBrowserRedirect` is set (useful for mobile in-app browsers).
     */
    async signInWithOAuth(p: { provider: Provider; redirectTo?: string; skipBrowserRedirect?: boolean }): Promise<Result<{ url: string }>> {
      const { verifier, challenge } = await pkcePair();
      await storage.set(verifierKey, verifier);
      const u = new URL(`${base}/v1/auth/authorize`);
      const here = (globalThis as { location?: Location }).location;
      const redirectTo = p.redirectTo ?? (here ? `${here.origin}${here.pathname}` : "");
      if (!redirectTo) return err("redirect_required", "Pass redirectTo when not running in a browser.");
      u.search = new URLSearchParams({ provider: p.provider, redirect_to: redirectTo, code_challenge: challenge, apikey: key }).toString();
      const loc = (globalThis as { location?: Location }).location;
      if (!p.skipBrowserRedirect && loc) loc.assign(u.toString());
      return { data: { url: u.toString() }, error: null };
    },

    /**
     * The easiest way to add sign-in: send the user to Vybase's hosted login page (every method this project
     * has turned on, already designed). They come back to `redirectTo` — by default this very page — signed in.
     */
    async signInWithHostedPage(p: { redirectTo?: string; skipBrowserRedirect?: boolean } = {}): Promise<Result<{ url: string }>> {
      const loc = (globalThis as { location?: Location }).location;
      const redirectTo = p.redirectTo ?? (loc ? `${loc.origin}${loc.pathname}` : undefined);
      if (!redirectTo) return err("redirect_required", "Pass redirectTo when not running in a browser.");
      const { verifier, challenge } = await pkcePair();
      await storage.set(verifierKey, verifier);
      const u = new URL(`${(options.hostedUrl ?? "https://id.zyvraone.site").replace(/\/+$/, "")}/login/${encodeURIComponent(key)}`);
      u.search = new URLSearchParams({ redirect_to: redirectTo, code_challenge: challenge, api: base }).toString();
      if (!p.skipBrowserRedirect && loc) loc.assign(u.toString());
      return { data: { url: u.toString() }, error: null };
    },

    /** Finishes a redirect sign-in: OAuth, email confirmation or password recovery link. */
    async exchangeCodeForSession(code: string): Promise<AuthResult> {
      const verifier = (await storage.get(verifierKey)) ?? undefined;
      const r = await request<RawAuth>("POST", "/v1/auth/token", { code, code_verifier: verifier });
      if (!r.error) await storage.remove(verifierKey);
      return toAuth(r);
    },

    /** Native apps: sign in with a Google ID token obtained on the device. */
    signInWithIdToken(p: { provider: "google"; token: string; nonce?: string }) {
      return request<RawAuth>("POST", "/v1/auth/idtoken", { provider: p.provider, id_token: p.token, nonce: p.nonce }).then((r) => toAuth(r));
    },

    /** The stored session, refreshed first when the access token is about to expire. */
    async getSession(): Promise<Result<ZyvSession | null>> {
      const s = await load();
      if (!s) return { data: null, error: null };
      if (autoRefresh && s.expires_at - Date.now() < 60_000) {
        const r = await auth.refreshSession();
        if (r.error && r.error.status === 0) return { data: s, error: null }; // offline: keep the old one
        return r;
      }
      return { data: s, error: null };
    },

    refreshSession(): Promise<Result<ZyvSession>> {
      // One refresh at a time: a refresh token is single-use.
      refreshing ??= (async (): Promise<Result<ZyvSession>> => {
        const s = await load();
        if (!s) return err("no_session", "Not signed in.", 401);
        const r = await request<RawAuth>("POST", "/v1/auth/refresh", { refresh_token: s.refresh_token });
        if (r.error) {
          if (r.error.code === "refresh_conflict") {
            // Another tab refreshed this session a moment ago: pick up its newer tokens from shared storage.
            for (const wait of [0, 800]) {
              if (wait) await new Promise((res) => setTimeout(res, wait));
              const latest = await load();
              if (latest && latest.refresh_token !== s.refresh_token) return { data: latest, error: null };
            }
            return r;
          }
          if (r.error.status === 401) await clear();
          return r;
        }
        return { data: (await save(r.data, "TOKEN_REFRESHED"))!, error: null };
      })().finally(() => {
        refreshing = null;
      });
      return refreshing;
    },

    /** Fetches the user from the server (always fresh). */
    async getUser(): Promise<Result<ZyvUser>> {
      const t = await currentToken();
      if (t.error) return t;
      const r = await request<{ user: ZyvUser }>("GET", "/v1/auth/user", undefined, t.data);
      return r.error ? r : { data: r.data.user, error: null };
    },

    async updateUser(p: { metadata?: Record<string, unknown>; password?: string }): Promise<Result<ZyvUser>> {
      const t = await currentToken();
      if (t.error) return t;
      const r = await request<{ user: ZyvUser }>("PATCH", "/v1/auth/user", p, t.data);
      if (r.error) return r;
      const s = await load();
      if (s) {
        const next = { ...s, user: r.data.user };
        await storage.set(storageKey, JSON.stringify(next));
        emit("USER_UPDATED", next);
      }
      return { data: r.data.user, error: null };
    },

    /** scope "global" signs out every device. */
    async signOut(opts: { scope?: "local" | "global" } = {}): Promise<{ error: ZyvError | null }> {
      const s = await load();
      let error: ZyvError | null = null;
      if (s) {
        const r = await request<null>("POST", `/v1/auth/logout${opts.scope === "global" ? "?scope=global" : ""}`, undefined, s.access_token);
        error = r.error && r.error.status !== 401 ? r.error : null;
      }
      await clear();
      return { error };
    },

    onAuthStateChange(fn: (event: AuthEvent, session: ZyvSession | null) => void) {
      listeners.add(fn);
      return { unsubscribe: () => void listeners.delete(fn) };
    },

    /** Server-side user management. Needs the secret key (sk_…) — never ship it to browsers or apps. */
    admin: {
      listUsers: (p: { q?: string; page?: number; perPage?: number } = {}) => {
        const qs = new URLSearchParams();
        if (p.q) qs.set("q", p.q);
        if (p.page) qs.set("page", String(p.page));
        if (p.perPage) qs.set("per_page", String(p.perPage));
        return request<{ users: ZyvUser[]; total: number; page: number; per_page: number }>("GET", `/v1/auth/admin/users?${qs}`);
      },
      getUser: (id: string) => request<{ user: ZyvUser }>("GET", `/v1/auth/admin/users/${encodeURIComponent(id)}`).then(unwrapUser),
      createUser: (p: { email?: string; phone?: string; password?: string; email_confirmed?: boolean; phone_confirmed?: boolean; metadata?: Record<string, unknown> }) =>
        request<{ user: ZyvUser }>("POST", "/v1/auth/admin/users", p).then(unwrapUser),
      updateUser: (id: string, p: { password?: string; metadata?: Record<string, unknown>; replace_metadata?: boolean; banned?: boolean; email_confirmed?: boolean }) =>
        request<{ user: ZyvUser }>("PATCH", `/v1/auth/admin/users/${encodeURIComponent(id)}`, p).then(unwrapUser),
      deleteUser: (id: string) => request<null>("DELETE", `/v1/auth/admin/users/${encodeURIComponent(id)}`),
      signOutUser: (id: string) => request<null>("POST", `/v1/auth/admin/users/${encodeURIComponent(id)}/logout`),
    },
  };

  function unwrapUser(r: Result<{ user: ZyvUser }>): Result<ZyvUser> {
    return r.error ? r : { data: r.data.user, error: null };
  }

  // Finish a redirect sign-in automatically when the page loads with ?code=.
  if ((options.detectSessionInUrl ?? true) && typeof (globalThis as { location?: Location }).location !== "undefined") {
    const loc = (globalThis as { location: Location }).location;
    const params = new URLSearchParams(loc.search);
    const code = params.get("code");
    if (code && code.length >= 20) {
      void auth.exchangeCodeForSession(code).then(() => {
        params.delete("code");
        params.delete("type");
        const h = (globalThis as { history?: History }).history;
        const qs = params.toString();
        h?.replaceState(h.state, "", `${loc.pathname}${qs ? `?${qs}` : ""}${loc.hash}`);
      });
    }
  }

  const g = globalThis as { window?: Window; document?: Document };
  if (g.window && g.document) {
    const doc = g.document;
    // Keep the access token fresh in the background, so API calls never wait on a refresh.
    if (autoRefresh) {
      const tick = async () => {
        if (doc.visibilityState === "hidden") return;
        const s = await load();
        if (s && s.expires_at - Date.now() < 120_000) await auth.refreshSession();
      };
      setInterval(() => void tick(), 30_000);
      doc.addEventListener("visibilitychange", () => void tick());
    }
    // Sign-in / sign-out / refresh in one tab updates every other tab of the same app.
    if (!options.storage) {
      g.window.addEventListener("storage", (e: StorageEvent) => {
        if (e.key !== storageKey) return;
        let next: ZyvSession | null = null;
        try {
          next = e.newValue ? (JSON.parse(e.newValue) as ZyvSession) : null;
        } catch {
          next = null;
        }
        emit(!next ? "SIGNED_OUT" : e.oldValue ? "TOKEN_REFRESHED" : "SIGNED_IN", next);
      });
    }
  }

  return { auth };
}

export type VybaseClient = ReturnType<typeof createClient>;
