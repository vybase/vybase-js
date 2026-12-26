import { createAnalytics, type Analytics, type AnalyticsOptions } from "./analytics.js";
import { createPush } from "./push.js";
import { createConfig } from "./config.js";
import { createCalls } from "./calls.js";
import { createAi } from "./ai.js";
import { createQueues, createWorkflows } from "./queues.js";
import { mountCallUI, type CallUIOptions } from "./call-ui.js";
export { workflow } from "./workflow.js";
export type { Push, PushMessage, PushNotification, PushTarget, SendPushInput, EnablePushOptions } from "./push.js";
export type { Call, CallInfo, CallEvent, Caller, IncomingCall, IceServer, CallState } from "./calls.js";
export type { CallUIOptions } from "./call-ui.js";
export type { AiMessage, AiChatOptions, AiReply, AiUsage, AiStream } from "./ai.js";
export type { QueueMessage, SendOptions, WorkflowRun } from "./queues.js";
export type { RemoteConfig, ConfigValue, ConfigFetchOptions } from "./config.js";
export type { Analytics, AnalyticsOptions } from "./analytics.js";
/**
 * Vybase JavaScript SDK.
 *
 *   import { createClient } from "@vybase/js";
 *   const zyv = createClient("https://api.vybase.in", "pk_...");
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
    /** Set only by the developer (console) or your server (secret key): { role: "admin" } is auth.role in database rules. */
    app_metadata?: Record<string, unknown>;
    providers: string[];
    /** A guest (signInAnonymously) that hasn't linked an email, phone or provider yet. */
    is_anonymous?: boolean;
    banned: boolean;
    created_at: string;
    last_sign_in_at: string | null;
}
export interface Passkey {
    id: string;
    name: string;
    /** "multiDevice" = synced (phone/password manager), "singleDevice" = a security key. */
    device_type: string | null;
    backed_up: boolean;
    created_at: string;
    last_used_at: string | null;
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
export type Result<T> = ({
    data: T;
    error: null;
} | {
    data: null;
    error: ZyvError;
}) & {
    /** Offline mode: the answer came from the device because the network is down. */
    fromCache?: boolean;
    /** Offline mode: this write is on the device and will be sent when the app is back online. */
    pending?: boolean;
};
export type AuthResult = Result<{
    user: ZyvUser;
    session: ZyvSession | null;
    verification_required?: boolean;
    type?: "recovery";
    /**
     * Two-factor sign-in: the first step was right, now the second. `required: "verify"` → ask for the 6-digit code
     * from the authenticator app and call `auth.mfa.verify({ token, code })`. `required: "enroll"` → this app requires
     * 2FA and the user has none yet: `auth.mfa.enroll({ token })`, show the QR code, then `auth.mfa.verifyEnrollment`.
     */
    mfa?: MfaChallenge;
}>;
export interface MfaChallenge {
    required: "verify" | "enroll";
    token: string;
    expires_in: number;
    factors: {
        id: string;
        type: "totp";
        friendly_name: string | null;
    }[];
}
export interface MfaFactor {
    id: string;
    type: "totp";
    friendly_name: string | null;
    status: "unverified" | "verified";
    created_at: string;
    last_used_at: string | null;
}
export interface MfaEnrollment {
    id: string;
    type: "totp";
    friendly_name: string | null;
    /** For typing in by hand when the QR code can't be scanned. */
    secret: string;
    /** otpauth:// link (on a phone, opening it adds the account to the authenticator app). */
    uri: string;
    /** An SVG image as a data: URL: <img src={qr_code}>. */
    qr_code: string;
}
/** "vybase" is the product name; "zyvraon" is the same provider (accepted for older apps). */
/** Redirect sign-in providers. GitHub, Microsoft, Facebook and Discord work with zero setup (Vybase's shared apps) or the app's own keys. */
export type Provider = "google" | "github" | "microsoft" | "facebook" | "discord" | "vybase" | "zyvraon";
export type AuthEvent = "SIGNED_IN" | "SIGNED_OUT" | "TOKEN_REFRESHED" | "USER_UPDATED" | "PASSWORD_RECOVERY";
export interface AuthSettings {
    /** Guest sign-in (signInAnonymously) is on. */
    anonymous?: boolean;
    /** Passkey sign-in (signInWithPasskey) is on. */
    passkey?: boolean;
    /** Sign-in by email link (signInWithMagicLink). */
    magic_link?: boolean;
    email_password: boolean;
    email_otp: boolean;
    require_email_verification: boolean;
    google: boolean;
    console_google?: boolean;
    console_github?: boolean;
    google_client_ids: string[];
    sms: boolean;
    whatsapp: boolean;
    /** "Continue with Zyvraon Terminals Pvt Ltd" is on. */
    vybase: boolean;
    /** Same as `vybase` (older name). */
    zyvraon: boolean;
    github?: boolean;
    microsoft?: boolean;
    facebook?: boolean;
    discord?: boolean;
    /** Bot protection: the SDK solves the invisible check by itself; with `captcha_required` pass captchaToken. */
    bot_check?: {
        on: boolean;
        bits: number;
        site_key: string | null;
        captcha_required: boolean;
    };
    /** App check is on: create the client with `appCheck: true`. */
    app_check?: boolean;
    /** The app's own privacy policy and terms, if set (show them on your sign-up screen). */
    privacy_url?: string | null;
    terms_url?: string | null;
}
export interface KeyValueStorage {
    get(key: string): string | null | Promise<string | null>;
    set(key: string, value: string): void | Promise<void>;
    remove(key: string): void | Promise<void>;
}
/** What zyv.auth.exportMyData() returns. */
export interface MyData {
    exported_at: string;
    user: ZyvUser;
    sign_in_methods: {
        provider: string;
        created_at: string;
    }[];
    sessions: {
        created_at: string;
        expires_at: string;
        revoked_at: string | null;
        user_agent: string | null;
        ip: string | null;
    }[];
    sign_in_log: {
        event: string;
        created_at: string;
        ip: string | null;
        user_agent: string | null;
    }[];
    documents: {
        collection: string;
        id: string;
        parent?: string;
        data: Record<string, unknown>;
        created_at: string;
        updated_at: string;
    }[];
    documents_truncated: boolean;
    files: {
        bucket: string;
        path: string;
        size: number;
        content_type: string;
        created_at: string;
    }[];
}
export interface ClientOptions {
    /** Where the session is kept. Default: localStorage in browsers, memory elsewhere. */
    storage?: KeyValueStorage;
    /** Refresh the access token shortly before it expires. Default true. */
    autoRefresh?: boolean;
    /** In browsers, finish OAuth / email-link sign-ins found in the URL on startup. Default true. */
    detectSessionInUrl?: boolean;
    fetch?: typeof fetch;
    /** Where the hosted login page lives (Zyvraon Terminals Pvt Ltd Account). Default https://id.vybase.in */
    hostedUrl?: string;
    /** Your project id (for storage public links before any upload/list). */
    projectId?: string;
    /**
     * Offline mode: what the app has read stays on the device and is shown when there's no network; writes made
     * offline show at once and are sent when it's back; "keep offline" collections are copied in full. true = defaults.
     */
    offline?: boolean | OfflineOptions;
    /**
     * App analytics: visits, page views, errors and zyv.analytics.track() events, seen in the console's Analytics page.
     * On by default in browsers (the app's users get a one-time notice with "Turn off"); false turns it off.
     */
    analytics?: boolean | AnalyticsOptions;
    /**
     * App check: proves database, storage and SQL calls come from your real app (turn it on in the console:
     * Security → App check). true = web apps prove themselves with Vybase's invisible check. Native Android apps pass
     * `android`: get a device integrity token for the given challenge (as its nonce) and return it.
     */
    appCheck?: boolean | {
        android?: (challenge: string) => Promise<string>;
    };
}

interface RawAuth {
    user: ZyvUser;
    session: Omit<ZyvSession, "expires_at" | "user"> | null;
    verification_required?: boolean;
    type?: "recovery";
    mfa?: MfaChallenge;
    recovery_codes_left?: number;
}
/** One problem in a GraphQL answer. */
export interface GraphQLErrorItem {
    message: string;
    path?: (string | number)[];
    extensions?: {
        code: string;
        status?: number;
    };
}
export interface SqlSelect {
    /** Filters, all must match: [column, op, value]. Ops: eq, neq, gt, gte, lt, lte, in (array), like, ilike, is (null/true/false), contains. */
    where?: [column: string, op: DbOp | "ilike" | "is", value: DbValue | DbValue[]][];
    /** ["created_at", "desc"], or several: [["done", "asc"], ["id", "desc"]]. Default: the primary key. */
    order?: [column: string, direction?: "asc" | "desc"] | [column: string, direction?: "asc" | "desc"][];
    /** 1–1,000, default 100. */
    limit?: number;
    offset?: number;
    /** Only these columns. */
    fields?: string[];
    /** Also return the total number of matching rows. */
    count?: boolean;
}
export type SqlRows<T extends Record<string, unknown> = Record<string, unknown>> = ({
    data: T[];
    error: null;
} | {
    data: null;
    error: ZyvError;
}) & {
    count?: number;
};
/** Checks a Vybase email webhook's signature (vybase-signature: v1,<base64 HMAC-SHA256 of "id.timestamp.body">). */
export interface SendEmailInput {
    /** One address or up to 50; each gets its own email (recipients never see each other). */
    to: string | string[];
    /** With one `to` address only. Count against the monthly limit like `to`. */
    cc?: string | string[];
    bcc?: string | string[];
    /** Up to 10 files, 10 MB in all. `content` is base64; `content_id` makes it an inline image (<img src="cid:logo">). */
    attachments?: {
        filename: string;
        content: string;
        content_type?: string;
        content_id?: string;
    }[];
    /** Extra headers named X-… (or References / In-Reply-To). */
    headers?: Record<string, string>;
    /** Up to 10 labels (letters, numbers, _ -), shown in the console and sent to your webhooks. */
    tags?: Record<string, string>;
    /** ISO time, up to 30 days ahead. Cancel with email.cancel(id). */
    scheduled_at?: string;
    subject?: string;
    html?: string;
    text?: string;
    /** A template made in the console; `data` fills its {{placeholders}} (HTML-escaped). */
    template?: string;
    data?: Record<string, string | number | boolean | null>;
    /** "Name <you@yourdomain.com>" on a domain verified in the console; default: your app's name <noreply@…>. */
    from?: string;
    reply_to?: string | string[];
    /** "marketing" adds an unsubscribe link and header. Default "transactional". */
    kind?: "transactional" | "marketing";
}
export interface SendEmailResult {
    id: string;
    status: string;
    messages: {
        id: string;
        to: string;
        status: string;
    }[];
}
export interface EmailMessage {
    id: string;
    /** Masked ("a***@gmail.com"): Vybase never stores the full address. */
    to: string;
    from: string;
    subject: string;
    template: string | null;
    kind: "transactional" | "marketing";
    status: "queued" | "scheduled" | "sent" | "delivered" | "bounced" | "complained" | "failed" | "suppressed" | "canceled";
    error: string | null;
    recipients: number;
    tags: Record<string, string>;
    attachments: number;
    scheduled_at: string | null;
    opened_at: string | null;
    clicked_at: string | null;
    opens: number;
    clicks: number;
    events: {
        type: string;
        detail: Record<string, unknown>;
        created_at: string;
    }[];
    created_at: string;
    updated_at: string;
}
/**
 * Field operations for insert/update/set and batches (also on `zyv.db`):
 *   update(id, { likes: increment(1), tags: arrayUnion("new"), seen_at: serverTimestamp(), draft: deleteField() })
 * In update(), "stats.views" changes one nested field and keeps the others.
 */
/** Keeps the larger (max) or smaller (min) of the stored number and this one: high scores, lowest prices. */
export interface SearchQuery {
    /** Filters, all must match (like select). */
    where?: SelectQuery["where"];
    /** Default: best match first. */
    order?: SelectQuery["order"];
    /** 1–100, default 20. Results go 1,000 deep. */
    limit?: number;
    cursor?: string | null;
    /** Adds `_highlight`: a short HTML snippet with the matching words in <mark> (everything else escaped). */
    highlight?: boolean;
    /** Similar words count (default: the collection's setting, on unless turned off). */
    typo?: boolean;
    /** The last word as a prefix, for search as you type (default: the collection's setting). */
    prefix?: boolean;
    /** "hybrid": words and meaning together (needs embeddings made by Vybase for the collection). */
    mode?: "text" | "hybrid";
    expand?: string[];
}
export type SearchHit<T extends Record<string, unknown> = Record<string, unknown>> = DbDocument<T> & {
    _score: number;
    _highlight?: string | null;
};
export type SearchResult<T extends Record<string, unknown> = Record<string, unknown>> = ({
    data: SearchHit<T>[];
    error: null;
} | {
    data: null;
    error: ZyvError;
}) & {
    nextCursor: string | null;
};
export interface NearestQuery {
    /** Your own query vector (as many numbers as the collection's dims). */
    vector?: number[];
    /** Text to embed (the collection must make embeddings). */
    text?: string;
    /** A document id: "more like this one" (itself excluded). */
    like?: string;
    /** 1–100, default 10. */
    limit?: number;
    where?: SelectQuery["where"];
    /** Only results at most this far (cosine: 0 = same, 2 = opposite). */
    maxDistance?: number;
}
/** A geo query: a place field ({ lat, lng } or GeoJSON point) and the point to measure from. */
export interface GeoQuery {
    field: string;
    lat: number;
    lng: number;
    limit?: number;
    where?: NearestQuery["where"];
}
export type GeoHit<T extends Record<string, unknown> = Record<string, unknown>> = DbDocument<T> & {
    _distance_km: number;
};
export type NearestHit<T extends Record<string, unknown> = Record<string, unknown>> = DbDocument<T> & {
    _distance: number;
};
export interface AggregateQuery {
    count?: boolean;
    sum?: string | string[];
    avg?: string | string[];
    min?: string | string[];
    max?: string | string[];
    where?: SelectQuery["where"];
}
export interface AggregateResult {
    count?: number;
    sum?: Record<string, number>;
    /** null when no document has a number in that field. */
    avg?: Record<string, number | null>;
    min?: Record<string, number | null>;
    max?: Record<string, number | null>;
}
export interface DbBatchOp {
    op: "create" | "set" | "update" | "delete" | "check";
    collection: string;
    id?: string;
    data?: Record<string, unknown>;
    if?: {
        exists?: boolean;
        updated_at?: string;
    };
}
export interface DbBatchResult {
    op: DbBatchOp["op"];
    id: string;
    data?: DbDocument;
}
export interface DbBatch {
    create(collection: string, data: Record<string, unknown>, opts: {
        id?: string;
    }): DbBatch;
    set(collection: string, id: string, data: Record<string, unknown>): DbBatch;
    update(collection: string, id: string, fields: Record<string, unknown>): DbBatch;
    delete(collection: string, id: string): DbBatch;
    commit(): Promise<Result<DbBatchResult[]>>;
}
export interface DbTransaction {
    /** null when the document doesn't exist. */
    get<T extends Record<string, unknown> = Record<string, any>>(collection: string, id: string): Promise<DbDocument<T> | null>;
    create(collection: string, data: Record<string, unknown>, opts: {
        id?: string;
    }): void;
    set(collection: string, id: string, data: Record<string, unknown>): void;
    update(collection: string, id: string, fields: Record<string, unknown>): void;
    delete(collection: string, id: string): void;
}
export type DbOp = "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "in" | "contains" | "like";
export type DbValue = string | number | boolean | null;
export interface SelectQuery {
    /** Filters, all must match: [field, op, value]. Nested fields use dots ("address.city"); `in` takes an array. */
    where?: [field: string, op: DbOp, value: DbValue | DbValue[]][];
    /** Default ["created_at", "desc"]. */
    order?: [field: string, direction?: "asc" | "desc"];
    /** 1–100, default 50. */
    limit?: number;
    cursor?: string | null;
    /** Only these fields (plus id). */
    fields?: string[];
    /** Also return the total number of matching documents. */
    count?: boolean;
    /**
     * Related documents in the same request, under `doc.expand`: a field holding another document's id ("author",
     * or "author:profiles" when the field has no ref), a sub-collection ("items": the first 20), nested with dots
     * ("author.team", 3 levels). Read rules apply to every expanded document.
     */
    expand?: string[];
}
export type SelectResult<T extends Record<string, unknown> = Record<string, unknown>> = ({
    data: DbDocument<T>[];
    error: null;
} | {
    data: null;
    error: ZyvError;
}) & {
    nextCursor: string | null;
    count?: number;
};
/** One live change from `subscribe`. For "delete", `doc` is the document as it was. */
export interface DbChange<T extends Record<string, unknown> = Record<string, unknown>> {
    type: "insert" | "update" | "delete";
    collection: string;
    doc: DbDocument<T>;
}
/** A saved document: your fields plus the ones the server keeps. */
export type DbDocument<T extends Record<string, unknown> = Record<string, unknown>> = T & {
    id: string;
    /** The user who created it (null when your server or the console did). */
    owner_id: string | null;
    created_at: string;
    updated_at: string;
};
export interface UploadProgress {
    loaded: number;
    total: number;
    percent: number;
}
export interface UploadOptions {
    contentType?: string;
    upsert?: boolean;
    /** Bytes sent so far (resumable uploads report after every chunk). */
    onProgress?: (p: UploadProgress) => void;
    /** Cancels the upload. */
    signal?: AbortSignal;
    /** Send in resumable chunks even when small (default: only files over 6 MB). */
    resumable?: boolean;
    /** Chunk size for resumable uploads (default 6 MB, at most 90 MB). */
    chunkSize?: number;
}
export interface StoredFile {
    id: string;
    bucket: string;
    path: string;
    size: number;
    content_type: string;
    created_at: string;
    updated_at: string;
    /** Set for files in public buckets. */
    public_url: string | null;
}
export interface VybaseClient {
    auth: {
        /** Which sign-in methods this project has turned on — use it to render the sign-in screen. */
        getSettings: () => Promise<Result<AuthSettings>>;
        /** `ageConfirmed`: the person ticked "I'm 18 or older, or have a parent's permission" (recorded with the time). */
        signUp(p: {
            email: string;
            password: string;
            metadata?: Record<string, unknown>;
            redirectTo?: string;
            ageConfirmed?: boolean;
            captchaToken?: string;
        }): Promise<AuthResult>;
        /**
         * Guest sign-in: the person uses the app straight away, with a real user id (auth.uid in rules) and no email.
         * Later, linkIdentity() adds an email, phone or Google/GitHub/… and everything they made stays theirs.
         * Turn it on in the console (Sign-in methods → Guest). Guests not seen for 30 days are deleted (adjustable).
         */
        signInAnonymously(p?: {
            metadata?: Record<string, unknown>;
            captchaToken?: string;
        }): Promise<AuthResult>;
        /**
         * Turns the signed-in user (usually a guest) into a real account, keeping the same user id and all their data:
         *  - { email, password }: with email confirmation on, they stay a guest until they open the link;
         *  - { email, code } or { phone, code }: send the code first with signInWithOtp();
         *  - { provider: "google" | "github" | … }: a browser redirect like signInWithOAuth; finish with
         *    exchangeCodeForSession(code) on return (the URL also has type=link).
         * Fails with email_taken / phone_taken / identity_taken when that already belongs to another user of the app.
         */
        linkIdentity(p: {
            email: string;
            password: string;
            redirectTo?: string;
        } | {
            email: string;
            code: string;
        } | {
            phone: string;
            code: string;
        } | {
            provider: Provider;
            redirectTo?: string;
            skipBrowserRedirect?: boolean;
        }): Promise<AuthResult | Result<{
            url: string;
        }>>;
        /**
         * Passkeys: sign in with a fingerprint, face or the phone's screen lock (no password). Works in browsers on the
         * app's own web address (Site URL or a redirect URL). Turn it on in Sign-in methods → Passkeys. A passkey sign-in
         * counts as two-step sign-in. Errors: passkey_not_found (not added to any account here), passkey_cancelled.
         */
        signInWithPasskey(): Promise<AuthResult>;
        /** Adds a passkey to the signed-in user (show it in your settings screen: "Add a passkey"). */
        registerPasskey(p?: {
            name?: string;
        }): Promise<Result<{
            passkey: Passkey;
        }>>;
        /** The signed-in user's passkeys (name, synced or a security key, last used). */
        listPasskeys(): Promise<Result<{
            passkeys: Passkey[];
        }>>;
        removePasskey(id: string): Promise<Result<null>>;
        /** `captchaToken`: only when this app uses its own CAPTCHA keys (the invisible bot check needs nothing). */
        signInWithPassword(p: {
            email: string;
            password: string;
            captchaToken?: string;
        }): Promise<AuthResult>;
        /** Sends a 6-digit code by email, SMS or WhatsApp. The account is created on first verify. */
        signInWithOtp(p: ({
            email: string;
        } | {
            phone: string;
            channel?: "auto" | "sms" | "whatsapp";
        }) & {
            captchaToken?: string;
        }): Promise<Result<{
            sent: boolean;
            channel: string;
            expires_in: number;
        }>>;
        verifyOtp(p: {
            email: string;
            code: string;
        } | {
            phone: string;
            code: string;
        }): Promise<AuthResult>;
        /** Sends the confirmation link again (only to accounts that are not confirmed yet). */
        resendVerification(p: {
            email: string;
            redirectTo?: string;
            captchaToken?: string;
        }): Promise<Result<{
            sent: boolean;
        }>>;
        /**
         * Sign-in by email link: emails a link that signs the user in (new users are created unless `createUser: false`).
         * The link opens `redirectTo` (default: the Site URL) with ?code=…&type=magiclink, and the SDK finishes the sign-in
         * on that page by itself. The link works once, on any device, for 15 minutes.
         */
        signInWithMagicLink(p: {
            email: string;
            redirectTo?: string;
            createUser?: boolean;
            captchaToken?: string;
        }): Promise<Result<{
            sent: boolean;
            expires_in: number;
        }>>;
        /** Emails a reset link. The link returns to `redirectTo` with ?code=…&type=recovery; then call updateUser({ password }). */
        resetPasswordForEmail(p: {
            email: string;
            redirectTo?: string;
            captchaToken?: string;
        }): Promise<Result<{
            sent: boolean;
        }>>;
        /**
         * Browser redirect to Google, GitHub, Microsoft, Facebook, Discord or Vybase. Returns the URL; in browsers it also navigates unless
         * `skipBrowserRedirect` is set (useful for mobile in-app browsers).
         *
         * Google with zero setup (Vybase's shared Google app) is recommended for testing; it works in production too.
         * Google's screen then says "Vybase", and Android/Flutter apps go through a quick browser sheet. With your own
         * Google keys (console → Sign-in methods → Google, about 10 minutes) Google shows your app's name and logo, and
         * native apps can use Google's one-tap popup with `signInWithIdToken`. Users keep their accounts when you switch.
         */
        signInWithOAuth(p: {
            provider: Provider;
            redirectTo?: string;
            skipBrowserRedirect?: boolean;
        }): Promise<Result<{
            url: string;
        }>>;
        /**
         * Single sign-on (SAML) for companies: the user types their work email and goes to their company's sign-in
         * page; they come back to `redirectTo` with ?code= (finish with exchangeCodeForSession, as after OAuth).
         * Check first with ssoAvailable(email) to show a "Continue with SSO" button only to those companies.
         */
        signInWithSSO(p: {
            email?: string;
            domain?: string;
            connectionId?: string;
            redirectTo?: string;
            skipBrowserRedirect?: boolean;
        }): Promise<Result<{
            url: string;
        }>>;
        /** True when this email's company signs in with single sign-on in this app. */
        ssoAvailable(emailOrDomain: string): Promise<boolean>;
        /**
         * The easiest way to add sign-in: send the user to Vybase's hosted login page (every method this project
         * has turned on, already designed). They come back to `redirectTo` — by default this very page — signed in.
         */
        signInWithHostedPage(p?: {
            redirectTo?: string;
            skipBrowserRedirect?: boolean;
        }): Promise<Result<{
            url: string;
        }>>;
        /** Finishes a redirect sign-in: OAuth, email confirmation or password recovery link. */
        exchangeCodeForSession(code: string): Promise<AuthResult>;
        /**
         * Native apps: sign in with a Google ID token obtained on the device (Google's one-tap popup). Needs your own
         * Google keys with the Android client ID added in the console; zero-setup Google uses a browser sheet instead.
         */
        signInWithIdToken(p: {
            provider: "google";
            token: string;
            nonce?: string;
        }): Promise<AuthResult>;
        /** Native apps: links a Google ID token to the signed-in user (a guest keeps their id and data). */
        linkIdToken(p: {
            provider: "google";
            token: string;
            nonce?: string;
        }): Promise<AuthResult>;
        /** The stored session, refreshed first when the access token is about to expire. */
        getSession(): Promise<Result<ZyvSession | null>>;
        refreshSession(): Promise<Result<ZyvSession>>;
        /** Fetches the user from the server (always fresh). */
        getUser(): Promise<Result<ZyvUser>>;
        /**
         * "Download my data" for the signed-in user: their account, sign-in methods, sessions, sign-in log, and the
         * documents and files they created, as JSON (India's DPDP Act gives people this right; show it in your settings).
         */
        exportMyData(): Promise<Result<MyData>>;
        /**
         * "Delete my account" for the signed-in user: their documents and files, then the account (sessions, sign-in methods
         * and 2FA go with it), and signs out. Can't be undone. With two-step sign-in on, the session must have passed it.
         */
        deleteMyAccount(): Promise<Result<{
            deleted: true;
            documents: number;
            files: number;
        }>>;
        updateUser(p: {
            metadata?: Record<string, unknown>;
            password?: string;
        }): Promise<Result<ZyvUser>>;
        /** scope "global" signs out every device. */
        signOut(opts?: {
            scope?: "local" | "global";
        }): Promise<{
            error: ZyvError | null;
        }>;
        /**
         * Two-factor sign-in with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy, …).
         *
         *   const r = await zyv.auth.signInWithPassword({ email, password });
         *   if (r.data?.mfa?.required === "verify") await zyv.auth.mfa.verify({ token: r.data.mfa.token, code });
         *
         *   // Settings screen (signed in): turn it on
         *   const { data: f } = await zyv.auth.mfa.enroll();        // show <img src={f.qr_code}>
         *   const { data } = await zyv.auth.mfa.verifyEnrollment({ factorId: f.id, code });  // data.recovery_codes: show once
         */
        mfa: {
            /** Second step of a sign-in: the code from the app, or one of the recovery codes. */
            verify(p: {
                token: string;
                code: string;
                factorId?: string;
            } | {
                token: string;
                recoveryCode: string;
            }): Promise<AuthResult & {
                recoveryCodesLeft?: number;
            }>;
            /** Starts setting up an authenticator app. Signed in, or with the token of a sign-in that requires 2FA setup. */
            enroll(p?: {
                token?: string;
                friendlyName?: string;
            }): Promise<Result<MfaEnrollment>>;
            /**
             * Finishes setup with the first code from the app. Returns recovery codes to show once (null when the account
             * already had some). During a sign-in (token given) it also signs in; when already signed in, the session is
             * refreshed so its token carries aal2.
             */
            verifyEnrollment(p: {
                factorId: string;
                code: string;
                token?: string;
            }): Promise<Result<{
                factor: MfaFactor;
                recovery_codes: string[] | null;
                session: ZyvSession | null;
            }>>;
            /** The signed-in user's authenticator apps, recovery codes left, the app's 2FA mode and this session's level. */
            listFactors(): Promise<Result<{
                factors: MfaFactor[];
                recovery_codes_left: number;
                mode: "off" | "optional" | "required";
                aal: "aal1" | "aal2";
            }>>;
            /** Removes an authenticator app. Needs a current code (or a recovery code) to prove it's really the user. */
            unenroll(p: {
                factorId: string;
                code?: string;
                recoveryCode?: string;
            }): Promise<Result<null>>;
            /** Ten new recovery codes (the old ones stop working). Needs a current code. */
            regenerateRecoveryCodes(p: {
                code?: string;
                recoveryCode?: string;
            }): Promise<Result<{
                recovery_codes: string[];
            }>>;
        };
        onAuthStateChange(fn: (event: AuthEvent, session: ZyvSession | null) => void): {
            unsubscribe: () => undefined;
        };
        /** Server-side user management. Needs the secret key (sk_…) — never ship it to browsers or apps. */
        admin: {
            listUsers: (p?: {
                q?: string;
                page?: number;
                perPage?: number;
            }) => Promise<Result<{
                users: ZyvUser[];
                total: number;
                page: number;
                per_page: number;
            }>>;
            getUser: (id: string) => Promise<({
                data: ZyvUser;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            createUser: (p: {
                email?: string;
                phone?: string;
                password?: string;
                email_confirmed?: boolean;
                phone_confirmed?: boolean;
                metadata?: Record<string, unknown>;
            }) => Promise<({
                data: ZyvUser;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            /** app_metadata (e.g. { role: "seller" }) is merged; a key set to null is removed. */
            updateUser: (id: string, p: {
                password?: string;
                metadata?: Record<string, unknown>;
                replace_metadata?: boolean;
                app_metadata?: Record<string, unknown>;
                banned?: boolean;
                email_confirmed?: boolean;
            }) => Promise<({
                data: ZyvUser;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            deleteUser: (id: string) => Promise<Result<null>>;
            signOutUser: (id: string) => Promise<Result<null>>;
        };
    };
    storage: {
        from(bucket: string): {
            /**
             * Uploads a file. Files over 6 MB (or with `resumable: true`) go in chunks that survive a dropped connection:
             * calling upload again with the same file continues where it stopped (up to 24 hours, files up to 5 GB).
             * `onProgress` reports bytes sent; `signal` cancels.
             */
            upload(path: string, file: Blob | ArrayBuffer | Uint8Array | string, opts?: UploadOptions): Promise<Result<{
                file: StoredFile;
            }>>;
            download: (path: string) => Promise<Result<Blob>>;
            remove: (path: string) => Promise<Result<null>>;
            list: (prefix?: string, opts?: {
                limit?: number;
            }) => Promise<Result<{
                files: StoredFile[];
            }>>;
            /** A link anyone can open until it expires (for private files). */
            createSignedUrl: (path: string, expiresIn?: number) => Promise<Result<{
                url: string;
                expires_in: number;
            }>>;
            /** For public buckets: a plain link. `width` resizes images (and serves WebP/AVIF when the browser can). */
            getPublicUrl(path: string, opts?: {
                width?: number;
                quality?: number;
                projectId?: string;
            }): string;
        };
    };
    db: {
        /**
         * Every parent's documents of a sub-collection at once (Firestore's collectionGroup): "orders/items" reads the
         * items of all orders you may read. Writing needs a parent: from("orders/<id>/items").
         */
        collectionGroup(name: string): {
            /** Adds a document. `id` chooses its id (letters, digits, - and _); otherwise one is made. */
            insert: <T extends Record<string, unknown> = Record<string, unknown>>(doc: T, opts?: {
                id?: string;
            }) => Promise<({
                data: DbDocument<T>;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            /** One document. `expand` brings related documents along (see SelectQuery.expand). */
            get: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, opts?: {
                expand?: string[];
            }) => Promise<({
                data: DbDocument<T>;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            /**
             * A document's sub-collection: zyv.db.from("orders").doc(orderId).collection("items") is the collection
             * "orders/<orderId>/items" (made in the console as orders/items). Deleting the order deletes its items.
             */
            doc: (id: string) => {
                collection: (name: string) => /*elided*/ any;
            };
            /** Changes only the given fields; a field set to null is removed. */
            update: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, fields: Partial<T> | Record<string, unknown>) => Promise<({
                data: DbDocument<T>;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            /** Replaces the whole document (`upsert: true` creates it when missing). */
            set: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, doc: T, opts?: {
                upsert?: boolean;
            }) => Promise<({
                data: DbDocument<T>;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            delete: (id: string) => Promise<Result<null>>;
            /**
             * Live changes (Server-Sent Events). You get only the documents you may read (in an "owner" collection, your
             * own). Reconnects by itself; call `unsubscribe()` when done.
             *
             *   const sub = zyv.db.from("messages").subscribe((e) => console.log(e.type, e.doc));
             */
            subscribe<T extends Record<string, unknown> = Record<string, unknown>>(onChange: (change: DbChange<T>) => void, opts?: {
                onReady?: () => void;
                onError?: (error: ZyvError) => void;
            }): {
                unsubscribe: () => void;
            };
            /** Lists documents. Pass `cursor: nextCursor` from the previous page for the next one. */
            select<T extends Record<string, unknown> = Record<string, unknown>>(q?: SelectQuery): Promise<SelectResult<T>>;
            /**
             * Counts and totals worked out on the server, over the documents you may read (one request, however many
             * documents). Values that aren't numbers are skipped.
             *
             *   const { data } = await zyv.db.from("orders").aggregate({ count: true, sum: "total", avg: "total", where: [["paid", "eq", true]] });
             *   data.count; data.sum.total; data.avg.total
             */
            aggregate(q: AggregateQuery): Promise<Result<AggregateResult>>;
            /**
             * Searches the collection's search fields (turned on in the console or vybase.config.json). Best match first;
             * typos and Hinglish spellings are found ("biryni" → Biryani) and the last word works as you type ("bir").
             * "quoted words" are a phrase, -word excludes, OR between words. Read rules apply.
             *
             *   const { data } = await zyv.db.from("dishes").search("chicken biryani", { where: [["city", "eq", "Delhi"]], highlight: true });
             *   data[0]._highlight  // "Chicken <mark>Biryani</mark> with raita" (safe HTML)
             */
            search<T extends Record<string, unknown> = Record<string, unknown>>(text: string, q?: SearchQuery): Promise<SearchResult<T>>;
            /**
             * Vector search: the documents nearest in meaning. Pass your own `vector`, a `text` (Vybase embeds it when the
             * collection makes embeddings), or `like: id` for "more like this one". Closest first, with `_distance`.
             *
             *   const { data } = await zyv.db.from("products").nearest({ text: "red running shoes", limit: 10 });
             *   const { data: similar } = await zyv.db.from("products").nearest({ like: product.id, limit: 5 });
             */
            nearest<T extends Record<string, unknown> = Record<string, unknown>>(q: NearestQuery): Promise<Result<NearestHit<T>[]>>;
            /**
             * Places near a point, closest first, with `_distance_km`. The field holds { lat, lng } (or a GeoJSON point).
             *
             *   const { data } = await zyv.db.from("shops").near({ field: "location", lat: 28.61, lng: 77.21, radiusKm: 5 });
             */
            near<T extends Record<string, unknown> = Record<string, unknown>>(q: GeoQuery & {
                radiusKm?: number;
            }): Promise<Result<GeoHit<T>[]>>;
            /**
             * Documents whose own area reaches a point: "which restaurants deliver to this address".
             * Each document has a place field and a radius field in km.
             *
             *   const { data } = await zyv.db.from("restaurants").covers({ field: "location", radiusField: "delivery_km", lat, lng });
             */
            covers<T extends Record<string, unknown> = Record<string, unknown>>(q: GeoQuery & {
                radiusField: string;
            }): Promise<Result<GeoHit<T>[]>>;
        };
        /** A collection (or a sub-collection path like "orders/42/items"). */
        from(collection: string): {
            /** Adds a document. `id` chooses its id (letters, digits, - and _); otherwise one is made. */
            insert: <T extends Record<string, unknown> = Record<string, unknown>>(doc: T, opts?: {
                id?: string;
            }) => Promise<({
                data: DbDocument<T>;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            /** One document. `expand` brings related documents along (see SelectQuery.expand). */
            get: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, opts?: {
                expand?: string[];
            }) => Promise<({
                data: DbDocument<T>;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            /**
             * A document's sub-collection: zyv.db.from("orders").doc(orderId).collection("items") is the collection
             * "orders/<orderId>/items" (made in the console as orders/items). Deleting the order deletes its items.
             */
            doc: (id: string) => {
                collection: (name: string) => any;
            };
            /** Changes only the given fields; a field set to null is removed. */
            update: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, fields: Partial<T> | Record<string, unknown>) => Promise<({
                data: DbDocument<T>;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            /** Replaces the whole document (`upsert: true` creates it when missing). */
            set: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, doc: T, opts?: {
                upsert?: boolean;
            }) => Promise<({
                data: DbDocument<T>;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            delete: (id: string) => Promise<Result<null>>;
            /**
             * Live changes (Server-Sent Events). You get only the documents you may read (in an "owner" collection, your
             * own). Reconnects by itself; call `unsubscribe()` when done.
             *
             *   const sub = zyv.db.from("messages").subscribe((e) => console.log(e.type, e.doc));
             */
            subscribe<T extends Record<string, unknown> = Record<string, unknown>>(onChange: (change: DbChange<T>) => void, opts?: {
                onReady?: () => void;
                onError?: (error: ZyvError) => void;
            }): {
                unsubscribe: () => void;
            };
            /** Lists documents. Pass `cursor: nextCursor` from the previous page for the next one. */
            select<T extends Record<string, unknown> = Record<string, unknown>>(q?: SelectQuery): Promise<SelectResult<T>>;
            /**
             * Counts and totals worked out on the server, over the documents you may read (one request, however many
             * documents). Values that aren't numbers are skipped.
             *
             *   const { data } = await zyv.db.from("orders").aggregate({ count: true, sum: "total", avg: "total", where: [["paid", "eq", true]] });
             *   data.count; data.sum.total; data.avg.total
             */
            aggregate(q: AggregateQuery): Promise<Result<AggregateResult>>;
            /**
             * Searches the collection's search fields (turned on in the console or vybase.config.json). Best match first;
             * typos and Hinglish spellings are found ("biryni" → Biryani) and the last word works as you type ("bir").
             * "quoted words" are a phrase, -word excludes, OR between words. Read rules apply.
             *
             *   const { data } = await zyv.db.from("dishes").search("chicken biryani", { where: [["city", "eq", "Delhi"]], highlight: true });
             *   data[0]._highlight  // "Chicken <mark>Biryani</mark> with raita" (safe HTML)
             */
            search<T extends Record<string, unknown> = Record<string, unknown>>(text: string, q?: SearchQuery): Promise<SearchResult<T>>;
            /**
             * Vector search: the documents nearest in meaning. Pass your own `vector`, a `text` (Vybase embeds it when the
             * collection makes embeddings), or `like: id` for "more like this one". Closest first, with `_distance`.
             *
             *   const { data } = await zyv.db.from("products").nearest({ text: "red running shoes", limit: 10 });
             *   const { data: similar } = await zyv.db.from("products").nearest({ like: product.id, limit: 5 });
             */
            nearest<T extends Record<string, unknown> = Record<string, unknown>>(q: NearestQuery): Promise<Result<NearestHit<T>[]>>;
            /**
             * Places near a point, closest first, with `_distance_km`. The field holds { lat, lng } (or a GeoJSON point).
             *
             *   const { data } = await zyv.db.from("shops").near({ field: "location", lat: 28.61, lng: 77.21, radiusKm: 5 });
             */
            near<T extends Record<string, unknown> = Record<string, unknown>>(q: GeoQuery & {
                radiusKm?: number;
            }): Promise<Result<GeoHit<T>[]>>;
            /**
             * Documents whose own area reaches a point: "which restaurants deliver to this address".
             * Each document has a place field and a radius field in km.
             *
             *   const { data } = await zyv.db.from("restaurants").covers({ field: "location", radiusField: "delivery_km", lat, lng });
             */
            covers<T extends Record<string, unknown> = Record<string, unknown>>(q: GeoQuery & {
                radiusField: string;
            }): Promise<Result<GeoHit<T>[]>>;
        };
        fromOnline(collection: string): {
            /** Adds a document. `id` chooses its id (letters, digits, - and _); otherwise one is made. */
            insert: <T extends Record<string, unknown> = Record<string, unknown>>(doc: T, opts?: {
                id?: string;
            }) => Promise<({
                data: DbDocument<T>;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            /** One document. `expand` brings related documents along (see SelectQuery.expand). */
            get: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, opts?: {
                expand?: string[];
            }) => Promise<({
                data: DbDocument<T>;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            /**
             * A document's sub-collection: zyv.db.from("orders").doc(orderId).collection("items") is the collection
             * "orders/<orderId>/items" (made in the console as orders/items). Deleting the order deletes its items.
             */
            doc: (id: string) => {
                collection: (name: string) => {
                    /** Adds a document. `id` chooses its id (letters, digits, - and _); otherwise one is made. */
                    insert: <T extends Record<string, unknown> = Record<string, unknown>>(doc: T, opts?: {
                        id?: string;
                    }) => Promise<({
                        data: DbDocument<T>;
                        error: null;
                    } & {
                        /** Offline mode: the answer came from the device because the network is down. */
                        fromCache?: boolean;
                        /** Offline mode: this write is on the device and will be sent when the app is back online. */
                        pending?: boolean;
                    }) | ({
                        data: null;
                        error: ZyvError;
                    } & {
                        /** Offline mode: the answer came from the device because the network is down. */
                        fromCache?: boolean;
                        /** Offline mode: this write is on the device and will be sent when the app is back online. */
                        pending?: boolean;
                    })>;
                    /** One document. `expand` brings related documents along (see SelectQuery.expand). */
                    get: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, opts?: {
                        expand?: string[];
                    }) => Promise<({
                        data: DbDocument<T>;
                        error: null;
                    } & {
                        /** Offline mode: the answer came from the device because the network is down. */
                        fromCache?: boolean;
                        /** Offline mode: this write is on the device and will be sent when the app is back online. */
                        pending?: boolean;
                    }) | ({
                        data: null;
                        error: ZyvError;
                    } & {
                        /** Offline mode: the answer came from the device because the network is down. */
                        fromCache?: boolean;
                        /** Offline mode: this write is on the device and will be sent when the app is back online. */
                        pending?: boolean;
                    })>;
                    /**
                     * A document's sub-collection: zyv.db.from("orders").doc(orderId).collection("items") is the collection
                     * "orders/<orderId>/items" (made in the console as orders/items). Deleting the order deletes its items.
                     */
                    doc: (id: string) => {
                        collection: (name: string) => any;
                    };
                    /** Changes only the given fields; a field set to null is removed. */
                    update: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, fields: Partial<T> | Record<string, unknown>) => Promise<({
                        data: DbDocument<T>;
                        error: null;
                    } & {
                        /** Offline mode: the answer came from the device because the network is down. */
                        fromCache?: boolean;
                        /** Offline mode: this write is on the device and will be sent when the app is back online. */
                        pending?: boolean;
                    }) | ({
                        data: null;
                        error: ZyvError;
                    } & {
                        /** Offline mode: the answer came from the device because the network is down. */
                        fromCache?: boolean;
                        /** Offline mode: this write is on the device and will be sent when the app is back online. */
                        pending?: boolean;
                    })>;
                    /** Replaces the whole document (`upsert: true` creates it when missing). */
                    set: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, doc: T, opts?: {
                        upsert?: boolean;
                    }) => Promise<({
                        data: DbDocument<T>;
                        error: null;
                    } & {
                        /** Offline mode: the answer came from the device because the network is down. */
                        fromCache?: boolean;
                        /** Offline mode: this write is on the device and will be sent when the app is back online. */
                        pending?: boolean;
                    }) | ({
                        data: null;
                        error: ZyvError;
                    } & {
                        /** Offline mode: the answer came from the device because the network is down. */
                        fromCache?: boolean;
                        /** Offline mode: this write is on the device and will be sent when the app is back online. */
                        pending?: boolean;
                    })>;
                    delete: (id: string) => Promise<Result<null>>;
                    /**
                     * Live changes (Server-Sent Events). You get only the documents you may read (in an "owner" collection, your
                     * own). Reconnects by itself; call `unsubscribe()` when done.
                     *
                     *   const sub = zyv.db.from("messages").subscribe((e) => console.log(e.type, e.doc));
                     */
                    subscribe<T extends Record<string, unknown> = Record<string, unknown>>(onChange: (change: DbChange<T>) => void, opts?: {
                        onReady?: () => void;
                        onError?: (error: ZyvError) => void;
                    }): {
                        unsubscribe: () => void;
                    };
                    /** Lists documents. Pass `cursor: nextCursor` from the previous page for the next one. */
                    select<T extends Record<string, unknown> = Record<string, unknown>>(q?: SelectQuery): Promise<SelectResult<T>>;
                    /**
                     * Counts and totals worked out on the server, over the documents you may read (one request, however many
                     * documents). Values that aren't numbers are skipped.
                     *
                     *   const { data } = await zyv.db.from("orders").aggregate({ count: true, sum: "total", avg: "total", where: [["paid", "eq", true]] });
                     *   data.count; data.sum.total; data.avg.total
                     */
                    aggregate(q: AggregateQuery): Promise<Result<AggregateResult>>;
                    /**
                     * Searches the collection's search fields (turned on in the console or vybase.config.json). Best match first;
                     * typos and Hinglish spellings are found ("biryni" → Biryani) and the last word works as you type ("bir").
                     * "quoted words" are a phrase, -word excludes, OR between words. Read rules apply.
                     *
                     *   const { data } = await zyv.db.from("dishes").search("chicken biryani", { where: [["city", "eq", "Delhi"]], highlight: true });
                     *   data[0]._highlight  // "Chicken <mark>Biryani</mark> with raita" (safe HTML)
                     */
                    search<T extends Record<string, unknown> = Record<string, unknown>>(text: string, q?: SearchQuery): Promise<SearchResult<T>>;
                    /**
                     * Vector search: the documents nearest in meaning. Pass your own `vector`, a `text` (Vybase embeds it when the
                     * collection makes embeddings), or `like: id` for "more like this one". Closest first, with `_distance`.
                     *
                     *   const { data } = await zyv.db.from("products").nearest({ text: "red running shoes", limit: 10 });
                     *   const { data: similar } = await zyv.db.from("products").nearest({ like: product.id, limit: 5 });
                     */
                    nearest<T extends Record<string, unknown> = Record<string, unknown>>(q: NearestQuery): Promise<Result<NearestHit<T>[]>>;
                    /**
                     * Places near a point, closest first, with `_distance_km`. The field holds { lat, lng } (or a GeoJSON point).
                     *
                     *   const { data } = await zyv.db.from("shops").near({ field: "location", lat: 28.61, lng: 77.21, radiusKm: 5 });
                     */
                    near<T extends Record<string, unknown> = Record<string, unknown>>(q: GeoQuery & {
                        radiusKm?: number;
                    }): Promise<Result<GeoHit<T>[]>>;
                    /**
                     * Documents whose own area reaches a point: "which restaurants deliver to this address".
                     * Each document has a place field and a radius field in km.
                     *
                     *   const { data } = await zyv.db.from("restaurants").covers({ field: "location", radiusField: "delivery_km", lat, lng });
                     */
                    covers<T extends Record<string, unknown> = Record<string, unknown>>(q: GeoQuery & {
                        radiusField: string;
                    }): Promise<Result<GeoHit<T>[]>>;
                };
            };
            /** Changes only the given fields; a field set to null is removed. */
            update: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, fields: Partial<T> | Record<string, unknown>) => Promise<({
                data: DbDocument<T>;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            /** Replaces the whole document (`upsert: true` creates it when missing). */
            set: <T extends Record<string, unknown> = Record<string, unknown>>(id: string, doc: T, opts?: {
                upsert?: boolean;
            }) => Promise<({
                data: DbDocument<T>;
                error: null;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            }) | ({
                data: null;
                error: ZyvError;
            } & {
                /** Offline mode: the answer came from the device because the network is down. */
                fromCache?: boolean;
                /** Offline mode: this write is on the device and will be sent when the app is back online. */
                pending?: boolean;
            })>;
            delete: (id: string) => Promise<Result<null>>;
            /**
             * Live changes (Server-Sent Events). You get only the documents you may read (in an "owner" collection, your
             * own). Reconnects by itself; call `unsubscribe()` when done.
             *
             *   const sub = zyv.db.from("messages").subscribe((e) => console.log(e.type, e.doc));
             */
            subscribe<T extends Record<string, unknown> = Record<string, unknown>>(onChange: (change: DbChange<T>) => void, opts?: {
                onReady?: () => void;
                onError?: (error: ZyvError) => void;
            }): {
                unsubscribe: () => void;
            };
            /** Lists documents. Pass `cursor: nextCursor` from the previous page for the next one. */
            select<T extends Record<string, unknown> = Record<string, unknown>>(q?: SelectQuery): Promise<SelectResult<T>>;
            /**
             * Counts and totals worked out on the server, over the documents you may read (one request, however many
             * documents). Values that aren't numbers are skipped.
             *
             *   const { data } = await zyv.db.from("orders").aggregate({ count: true, sum: "total", avg: "total", where: [["paid", "eq", true]] });
             *   data.count; data.sum.total; data.avg.total
             */
            aggregate(q: AggregateQuery): Promise<Result<AggregateResult>>;
            /**
             * Searches the collection's search fields (turned on in the console or vybase.config.json). Best match first;
             * typos and Hinglish spellings are found ("biryni" → Biryani) and the last word works as you type ("bir").
             * "quoted words" are a phrase, -word excludes, OR between words. Read rules apply.
             *
             *   const { data } = await zyv.db.from("dishes").search("chicken biryani", { where: [["city", "eq", "Delhi"]], highlight: true });
             *   data[0]._highlight  // "Chicken <mark>Biryani</mark> with raita" (safe HTML)
             */
            search<T extends Record<string, unknown> = Record<string, unknown>>(text: string, q?: SearchQuery): Promise<SearchResult<T>>;
            /**
             * Vector search: the documents nearest in meaning. Pass your own `vector`, a `text` (Vybase embeds it when the
             * collection makes embeddings), or `like: id` for "more like this one". Closest first, with `_distance`.
             *
             *   const { data } = await zyv.db.from("products").nearest({ text: "red running shoes", limit: 10 });
             *   const { data: similar } = await zyv.db.from("products").nearest({ like: product.id, limit: 5 });
             */
            nearest<T extends Record<string, unknown> = Record<string, unknown>>(q: NearestQuery): Promise<Result<NearestHit<T>[]>>;
            /**
             * Places near a point, closest first, with `_distance_km`. The field holds { lat, lng } (or a GeoJSON point).
             *
             *   const { data } = await zyv.db.from("shops").near({ field: "location", lat: 28.61, lng: 77.21, radiusKm: 5 });
             */
            near<T extends Record<string, unknown> = Record<string, unknown>>(q: GeoQuery & {
                radiusKm?: number;
            }): Promise<Result<GeoHit<T>[]>>;
            /**
             * Documents whose own area reaches a point: "which restaurants deliver to this address".
             * Each document has a place field and a radius field in km.
             *
             *   const { data } = await zyv.db.from("restaurants").covers({ field: "location", radiusField: "delivery_km", lat, lng });
             */
            covers<T extends Record<string, unknown> = Record<string, unknown>>(q: GeoQuery & {
                radiusField: string;
            }): Promise<Result<GeoHit<T>[]>>;
        };
        /**
         * Several writes that succeed or fail together (up to 500), in one request.
         *
         *   const b = zyv.db.batch();
         *   b.update("posts", postId, { likes: zyv.db.increment(1) });
         *   b.create("likes", { post: postId });
         *   const { error } = await b.commit();
         */
        batch(): DbBatch;
        /**
         * Read, decide, write: all as one step. If someone else changes a document you read before you save, nothing is
         * saved and your function runs again with fresh data (up to 5 times). Do all reads before the first write, and
         * keep the function free of side effects (it may run more than once).
         *
         *   const { data: newBalance, error } = await zyv.db.transaction(async (tx) => {
         *     const acc = await tx.get("accounts", id);
         *     if (!acc || acc.balance < 100) throw new Error("Not enough money");
         *     tx.update("accounts", id, { balance: acc.balance - 100 });
         *     return acc.balance - 100;
         *   });
         */
        transaction<R>(fn: (tx: DbTransaction) => Promise<R>, opts?: {
            maxAttempts?: number;
        }): Promise<Result<R>>;
        offline: {
            sync: () => Promise<{
                pending: number;
                error: ZyvError | null;
            }>;
            pending: () => Promise<number>;
            onSync: (fn: (e: {
                pending: number;
                errors: SyncError[];
            }) => void) => () => void;
            clear: () => Promise<void>;
        } | null;
        increment: typeof increment;
        arrayUnion: typeof arrayUnion;
        arrayRemove: typeof arrayRemove;
        serverTimestamp: typeof serverTimestamp;
        deleteField: typeof deleteField;
        max: typeof max;
        min: typeof min;
    };
    sql: {
        from(table: string): {
            /** Rows (at most 1,000 at once; default 100), in primary key order unless `order` says otherwise. */
            select<T extends Record<string, unknown> = Record<string, unknown>>(q?: SqlSelect): Promise<SqlRows<T>>;
            /** Adds one row or many (up to 500). `onConflict` (columns with a unique key) turns it into an upsert. */
            insert<T extends Record<string, unknown> = Record<string, unknown>>(rows: Record<string, unknown> | Record<string, unknown>[], opts?: {
                onConflict?: string | string[];
            }): Promise<Result<T[]>>;
            /** Changes the given columns of the rows matching `where` (a filter is required). */
            update<T extends Record<string, unknown> = Record<string, unknown>>(where: SqlSelect["where"], changes: Record<string, unknown>): Promise<Result<T[]>>;
            /** Deletes the rows matching `where` (a filter is required) and returns them. */
            delete<T extends Record<string, unknown> = Record<string, unknown>>(where: SqlSelect["where"]): Promise<Result<T[]>>;
        };
        /** Any SQL with $1, $2 … parameters. Secret key only (your server, functions): it bypasses table rules. */
        query<T extends Record<string, unknown> = Record<string, unknown>>(text: string, params?: unknown[]): Promise<Result<T[]> & {
            fields?: {
                name: string;
                type: string;
            }[];
            rowCount?: number | null;
        }>;
        /** Applies migrations not applied yet, in order (secret key; `npx vybase db migrate` uses this). */
        migrate: (migrations: {
            name: string;
            sql: string;
        }[], opts?: {
            dryRun?: boolean;
        }) => Promise<Result<{
            applied: string[];
            pending: string[];
            already: string[];
        }>>;
    };
    email: {
        /** `idempotencyKey`: a retry with the same key (24 hours) returns the first answer instead of sending twice. */
        send: (msg: SendEmailInput, opts?: {
            idempotencyKey?: string;
        }) => Promise<Result<SendEmailResult>>;
        /** Up to 100 different emails in one call (no attachments or scheduling). One invalid email fails the whole batch. */
        batch: (msgs: Omit<SendEmailInput, "attachments" | "scheduled_at">[], opts?: {
            idempotencyKey?: string;
        }) => Promise<Result<{
            batch_id: string;
            data: SendEmailResult[];
        }>>;
        /** Status of one email (queued, scheduled, sent, delivered, bounced, complained, failed, suppressed, canceled) and its events. */
        get: (id: string) => Promise<({
            data: EmailMessage;
            error: null;
        } & {
            /** Offline mode: the answer came from the device because the network is down. */
            fromCache?: boolean;
            /** Offline mode: this write is on the device and will be sent when the app is back online. */
            pending?: boolean;
        }) | ({
            data: null;
            error: ZyvError;
        } & {
            /** Offline mode: the answer came from the device because the network is down. */
            fromCache?: boolean;
            /** Offline mode: this write is on the device and will be sent when the app is back online. */
            pending?: boolean;
        })>;
        /** Move a scheduled email. */
        reschedule: (id: string, scheduledAt: string | Date) => Promise<({
            data: EmailMessage;
            error: null;
        } & {
            /** Offline mode: the answer came from the device because the network is down. */
            fromCache?: boolean;
            /** Offline mode: this write is on the device and will be sent when the app is back online. */
            pending?: boolean;
        }) | ({
            data: null;
            error: ZyvError;
        } & {
            /** Offline mode: the answer came from the device because the network is down. */
            fromCache?: boolean;
            /** Offline mode: this write is on the device and will be sent when the app is back online. */
            pending?: boolean;
        })>;
        /** Cancel a scheduled email before it goes out. */
        cancel: (id: string) => Promise<({
            data: EmailMessage;
            error: null;
        } & {
            /** Offline mode: the answer came from the device because the network is down. */
            fromCache?: boolean;
            /** Offline mode: this write is on the device and will be sent when the app is back online. */
            pending?: boolean;
        }) | ({
            data: null;
            error: ZyvError;
        } & {
            /** Offline mode: the answer came from the device because the network is down. */
            fromCache?: boolean;
            /** Offline mode: this write is on the device and will be sent when the app is back online. */
            pending?: boolean;
        })>;
        /**
         * Checks that a webhook call really came from Vybase (and isn't older than 5 minutes). Pass the raw body as text,
         * the request headers and the endpoint's signing secret (whsec_…, console → Email → Webhooks).
         */
        verifyWebhook: (rawBody: string, headers: Record<string, string | undefined> | Headers, secret: string) => Promise<boolean>;
    };
    functions: {
        /** The function's address (for webhooks, forms or fetch). */
        url: (name: string) => string;
        invoke<T = unknown>(name: string, opts?: {
            body?: unknown;
            method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
            headers?: Record<string, string>;
            path?: string;
            background?: boolean;
        }): Promise<Result<T>>;
    };
    channel: (name: string) => {
        on(kind: "broadcast" | "presence", event: string, fn: (payload: any) => void): /*elided*/ any;
        /** Connects (and reconnects by itself). Resolves once the channel is joined. */
        subscribe(opts?: {
            onError?: (error: ZyvError) => void;
        }): Promise<void>;
        /** Sends a message to everyone in the channel (yourself included). */
        send(event: string, payload?: unknown): Promise<Result<null>>;
        /** Shares your state with the channel (call again to change it; at most 5 changes in 30 seconds). */
        track(state?: Record<string, unknown>): Promise<Result<{
            key: string;
        }>>;
        untrack(): Promise<Result<null>>;
        /** Who is here: presence key → their connections' states (one person can have several tabs). */
        presenceState: () => Record<string, {
            conn: string;
            state: Record<string, unknown>;
        }[]>;
        /** Leaves the channel; others see you leave. */
        unsubscribe(): void;
    };
    analytics: Analytics;
    push: {
        isSupported(): boolean;
        permission(): string;
        enable(opts?: import("./push.js").EnablePushOptions): Promise<Result<{
            id: string;
        }>>;
        register: (p: {
            platform: "android";
            token: string;
            topics?: string[];
            appVersion?: string;
        }) => Promise<Result<{
            id: string;
        }>>;
        disable(): Promise<Result<{
            deleted: true;
        }>>;
        deviceId: () => Promise<string | null>;
        subscribe: (topic: string) => Promise<Result<{
            topics: string[];
        }>>;
        unsubscribe: (topic: string) => Promise<Result<{
            topics: string[];
        }>>;
        onMessage(fn: (m: import("./push.js").PushMessage) => void): () => void;
        onOpened(fn: (m: import("./push.js").PushMessage) => void): () => void;
        opened: (id: string) => Promise<Result<null>>;
        send(m: import("./push.js").SendPushInput): Promise<Result<import("./push.js").PushNotification>>;
        get(id: string): Promise<Result<import("./push.js").PushNotification>>;
        cancel(id: string): Promise<Result<import("./push.js").PushNotification>>;
    };
    config: import("./config.js").RemoteConfig;
    calls: {
        start(o: {
            to: string;
            video?: boolean;
            data?: Record<string, unknown>;
        }): Promise<Result<import("./calls.js").Call>>;
        onIncoming(fn: (c: import("./calls.js").IncomingCall) => void): () => void;
        ringing: () => import("./calls.js").IncomingCall[];
        active: () => import("./calls.js").Call[];
        history(): Promise<Result<import("./calls.js").CallInfo[]>>;
        iceServers(): Promise<Result<{
            iceServers: import("./calls.js").IceServer[];
            ttl: number;
        }>>;
        signal: (callId: string, type: "offer" | "answer" | "candidate" | "renegotiate", payload: unknown) => Promise<Result<{
            ok: true;
        }>>;
        onEvent(fn: (e: import("./calls.js").CallEvent) => void): () => void;
        onStarted(fn: (c: import("./calls.js").Call) => void): () => void;
        onRingEnded(fn: (id: string, why: string) => void): () => void;
        ready: () => Promise<void>;
        mountUI: (opts?: CallUIOptions) => () => void;
    };
    ai: {
        chat(o: import("./ai.js").AiChatOptions): Promise<Result<import("./ai.js").AiReply>>;
        models(): Promise<Result<{
            default: string | null;
            models: string[];
        }>>;
        stream(o: import("./ai.js").AiChatOptions): import("./ai.js").AiStream;
    };
    queues: {
        send(queue: string, body: unknown, o?: import("./queues.js").SendOptions): Promise<Result<{
            id: string;
        }>>;
        sendMany(queue: string, messages: ({
            body: unknown;
        } & import("./queues.js").SendOptions)[]): Promise<Result<{
            ids: string[];
        }>>;
        pull<T = unknown>(queue: string, o?: {
            max?: number;
            visibilitySeconds?: number;
        }): Promise<Result<import("./queues.js").QueueMessage<T>[]>>;
        ack(queue: string, ...leases: string[]): Promise<Result<{
            acknowledged: number;
        }>>;
        nack(queue: string, lease: string, o?: {
            delaySeconds?: number;
            error?: string;
        }): Promise<Result<{
            ok: true;
        }>>;
    };
    workflows: {
        start(workflow: string, input?: unknown, o?: {
            dedupeKey?: string;
        }): Promise<Result<{
            id: string;
        }>>;
        get<O = unknown>(runId: string): Promise<Result<import("./queues.js").WorkflowRun<O>>>;
        cancel(runId: string): Promise<Result<import("./queues.js").WorkflowRun>>;
    };
    graphql: <T = Record<string, unknown>>(query: string, variables?: Record<string, unknown>, operationName?: string) => Promise<{
        data: T | null;
        errors: GraphQLErrorItem[] | null;
        error: ZyvError | null;
    }>;
}

/**
 * Where offline data lives: IndexedDB in browsers (see indexedDbStore), memory elsewhere, or your own (React Native's
 * AsyncStorage, a file). Values are plain JSON.
 */
export interface OfflineStore {
    get(key: string): Promise<unknown | undefined>;
    set(key: string, value: unknown): Promise<void>;
    delete(key: string): Promise<void>;
    /** Every entry whose key starts with `prefix`. */
    entries(prefix: string): Promise<[string, unknown][]>;
}
export interface OfflineOptions {
    /** Where to keep it. Default: IndexedDB in browsers, memory elsewhere. */
    store?: OfflineStore;
    /** Cache size; the documents seen longest ago go first (never "keep offline" ones or unsent writes). Default 50 MB. */
    maxBytes?: number;
    /** Keep the "keep offline" collections copied on the device (default true). */
    syncCollections?: boolean;
    /** How often to sync while online, in ms (default 60 000). */
    syncEveryMs?: number;
}
type QueuedOp = {
    seq: number;
    op: "create" | "update" | "set" | "delete";
    collection: string;
    id: string;
    data?: Record<string, unknown>;
    at: string;
};
/** Something that went wrong while sending writes made offline (the rules refused one, say): it was dropped. */
export interface SyncError {
    op: QueuedOp["op"];
    collection: string;
    id: string;
    error: ZyvError;
}

function memoryStorage(): KeyValueStorage {
    const m = new Map();
    return { get: (k: any) => m.get(k) ?? null, set: (k: any, v: any) => void m.set(k, v), remove: (k: any) => void m.delete(k) };
}
function browserStorage(): KeyValueStorage | null {
    try {
        const ls = globalThis.localStorage;
        if (!ls)
            return null;
        const probe = "__zyv_probe__";
        ls.setItem(probe, "1");
        ls.removeItem(probe);
        return { get: (k: any) => ls.getItem(k), set: (k: any, v: any) => ls.setItem(k, v), remove: (k: any) => ls.removeItem(k) };
    }
    catch {
        return null;
    }
}
function base64url(bytes: Uint8Array): string {
    let s = "";
    bytes.forEach((b: any) => (s += String.fromCharCode(b)));
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string): ArrayBuffer {
    const b = atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "="));
    const out = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++)
        out[i] = b.charCodeAt(i);
    return out.buffer;
}
const b64 = (buf: ArrayBuffer | null) => (buf ? base64url(new Uint8Array(buf)) : undefined);
/** The browser's passkey API (navigator.credentials), or null outside a browser that supports passkeys. */
function webauthn(): CredentialsContainer | null {
    const nav = globalThis.navigator;
    return nav?.credentials && globalThis.PublicKeyCredential ? nav.credentials : null;
}
/** Turns a PublicKeyCredential into the JSON the server checks (WebAuthn's standard JSON form). */
function credentialJson(c: any) {
    const r = c!.response;
    const response: any = { clientDataJSON: b64(r.clientDataJSON) };
    if ("attestationObject" in r && r.attestationObject) {
        response.attestationObject = b64(r.attestationObject);
        response.transports = typeof r.getTransports === "function" ? r.getTransports() : [];
    }
    else {
        response.authenticatorData = b64(r.authenticatorData);
        response.signature = b64(r.signature);
        response.userHandle = b64(r.userHandle);
    }
    return { id: c!.id, rawId: b64(c!.rawId), type: c!.type, response, clientExtensionResults: c!.getClientExtensionResults?.() ?? {}, authenticatorAttachment: c!.authenticatorAttachment ?? undefined };
}
async function pkcePair() {
    const verifier = base64url(globalThis.crypto.getRandomValues(new Uint8Array(48)));
    const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    return { verifier, challenge: base64url(new Uint8Array(digest)) };
}
/** A CAPTCHA token for the request body (only apps with their own CAPTCHA keys need one). */
const cap = (p: { captchaToken?: string }) => (p.captchaToken ? { captcha_token: p.captchaToken } : {});
const err = (code: string, message: string, status: any = 0): { data: null; error: ZyvError } => ({ data: null, error: { code, message, status } });
export function createClient(url: string, key: string, options: ClientOptions = {}): VybaseClient {
    if (!url)
        throw new Error("createClient: url is required, e.g. https://api.vybase.in");
    if (!key)
        throw new Error("createClient: key is required — your project's publishable key (pk_…)");
    if (key.startsWith("sk_") && typeof globalThis.window !== "undefined") {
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
    /** The invisible bot check: finds a nonce whose SHA-256(challenge:nonce) starts with `bits` zero bits. */
    async function solveProof(challenge: string, bits: number) {
        const enc = new TextEncoder();
        for (let i = 0;; i++) {
            const nonce = i.toString(36);
            const d = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(`${challenge}:${nonce}`)));
            let n = 0;
            for (const byte of d) {
                if (byte === 0) {
                    n += 8;
                    continue;
                }
                n += Math.clz32(byte) - 24;
                break;
            }
            if (n >= bits)
                return nonce;
        }
    }
    /** Gets a challenge and solves it: the value of the x-vybase-proof header. */
    async function proof(path: any = "/v1/auth/challenge"): Promise<string | null> {
        try {
            const res = await doFetch(`${base}${path}`, { headers: { "x-zyvraon-key": key } });
            if (!res.ok)
                return null;
            const c = (await res.json()) as { challenge: string; bits: number };
            return `${c.challenge}.${await solveProof(c.challenge, c.bits)}`;
        }
        catch {
            return null;
        }
    }
    let appCheck: { token: string; until: number } | null = null;
    let appChecking: Promise<string | null> | null = null;
    /** An app check token (kept until 5 minutes before it expires). */
    async function appCheckToken(force: any = false) {
        if (!force && appCheck && appCheck.until > Date.now())
            return appCheck.token;
        appChecking ??= (async () => {
            try {
                const android = typeof options.appCheck === "object" ? options.appCheck.android : undefined;
                let res;
                if (android) {
                    const c = (await (await doFetch(`${base}/v1/app-check/challenge`, { headers: { "x-zyvraon-key": key } })).json()) as { challenge: string };
                    const integrity = await android(c.challenge);
                    res = await doFetch(`${base}/v1/app-check/token`, { method: "POST", headers: { "x-zyvraon-key": key, "content-type": "application/json" }, body: JSON.stringify({ platform: "android", challenge: c.challenge, integrity_token: integrity }) });
                }
                else {
                    const p = await proof("/v1/app-check/challenge");
                    res = await doFetch(`${base}/v1/app-check/token`, { method: "POST", headers: { "x-zyvraon-key": key, "content-type": "application/json", ...(p ? { "x-vybase-proof": p } : {}) }, body: JSON.stringify({ platform: "web" }) });
                }
                if (!res.ok)
                    return null;
                const j = (await res.json()) as { token: string; expires_in: number };
                appCheck = { token: j.token, until: Date.now() + (j.expires_in - 300) * 1000 };
                return j.token;
            }
            catch {
                return null;
            }
            finally {
                appChecking = null;
            }
        })();
        return appChecking;
    }
    async function request<T = any>(method: string, path: string, body?: unknown, token?: string, extra: Record<string, string> = {}): Promise<Result<T>> {
        const headers: Record<string, string> = { "x-zyvraon-key": key, ...extra };
        if (body !== undefined)
            headers["content-type"] = "application/json";
        if (token)
            headers.authorization = `Bearer ${token}`;
        let res;
        try {
            res = await doFetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
        }
        catch (e: any) {
            return err("network_error", String((e as Error)?.message ?? e));
        }
        if (res.status === 204)
            return { data: null as T, error: null };
        const json = (await res.json().catch(() => null)) as ({ error?: { code: string; message: string } } & T) | null;
        // Bot protection is on for this app: solve the invisible check and send the request once more.
        if (res.status === 403 && json?.error?.code === "bot_check_required" && !extra["x-vybase-proof"]) {
            const p = await proof();
            if (p)
                return request(method, path, body, token, { ...extra, "x-vybase-proof": p });
        }
        if (!res.ok)
            return err(json?.error?.code ?? "http_error", json?.error?.message ?? res.statusText, res.status);
        return { data: json as T, error: null };
    }
    async function load(): Promise<ZyvSession | null> {
        const raw = await storage.get(storageKey);
        if (!raw)
            return null;
        try {
            return JSON.parse(raw) as ZyvSession;
        }
        catch {
            return null;
        }
    }
    function emit(event: AuthEvent, session: ZyvSession | null) {
        listeners.forEach((fn: any) => {
            try {
                fn(event, session);
            }
            catch (e: any) {
                console.error(e);
            }
        });
    }
    async function save(raw: RawAuth, event: AuthEvent) {
        if (!raw.session)
            return null;
        const session = { ...raw.session, expires_at: Date.now() + raw.session.expires_in * 1000, user: raw.user };
        await storage.set(storageKey, JSON.stringify(session));
        emit(event, session);
        return session;
    }
    async function clear() {
        await storage.remove(storageKey);
        emit("SIGNED_OUT", null);
    }
    async function toAuth(r: Result<RawAuth>, event: AuthEvent = "SIGNED_IN"): Promise<AuthResult> {
        if (r.error)
            return r;
        const ev = r.data.type === "recovery" ? "PASSWORD_RECOVERY" : event;
        const session = await save(r.data, ev);
        return { data: { user: r.data.user, session, verification_required: r.data.verification_required, type: r.data.type, ...(r.data.mfa ? { mfa: r.data.mfa } : {}) }, error: null };
    }
    async function currentToken(): Promise<Result<string>> {
        const s = await auth.getSession();
        if (s.error)
            return s;
        if (!s.data)
            return err("no_session", "Not signed in.", 401);
        return { data: s.data.access_token, error: null };
    }
    const auth = {
        /** Which sign-in methods this project has turned on — use it to render the sign-in screen. */
        getSettings: () => request("GET", "/v1/auth/settings"),
        /** `ageConfirmed`: the person ticked "I'm 18 or older, or have a parent's permission" (recorded with the time). */
        signUp(p: any) {
            return request("POST", "/v1/auth/signup", { email: p.email, password: p.password, metadata: p.metadata, redirect_to: p.redirectTo, ...(p.ageConfirmed ? { age_confirmed: true } : {}), ...cap(p) }).then((r: any) => toAuth(r));
        },
        /**
         * Guest sign-in: the person uses the app straight away, with a real user id (auth.uid in rules) and no email.
         * Later, linkIdentity() adds an email, phone or Google/GitHub/… and everything they made stays theirs.
         * Turn it on in the console (Sign-in methods → Guest). Guests not seen for 30 days are deleted (adjustable).
         */
        signInAnonymously(p: any = {}) {
            return request("POST", "/v1/auth/anonymous", { ...(p.metadata ? { metadata: p.metadata } : {}), ...cap(p) }).then((r: any) => toAuth(r));
        },
        /**
         * Turns the signed-in user (usually a guest) into a real account, keeping the same user id and all their data:
         *  - { email, password }: with email confirmation on, they stay a guest until they open the link;
         *  - { email, code } or { phone, code }: send the code first with signInWithOtp();
         *  - { provider: "google" | "github" | … }: a browser redirect like signInWithOAuth; finish with
         *    exchangeCodeForSession(code) on return (the URL also has type=link).
         * Fails with email_taken / phone_taken / identity_taken when that already belongs to another user of the app.
         */
        async linkIdentity(p: any) {
            const t = await currentToken();
            if (t.error)
                return t;
            if ("provider" in p) {
                const start = await request("POST", "/v1/auth/user/link/start", {}, t.data);
                if (start.error)
                    return start;
                const r = await auth.signInWithOAuth({ provider: p.provider, redirectTo: p.redirectTo, skipBrowserRedirect: true });
                if (r.error)
                    return r;
                const url = `${r.data.url}&link_token=${encodeURIComponent(start.data.link_token)}`;
                const loc = globalThis.location;
                if (!p.skipBrowserRedirect && loc)
                    loc.assign(url);
                return { data: { url }, error: null };
            }
            const body = "password" in p ? { email: p.email, password: p.password, redirect_to: p.redirectTo } : p;
            return toAuth(await request("POST", "/v1/auth/user/link", body, t.data), "USER_UPDATED");
        },
        /**
         * Passkeys: sign in with a fingerprint, face or the phone's screen lock (no password). Works in browsers on the
         * app's own web address (Site URL or a redirect URL). Turn it on in Sign-in methods → Passkeys. A passkey sign-in
         * counts as two-step sign-in. Errors: passkey_not_found (not added to any account here), passkey_cancelled.
         */
        async signInWithPasskey() {
            const cred = webauthn();
            if (!cred)
                return err("passkey_unsupported", "This browser doesn't support passkeys.");
            const o = await request("POST", "/v1/auth/passkeys/login/options", {}); // eslint-disable-line @typescript-eslint/no-explicit-any
            if (o.error)
                return o;
            const opt = o.data.options;
            let c;
            try {
                c = (await cred.get({
                    publicKey: {
                        challenge: fromB64url(opt.challenge),
                        rpId: opt.rpId,
                        timeout: opt.timeout,
                        userVerification: opt.userVerification,
                        allowCredentials: (opt.allowCredentials ?? []).map((a: any) => ({ ...a, id: fromB64url(a.id) })),
                    },
                }));
            }
            catch (e: any) {
                return err("passkey_cancelled", String(e?.message ?? e));
            }
            if (!c)
                return err("passkey_cancelled", "No passkey was chosen.");
            return toAuth(await request("POST", "/v1/auth/passkeys/login", { challenge_id: o.data.challenge_id, response: credentialJson(c) }));
        },
        /** Adds a passkey to the signed-in user (show it in your settings screen: "Add a passkey"). */
        async registerPasskey(p: any = {}) {
            const cred = webauthn();
            if (!cred)
                return err("passkey_unsupported", "This browser doesn't support passkeys.");
            const t = await currentToken();
            if (t.error)
                return t;
            const o = await request("POST", "/v1/auth/passkeys/register/options", {}, t.data); // eslint-disable-line @typescript-eslint/no-explicit-any
            if (o.error)
                return o;
            const opt = o.data.options;
            let c;
            try {
                c = (await cred.create({
                    publicKey: {
                        ...opt,
                        challenge: fromB64url(opt.challenge),
                        user: { ...opt.user, id: fromB64url(opt.user.id) },
                        excludeCredentials: (opt.excludeCredentials ?? []).map((a: any) => ({ ...a, id: fromB64url(a.id) })),
                    },
                }));
            }
            catch (e: any) {
                return err("passkey_cancelled", String(e?.message ?? e));
            }
            if (!c)
                return err("passkey_cancelled", "No passkey was made.");
            return request("POST", "/v1/auth/passkeys/register", { challenge_id: o.data.challenge_id, response: credentialJson(c), name: p.name }, t.data);
        },
        /** The signed-in user's passkeys (name, synced or a security key, last used). */
        async listPasskeys() {
            const t = await currentToken();
            if (t.error)
                return t;
            return request("GET", "/v1/auth/passkeys", undefined, t.data);
        },
        async removePasskey(id: any) {
            const t = await currentToken();
            if (t.error)
                return t;
            return request("DELETE", `/v1/auth/passkeys/${encodeURIComponent(id)}`, undefined, t.data);
        },
        /** `captchaToken`: only when this app uses its own CAPTCHA keys (the invisible bot check needs nothing). */
        signInWithPassword(p: any) {
            return request("POST", "/v1/auth/login", { email: p.email, password: p.password, ...cap(p) }).then((r: any) => toAuth(r));
        },
        /** Sends a 6-digit code by email, SMS or WhatsApp. The account is created on first verify. */
        signInWithOtp(p: any) {
            const { captchaToken, ...target } = p;
            return request("POST", "/v1/auth/otp/send", { ...target, ...cap({ captchaToken }) });
        },
        verifyOtp(p: any) {
            return request("POST", "/v1/auth/otp/verify", p).then((r: any) => toAuth(r));
        },
        /** Sends the confirmation link again (only to accounts that are not confirmed yet). */
        resendVerification(p: any) {
            return request("POST", "/v1/auth/verify/resend", { email: p.email, redirect_to: p.redirectTo, ...cap(p) });
        },
        /**
         * Sign-in by email link: emails a link that signs the user in (new users are created unless `createUser: false`).
         * The link opens `redirectTo` (default: the Site URL) with ?code=…&type=magiclink, and the SDK finishes the sign-in
         * on that page by itself. The link works once, on any device, for 15 minutes.
         */
        signInWithMagicLink(p: any) {
            return request("POST", "/v1/auth/magiclink", { email: p.email, redirect_to: p.redirectTo, create_user: p.createUser, ...cap(p) });
        },
        /** Emails a reset link. The link returns to `redirectTo` with ?code=…&type=recovery; then call updateUser({ password }). */
        resetPasswordForEmail(p: any) {
            return request("POST", "/v1/auth/recover", { email: p.email, redirect_to: p.redirectTo, ...cap(p) });
        },
        /**
         * Browser redirect to Google, GitHub, Microsoft, Facebook, Discord or Vybase. Returns the URL; in browsers it also navigates unless
         * `skipBrowserRedirect` is set (useful for mobile in-app browsers).
         *
         * Google with zero setup (Vybase's shared Google app) is recommended for testing; it works in production too.
         * Google's screen then says "Vybase", and Android/Flutter apps go through a quick browser sheet. With your own
         * Google keys (console → Sign-in methods → Google, about 10 minutes) Google shows your app's name and logo, and
         * native apps can use Google's one-tap popup with `signInWithIdToken`. Users keep their accounts when you switch.
         */
        async signInWithOAuth(p: any) {
            const { verifier, challenge } = await pkcePair();
            await storage.set(verifierKey, verifier);
            const u = new URL(`${base}/v1/auth/authorize`);
            const here = globalThis.location;
            const redirectTo = p.redirectTo ?? (here ? `${here.origin}${here.pathname}` : "");
            if (!redirectTo)
                return err("redirect_required", "Pass redirectTo when not running in a browser.");
            u.search = new URLSearchParams({ provider: p.provider, redirect_to: redirectTo, code_challenge: challenge, apikey: key }).toString();
            const loc = globalThis.location;
            if (!p.skipBrowserRedirect && loc)
                loc.assign(u.toString());
            return { data: { url: u.toString() }, error: null };
        },
        /**
         * Single sign-on (SAML) for companies: the user types their work email and goes to their company's sign-in
         * page; they come back to `redirectTo` with ?code= (finish with exchangeCodeForSession, as after OAuth).
         * Check first with ssoAvailable(email) to show a "Continue with SSO" button only to those companies.
         */
        async signInWithSSO(p: any) {
            if (!p.email && !p.domain && !p.connectionId)
                return err("saml_domain_required", "Pass the user's work email, their domain or a connection id.");
            const { verifier, challenge } = await pkcePair();
            await storage.set(verifierKey, verifier);
            const loc = globalThis.location;
            const redirectTo = p.redirectTo ?? (loc ? `${loc.origin}${loc.pathname}` : "");
            if (!redirectTo)
                return err("redirect_required", "Pass redirectTo when not running in a browser.");
            const u = new URL(`${base}/v1/sso/start`);
            const q: Record<string, string> = { redirect_to: redirectTo, code_challenge: challenge, apikey: key };
            if (p.email)
                q.email = p.email;
            if (p.domain)
                q.domain = p.domain;
            if (p.connectionId)
                q.connection = p.connectionId;
            u.search = new URLSearchParams(q).toString();
            if (!p.skipBrowserRedirect && loc)
                loc.assign(u.toString());
            return { data: { url: u.toString() }, error: null };
        },
        /** True when this email's company signs in with single sign-on in this app. */
        async ssoAvailable(emailOrDomain: any) {
            const d = emailOrDomain.includes("@") ? emailOrDomain.split("@")[1] : emailOrDomain;
            const r = await raw("GET", `/v1/sso/check?domain=${encodeURIComponent(d)}`);
            return r.data?.sso === true;
        },
        /**
         * The easiest way to add sign-in: send the user to Vybase's hosted login page (every method this project
         * has turned on, already designed). They come back to `redirectTo` — by default this very page — signed in.
         */
        async signInWithHostedPage(p: any = {}) {
            const loc = globalThis.location;
            const redirectTo = p.redirectTo ?? (loc ? `${loc.origin}${loc.pathname}` : undefined);
            if (!redirectTo)
                return err("redirect_required", "Pass redirectTo when not running in a browser.");
            const { verifier, challenge } = await pkcePair();
            await storage.set(verifierKey, verifier);
            const u = new URL(`${(options.hostedUrl ?? "https://id.vybase.in").replace(/\/+$/, "")}/login/${encodeURIComponent(key)}`);
            u.search = new URLSearchParams({ redirect_to: redirectTo, code_challenge: challenge, api: base }).toString();
            if (!p.skipBrowserRedirect && loc)
                loc.assign(u.toString());
            return { data: { url: u.toString() }, error: null };
        },
        /** Finishes a redirect sign-in: OAuth, email confirmation or password recovery link. */
        async exchangeCodeForSession(code: any) {
            const verifier = (await storage.get(verifierKey)) ?? undefined;
            const r = await request("POST", "/v1/auth/token", { code, code_verifier: verifier });
            if (!r.error)
                await storage.remove(verifierKey);
            return toAuth(r);
        },
        /**
         * Native apps: sign in with a Google ID token obtained on the device (Google's one-tap popup). Needs your own
         * Google keys with the Android client ID added in the console; zero-setup Google uses a browser sheet instead.
         */
        signInWithIdToken(p: any) {
            return request("POST", "/v1/auth/idtoken", { provider: p.provider, id_token: p.token, nonce: p.nonce }).then((r: any) => toAuth(r));
        },
        /** Native apps: links a Google ID token to the signed-in user (a guest keeps their id and data). */
        async linkIdToken(p: any) {
            const t = await currentToken();
            if (t.error)
                return t;
            return toAuth(await request("POST", "/v1/auth/idtoken", { provider: p.provider, id_token: p.token, nonce: p.nonce, link: true }, t.data), "USER_UPDATED");
        },
        /** The stored session, refreshed first when the access token is about to expire. */
        async getSession(): Promise<Result<ZyvSession | null>> {
            const s = await load();
            if (!s)
                return { data: null, error: null };
            if (autoRefresh && s.expires_at - Date.now() < 60_000) {
                const r = await auth.refreshSession();
                if (r.error && r.error.status === 0)
                    return { data: s, error: null }; // offline: keep the old one
                return r;
            }
            return { data: s, error: null };
        },
        refreshSession(): Promise<Result<ZyvSession>> {
            // One refresh at a time: a refresh token is single-use.
            refreshing ??= (async () => {
                const s = await load();
                if (!s)
                    return err("no_session", "Not signed in.", 401);
                const r = await request("POST", "/v1/auth/refresh", { refresh_token: s.refresh_token });
                if (r.error) {
                    if (r.error.code === "refresh_conflict") {
                        // Another tab refreshed this session a moment ago: pick up its newer tokens from shared storage.
                        for (const wait of [0, 800]) {
                            if (wait)
                                await new Promise((res: any) => setTimeout(res, wait));
                            const latest = await load();
                            if (latest && latest.refresh_token !== s.refresh_token)
                                return { data: latest, error: null };
                        }
                        return r;
                    }
                    if (r.error.status === 401)
                        await clear();
                    return r;
                }
                return { data: (await save(r.data, "TOKEN_REFRESHED"))!, error: null };
            })().finally(() => {
                refreshing = null;
            });
            return refreshing;
        },
        /** Fetches the user from the server (always fresh). */
        async getUser() {
            const t = await currentToken();
            if (t.error)
                return t;
            const r = await request("GET", "/v1/auth/user", undefined, t.data);
            return r.error ? r : { data: r.data.user, error: null };
        },
        /**
         * "Download my data" for the signed-in user: their account, sign-in methods, sessions, sign-in log, and the
         * documents and files they created, as JSON (India's DPDP Act gives people this right; show it in your settings).
         */
        async exportMyData() {
            const t = await currentToken();
            if (t.error)
                return t;
            return request("GET", "/v1/auth/user/export", undefined, t.data);
        },
        /**
         * "Delete my account" for the signed-in user: their documents and files, then the account (sessions, sign-in methods
         * and 2FA go with it), and signs out. Can't be undone. With two-step sign-in on, the session must have passed it.
         */
        async deleteMyAccount() {
            const t = await currentToken();
            if (t.error)
                return t;
            const r = await request("DELETE", "/v1/auth/user", undefined, t.data);
            if (!r.error)
                await clear();
            return r;
        },
        async updateUser(p: any) {
            const t = await currentToken();
            if (t.error)
                return t;
            const r = await request("PATCH", "/v1/auth/user", p, t.data);
            if (r.error)
                return r;
            const s = await load();
            if (s) {
                const next = { ...s, user: r.data.user };
                await storage.set(storageKey, JSON.stringify(next));
                emit("USER_UPDATED", next);
            }
            return { data: r.data.user, error: null };
        },
        /** scope "global" signs out every device. */
        async signOut(opts: any = {}) {
            const s = await load();
            let error = null;
            if (s) {
                const r = await request("POST", `/v1/auth/logout${opts.scope === "global" ? "?scope=global" : ""}`, undefined, s.access_token);
                error = r.error && r.error.status !== 401 ? r.error : null;
            }
            await clear();
            return { error };
        },
        /**
         * Two-factor sign-in with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy, …).
         *
         *   const r = await zyv.auth.signInWithPassword({ email, password });
         *   if (r.data?.mfa?.required === "verify") await zyv.auth.mfa.verify({ token: r.data.mfa.token, code });
         *
         *   // Settings screen (signed in): turn it on
         *   const { data: f } = await zyv.auth.mfa.enroll();        // show <img src={f.qr_code}>
         *   const { data } = await zyv.auth.mfa.verifyEnrollment({ factorId: f.id, code });  // data.recovery_codes: show once
         */
        mfa: {
            /** Second step of a sign-in: the code from the app, or one of the recovery codes. */
            verify(p: any) {
                const body = { mfa_token: p.token, ...("code" in p ? { code: p.code, factor_id: p.factorId } : { recovery_code: p.recoveryCode }) };
                return request("POST", "/v1/auth/mfa/verify", body).then(async (r: any) => {
                    const out = await toAuth(r);
                    return !r.error && r.data.recovery_codes_left !== undefined ? Object.assign(out, { recoveryCodesLeft: r.data.recovery_codes_left }) : out;
                });
            },
            /** Starts setting up an authenticator app. Signed in, or with the token of a sign-in that requires 2FA setup. */
            async enroll(p: any = {}) {
                const t = p.token ? null : await currentToken();
                if (t?.error)
                    return t;
                return request("POST", "/v1/auth/mfa/enroll", { mfa_token: p.token, friendly_name: p.friendlyName }, t?.data ?? undefined);
            },
            /**
             * Finishes setup with the first code from the app. Returns recovery codes to show once (null when the account
             * already had some). During a sign-in (token given) it also signs in; when already signed in, the session is
             * refreshed so its token carries aal2.
             */
            async verifyEnrollment(p: any) {
                const t = p.token ? null : await currentToken();
                if (t?.error)
                    return t;
                const r = await request("POST", "/v1/auth/mfa/enroll/verify", { factor_id: p.factorId, code: p.code, mfa_token: p.token }, t?.data ?? undefined);
                if (r.error)
                    return r;
                let session = null;
                if (r.data.session)
                    session = await save(r.data, "SIGNED_IN");
                else {
                    const refreshed = await auth.refreshSession();
                    session = refreshed.data ?? null;
                }
                return { data: { factor: r.data.factor, recovery_codes: r.data.recovery_codes ?? null, session }, error: null };
            },
            /** The signed-in user's authenticator apps, recovery codes left, the app's 2FA mode and this session's level. */
            async listFactors() {
                const t = await currentToken();
                if (t.error)
                    return t;
                return request("GET", "/v1/auth/mfa/factors", undefined, t?.data ?? undefined);
            },
            /** Removes an authenticator app. Needs a current code (or a recovery code) to prove it's really the user. */
            async unenroll(p: any) {
                const t = await currentToken();
                if (t.error)
                    return t;
                return request("DELETE", `/v1/auth/mfa/factors/${encodeURIComponent(p.factorId)}`, { code: p.code, recovery_code: p.recoveryCode }, t?.data ?? undefined);
            },
            /** Ten new recovery codes (the old ones stop working). Needs a current code. */
            async regenerateRecoveryCodes(p: any) {
                const t = await currentToken();
                if (t.error)
                    return t;
                return request("POST", "/v1/auth/mfa/recovery-codes", { code: p.code, recovery_code: p.recoveryCode }, t?.data ?? undefined);
            },
        },
        onAuthStateChange(fn: any) {
            listeners.add(fn);
            return { unsubscribe: () => void listeners.delete(fn) };
        },
        /** Server-side user management. Needs the secret key (sk_…) — never ship it to browsers or apps. */
        admin: {
            listUsers: (p: any = {}) => {
                const qs = new URLSearchParams();
                if (p.q)
                    qs.set("q", p.q);
                if (p.page)
                    qs.set("page", String(p.page));
                if (p.perPage)
                    qs.set("per_page", String(p.perPage));
                return request("GET", `/v1/auth/admin/users?${qs}`);
            },
            getUser: (id: any) => request("GET", `/v1/auth/admin/users/${encodeURIComponent(id)}`).then(unwrapUser),
            createUser: (p: any) => request("POST", "/v1/auth/admin/users", p).then(unwrapUser),
            /** app_metadata (e.g. { role: "seller" }) is merged; a key set to null is removed. */
            updateUser: (id: any, p: any) => request("PATCH", `/v1/auth/admin/users/${encodeURIComponent(id)}`, p).then(unwrapUser),
            deleteUser: (id: any) => request("DELETE", `/v1/auth/admin/users/${encodeURIComponent(id)}`),
            signOutUser: (id: any) => request("POST", `/v1/auth/admin/users/${encodeURIComponent(id)}/logout`),
        },
    };
    function unwrapUser(r: any) {
        return r.error ? r : { data: r.data.user, error: null };
    }
    // Finish a redirect sign-in automatically when the page loads with ?code=.
    if ((options.detectSessionInUrl ?? true) && typeof globalThis.location !== "undefined") {
        const loc = globalThis.location;
        const params = new URLSearchParams(loc.search);
        const code = params.get("code");
        if (code && code.length >= 20) {
            void auth.exchangeCodeForSession(code).then(() => {
                params.delete("code");
                params.delete("type");
                const h = globalThis.history;
                const qs = params.toString();
                h?.replaceState(h.state, "", `${loc.pathname}${qs ? `?${qs}` : ""}${loc.hash}`);
            });
        }
    }
    const g = globalThis;
    if (g.window && g.document) {
        const doc = g.document;
        // Keep the access token fresh in the background, so API calls never wait on a refresh.
        if (autoRefresh) {
            const tick = async () => {
                if (doc.visibilityState === "hidden")
                    return;
                const s = await load();
                if (s && s.expires_at - Date.now() < 120_000)
                    await auth.refreshSession();
            };
            setInterval(() => void tick(), 30_000);
            doc.addEventListener("visibilitychange", () => void tick());
        }
        // Sign-in / sign-out / refresh in one tab updates every other tab of the same app.
        if (!options.storage) {
            g.window.addEventListener("storage", (e: any) => {
                if (e.key !== storageKey)
                    return;
                let next = null;
                try {
                    next = e.newValue ? JSON.parse(e.newValue) : null;
                }
                catch {
                    next = null;
                }
                emit(!next ? "SIGNED_OUT" : e.oldValue ? "TOKEN_REFRESHED" : "SIGNED_IN", next);
            });
        }
    }
    /** The signed-in user's token, if any (storage works without one for public files and secret keys). */
    async function optionalToken(): Promise<string | undefined> {
        const s = await auth.getSession();
        return s.data?.access_token ?? undefined;
    }
    const encPath = (p: string) => (p ?? "").replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/");
    async function raw<T = any>(method: string, path: string, body?: BodyInit, contentType?: string, extra: Record<string, string> = {}, retried: any = false): Promise<Result<T>> {
        const headers: Record<string, string> = { "x-zyvraon-key": key, ...extra };
        const token = await optionalToken();
        if (token)
            headers.authorization = `Bearer ${token}`;
        if (contentType)
            headers["content-type"] = contentType;
        if (options.appCheck && !headers["x-vybase-app-check"]) {
            const ac = await appCheckToken();
            if (ac)
                headers["x-vybase-app-check"] = ac;
        }
        let res;
        try {
            res = await doFetch(`${base}${path}`, { method, headers, body });
        }
        catch (e: any) {
            return err("network_error", String((e as Error)?.message ?? e));
        }
        if (res.status === 204)
            return { data: null as T, error: null };
        if (!res.ok) {
            const json = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
            // App check is enforced for this project: get a fresh token and try once more.
            if (res.status === 401 && json?.error?.code === "app_check_failed" && !retried) {
                const ac = await appCheckToken(true);
                if (ac)
                    return raw(method, path, body, contentType, { ...extra, "x-vybase-app-check": ac }, true);
            }
            return err(json?.error?.code ?? "http_error", json?.error?.message ?? res.statusText, res.status);
        }
        const type = res.headers.get("content-type") ?? "";
        return { data: (type.includes("application/json") ? await res.json() : await res.blob()) as T, error: null };
    }
    /** Headers for an app request to storage (key, signed-in user, app check). */
    async function appHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
        const headers: Record<string, string> = { "x-zyvraon-key": key, ...extra };
        const token = await optionalToken();
        if (token)
            headers.authorization = `Bearer ${token}`;
        if (options.appCheck) {
            const ac = await appCheckToken();
            if (ac)
                headers["x-vybase-app-check"] = ac;
        }
        return headers;
    }
    /** Resumable upload (TUS 1.0): create, then send chunks; a stored link lets a later call continue. */
    async function resumableUpload(bucket: string, path: string, data: Blob | Uint8Array, size: number, type: string, opts: UploadOptions) {
        const chunk = Math.max(256 * 1024, Math.min(opts.chunkSize ?? 6 * 1024 * 1024, 90 * 1024 * 1024));
        const last = typeof Blob !== "undefined" && data instanceof Blob && "lastModified" in data ? data.lastModified : 0;
        const memo = `zyv-upload:${key.slice(0, 12)}:${bucket}:${path}:${size}:${last}`;
        const progress = (loaded: number) => opts.onProgress?.({ loaded, total: size, percent: Math.floor((loaded / size) * 100) });
        const tus = { "tus-resumable": "1.0.0" };
        const b64 = (v: string) => {
            const bytes = new TextEncoder().encode(v);
            let bin = "";
            for (const x of bytes)
                bin += String.fromCharCode(x);
            return btoa(bin);
        };
        const call = async (url: any, init: any) => {
            if (opts.signal?.aborted)
                throw Object.assign(new Error("Upload cancelled"), { code: "aborted" });
            return doFetch(url, { ...init, signal: opts.signal });
        };
        const offsetOf = async (url: any) => {
            const r = await call(url, { method: "HEAD", headers: await appHeaders(tus) });
            return r.ok ? Number(r.headers.get("upload-offset") ?? 0) : null;
        };
        try {
            let url = await storage.get(memo);
            let offset = url ? await offsetOf(url).catch(() => null) : null;
            if (offset === null) {
                const meta = `bucketName ${b64(bucket)},objectName ${b64(path.replace(/^\/+/, ""))},contentType ${b64(type)}`;
                const r = await call(`${base}/storage/v1/upload/resumable`, {
                    method: "POST",
                    headers: await appHeaders({ ...tus, "upload-length": String(size), "upload-metadata": meta, ...(opts.upsert ? { "x-upsert": "true" } : {}) }),
                });
                if (!r.ok) {
                    const j = (await r.json().catch(() => null));
                    return err(j?.error?.code ?? "http_error", j?.error?.message ?? r.statusText, r.status);
                }
                url = r.headers.get("location");
                offset = 0;
                await storage.set(memo, url!);
            }
            progress(offset);
            let tries = 0;
            for (;;) {
                const end = Math.min(size, offset + chunk);
                const part = data instanceof Uint8Array ? data.subarray(offset, end) : data.slice(offset, end);
                let r;
                try {
                    r = await call(url, { method: "PATCH", headers: await appHeaders({ ...tus, "upload-offset": String(offset), "content-type": "application/offset+octet-stream" }), body: part });
                }
                catch (e: any) {
                    if (e.code === "aborted" || opts.signal?.aborted)
                        throw e;
                    // Connection dropped: wait, ask the server how far it got, continue.
                    if (++tries > 5)
                        return err("network_error", String(e?.message ?? e));
                    await new Promise((res: any) => setTimeout(res, 500 * 2 ** tries));
                    const at = await offsetOf(url).catch(() => null);
                    if (at !== null)
                        offset = at;
                    continue;
                }
                if (r.status === 409) {
                    const at = await offsetOf(url);
                    if (at === null || ++tries > 5)
                        return err("upload_failed", "The upload got out of step. Try again.", r.status);
                    offset = at;
                    continue;
                }
                if (!r.ok) {
                    const j = (await r.json().catch(() => null));
                    if (r.status === 404)
                        await storage.remove(memo);
                    return err(j?.error?.code ?? "http_error", j?.error?.message ?? r.statusText, r.status);
                }
                tries = 0;
                offset = Number(r.headers.get("upload-offset") ?? end);
                progress(offset);
                if (offset >= size) {
                    await storage.remove(memo);
                    const info = r.headers.get("x-vybase-file");
                    const json = info ? new TextDecoder().decode(Uint8Array.from(atob(info.replace(/-/g, "+").replace(/_/g, "/")), (ch: any) => ch.charCodeAt(0))) : "null";
                    return { data: { file: JSON.parse(json) }, error: null };
                }
            }
        }
        catch (e: any) {
            if (e.code === "aborted" || opts.signal?.aborted)
                return err("aborted", "Upload cancelled.");
            return err("network_error", String(e?.message ?? e));
        }
    }
    /**
     * Files (Vybase Storage). Buckets are made in the console. In a bucket with the default rules, signed-in users
     * write inside their own folder: `${user.id}/avatar.png`.
     *
     *   const { data } = await zyv.storage.from("avatars").upload(`${user.id}/me.png`, file);
     *   const url = zyv.storage.from("avatars").getPublicUrl(`${user.id}/me.png`, { width: 256 });
     */
    const files = {
        from(bucket: any) {
            const b = encodeURIComponent(bucket);
            return {
                /**
                 * Uploads a file. Files over 6 MB (or with `resumable: true`) go in chunks that survive a dropped connection:
                 * calling upload again with the same file continues where it stopped (up to 24 hours, files up to 5 GB).
                 * `onProgress` reports bytes sent; `signal` cancels.
                 */
                async upload(path: any, file: any, opts: any = {}) {
                    const type = opts.contentType ?? (typeof Blob !== "undefined" && file instanceof Blob && file.type ? file.type : "application/octet-stream");
                    const data = typeof file === "string" ? new TextEncoder().encode(file) : file instanceof ArrayBuffer ? new Uint8Array(file) : file;
                    const size = data instanceof Uint8Array ? data.byteLength : data.size;
                    if (opts.resumable || size > RESUMABLE_OVER)
                        return resumableUpload(bucket, path, data, size, type, opts);
                    opts.onProgress?.({ loaded: 0, total: size, percent: 0 });
                    const r = await raw("POST", `/storage/v1/object/${b}/${encPath(path)}${opts.upsert ? "?upsert=true" : ""}`, data, type);
                    if (!r.error)
                        opts.onProgress?.({ loaded: size, total: size, percent: 100 });
                    return r;
                },
                download: (path: any) => raw("GET", `/storage/v1/object/${b}/${encPath(path)}`),
                remove: (path: any) => raw("DELETE", `/storage/v1/object/${b}/${encPath(path)}`),
                list: (prefix: any = "", opts: any = {}) => raw("GET", `/storage/v1/list/${b}?prefix=${encodeURIComponent(prefix)}&limit=${opts.limit ?? 100}`),
                /** A link anyone can open until it expires (for private files). */
                createSignedUrl: (path: any, expiresIn: any = 3600) => raw("POST", `/storage/v1/sign/${b}/${encPath(path)}`, JSON.stringify({ expires_in: expiresIn }), "application/json"),
                /** For public buckets: a plain link. `width` resizes images (and serves WebP/AVIF when the browser can). */
                getPublicUrl(path: any, opts: any = {}) {
                    const pid = opts.projectId ?? projectId;
                    if (!pid)
                        throw new Error("getPublicUrl: pass { projectId } or call after any upload/list (the project id is learned from them)");
                    const q = opts.width ? `?w=${opts.width}${opts.quality ? `&q=${opts.quality}` : ""}` : "";
                    return `${base}/storage/v1/public/${pid}/${b}/${encPath(path)}${q}`;
                },
            };
        },
    };
    // Public links need the project id; uploads and lists tell us (from the public_url they return).
    let projectId = options.projectId ?? null;
    const learn = files.from;
    files.from = (bucket: any) => {
        const api = learn(bucket);
        const remember = (r: any) => {
            const d = r.data;
            const u = d?.file?.public_url ?? d?.files?.find((f: any) => f.public_url)?.public_url;
            const m = u ? /\/storage\/v1\/public\/([^/]+)\//.exec(u) : null;
            if (m)
                projectId = m[1];
            return r;
        };
        return { ...api, upload: (...a: any[]) => api.upload(...(a as [any, any, any])).then(remember), list: (...a: any[]) => api.list(...(a as [any, any])).then(remember) };
    };
    /**
     * Data (Vybase Database): collections of JSON documents. Collections are made in the console; their rules decide
     * who may read and write (default: signed-in users, only their own documents).
     *
     *   const { data, error } = await zyv.db.from("todos").insert({ title: "Buy milk", done: false });
     *   const { data: todos } = await zyv.db.from("todos").select({ where: [["done", "eq", false]], order: ["created_at", "desc"], limit: 20 });
     *   await zyv.db.from("todos").update(id, { done: true });
     */
    const whereParams = (p: any, where: any) => {
        for (const [f, op, v] of where ?? [])
            p.append("where", `${f}.${op}.${Array.isArray(v) ? v.join(",") : v === null ? "null" : String(v)}`);
    };
    // Offline mode, when switched on (set up right after `database`, which it reads through).
    let offline: any = null;
    const database = {
        /**
         * Every parent's documents of a sub-collection at once (Firestore's collectionGroup): "orders/items" reads the
         * items of all orders you may read. Writing needs a parent: from("orders/<id>/items").
         */
        collectionGroup(name: any) {
            return database.from(name);
        },
        /** A collection (or a sub-collection path like "orders/42/items"). */
        from(collection: any) {
            const online = database.fromOnline(collection);
            return offline ? offline.wrap(collection, online) : online;
        },
        fromOnline(collection: any) {
            const c = encodeURIComponent(collection);
            const one = (r: any) => (r.error ? r : { data: r.data.data, error: null });
            const json = (v: any) => JSON.stringify(v);
            return {
                /** Adds a document. `id` chooses its id (letters, digits, - and _); otherwise one is made. */
                insert: (doc: any, opts: any = {}) => raw("POST", `/db/v1/${c}${opts.id ? `?id=${encodeURIComponent(opts.id)}` : ""}`, json(doc), "application/json").then(one),
                /** One document. `expand` brings related documents along (see SelectQuery.expand). */
                get: (id: any, opts: any = {}) => raw("GET", `/db/v1/${c}/${encodeURIComponent(id)}${opts.expand?.length ? `?expand=${encodeURIComponent(opts.expand.join(","))}` : ""}`).then(one),
                /**
                 * A document's sub-collection: zyv.db.from("orders").doc(orderId).collection("items") is the collection
                 * "orders/<orderId>/items" (made in the console as orders/items). Deleting the order deletes its items.
                 */
                doc: (id: any) => ({ collection: (name: any) => database.from(`${collection}/${id}/${name}`) }),
                /** Changes only the given fields; a field set to null is removed. */
                update: (id: any, fields: any) => raw("PATCH", `/db/v1/${c}/${encodeURIComponent(id)}`, json(fields), "application/json").then(one),
                /** Replaces the whole document (`upsert: true` creates it when missing). */
                set: (id: any, doc: any, opts: any = {}) => raw("PUT", `/db/v1/${c}/${encodeURIComponent(id)}${opts.upsert ? "?upsert=true" : ""}`, json(doc), "application/json").then(one),
                delete: (id: any) => raw("DELETE", `/db/v1/${c}/${encodeURIComponent(id)}`),
                /**
                 * Live changes (Server-Sent Events). You get only the documents you may read (in an "owner" collection, your
                 * own). Reconnects by itself; call `unsubscribe()` when done.
                 *
                 *   const sub = zyv.db.from("messages").subscribe((e) => console.log(e.type, e.doc));
                 */
                subscribe(onChange: any, opts: any = {}) {
                    let closed = false;
                    let ctl: AbortController | null = null;
                    let wait = 1000;
                    const sleep = (ms: any) => new Promise((r: any) => setTimeout(r, ms));
                    const handle = (block: any) => {
                        let event = "message";
                        let data = "";
                        for (const line of block.split("\n")) {
                            if (line.startsWith("event:"))
                                event = line.slice(6).trim();
                            else if (line.startsWith("data:"))
                                data += line.slice(5).trim();
                        }
                        if (event === "ready") {
                            wait = 1000;
                            opts.onReady?.();
                        }
                        else if (data && (event === "insert" || event === "update" || event === "delete")) {
                            try {
                                onChange(JSON.parse(data));
                            }
                            catch {
                                /* a bad frame is skipped */
                            }
                        }
                    };
                    const run = async () => {
                        while (!closed) {
                            ctl = new AbortController();
                            try {
                                const headers: Record<string, string> = { "x-zyvraon-key": key, accept: "text/event-stream" };
                                const token = await optionalToken();
                                if (token)
                                    headers.authorization = `Bearer ${token}`;
                                const res = await doFetch(`${base}/db/v1/_realtime/${c}`, { headers, signal: ctl.signal });
                                if (!res.ok || !res.body) {
                                    const j = (await res.json().catch(() => null));
                                    opts.onError?.({ code: j?.error?.code ?? "http_error", message: j?.error?.message ?? res.statusText, status: res.status });
                                    // Wrong collection or not allowed: retrying won't help.
                                    if (res.status === 403 || res.status === 404)
                                        closed = true;
                                }
                                else {
                                    const reader = res.body.getReader();
                                    const dec = new TextDecoder();
                                    let buf = "";
                                    for (;;) {
                                        const { value, done } = await reader.read();
                                        if (done)
                                            break;
                                        buf += dec.decode(value, { stream: true }).replace(/\r\n/g, "\n");
                                        let i;
                                        while ((i = buf.indexOf("\n\n")) >= 0) {
                                            handle(buf.slice(0, i));
                                            buf = buf.slice(i + 2);
                                        }
                                    }
                                }
                            }
                            catch (e: any) {
                                if (!closed)
                                    opts.onError?.({ code: "network_error", message: String(e?.message ?? e), status: 0 });
                            }
                            if (closed)
                                break;
                            await sleep(wait);
                            wait = Math.min(wait * 2, 30_000);
                        }
                    };
                    void run();
                    return {
                        unsubscribe() {
                            closed = true;
                            ctl?.abort();
                        },
                    };
                },
                /** Lists documents. Pass `cursor: nextCursor` from the previous page for the next one. */
                async select(q: any = {}) {
                    const p = new URLSearchParams();
                    whereParams(p, q.where);
                    if (q.order)
                        p.set("order", `${q.order[0]}.${q.order[1] ?? "asc"}`);
                    if (q.limit)
                        p.set("limit", String(q.limit));
                    if (q.cursor)
                        p.set("cursor", q.cursor);
                    if (q.fields?.length)
                        p.set("fields", q.fields.join(","));
                    if (q.count)
                        p.set("count", "true");
                    if (q.expand?.length)
                        p.set("expand", q.expand.join(","));
                    const qs = p.toString();
                    const r = await raw("GET", `/db/v1/${c}${qs ? `?${qs}` : ""}`);
                    if (r.error)
                        return { ...r, nextCursor: null };
                    return { data: r.data.data, error: null, nextCursor: r.data.next_cursor, ...(r.data.count !== undefined ? { count: r.data.count } : {}) };
                },
                /**
                 * Counts and totals worked out on the server, over the documents you may read (one request, however many
                 * documents). Values that aren't numbers are skipped.
                 *
                 *   const { data } = await zyv.db.from("orders").aggregate({ count: true, sum: "total", avg: "total", where: [["paid", "eq", true]] });
                 *   data.count; data.sum.total; data.avg.total
                 */
                aggregate(q: any) {
                    const p = new URLSearchParams();
                    if (q.count)
                        p.append("fn", "count");
                    for (const kind of ["sum", "avg", "min", "max"]) {
                        const f = q[kind];
                        for (const field of f === undefined ? [] : Array.isArray(f) ? f : [f])
                            p.append("fn", `${kind}:${field}`);
                    }
                    if (!p.has("fn"))
                        p.append("fn", "count");
                    whereParams(p, q.where);
                    return raw("GET", `/db/v1/_aggregate/${c}?${p}`).then((r: any) => (r.error ? r : { data: r.data.data, error: null }));
                },
                /**
                 * Searches the collection's search fields (turned on in the console or vybase.config.json). Best match first;
                 * typos and Hinglish spellings are found ("biryni" → Biryani) and the last word works as you type ("bir").
                 * "quoted words" are a phrase, -word excludes, OR between words. Read rules apply.
                 *
                 *   const { data } = await zyv.db.from("dishes").search("chicken biryani", { where: [["city", "eq", "Delhi"]], highlight: true });
                 *   data[0]._highlight  // "Chicken <mark>Biryani</mark> with raita" (safe HTML)
                 */
                async search(text: any, q: any = {}) {
                    const p = new URLSearchParams({ q: text });
                    whereParams(p, q.where);
                    if (q.order)
                        p.set("order", `${q.order[0]}.${q.order[1] ?? "asc"}`);
                    if (q.limit)
                        p.set("limit", String(q.limit));
                    if (q.cursor)
                        p.set("cursor", q.cursor);
                    if (q.highlight)
                        p.set("highlight", "true");
                    if (q.typo !== undefined)
                        p.set("typo", String(q.typo));
                    if (q.prefix !== undefined)
                        p.set("prefix", String(q.prefix));
                    if (q.mode === "hybrid")
                        p.set("mode", "hybrid");
                    if (q.expand?.length)
                        p.set("expand", q.expand.join(","));
                    const r = await raw("GET", `/db/v1/_search/${c}?${p}`);
                    if (r.error)
                        return { ...r, nextCursor: null };
                    return { data: r.data.data, error: null, nextCursor: r.data.next_cursor };
                },
                /**
                 * Vector search: the documents nearest in meaning. Pass your own `vector`, a `text` (Vybase embeds it when the
                 * collection makes embeddings), or `like: id` for "more like this one". Closest first, with `_distance`.
                 *
                 *   const { data } = await zyv.db.from("products").nearest({ text: "red running shoes", limit: 10 });
                 *   const { data: similar } = await zyv.db.from("products").nearest({ like: product.id, limit: 5 });
                 */
                async nearest(q: any) {
                    const body: any = { limit: q.limit ?? 10 };
                    if (q.vector)
                        body.vector = q.vector;
                    if (q.text !== undefined)
                        body.text = q.text;
                    if (q.like !== undefined)
                        body.like = q.like;
                    if (q.maxDistance !== undefined)
                        body.max_distance = q.maxDistance;
                    if (q.where?.length) {
                        const p = new URLSearchParams();
                        whereParams(p, q.where);
                        body.where = p.getAll("where");
                    }
                    const r = await raw("POST", `/db/v1/_nearest/${c}`, JSON.stringify(body), "application/json");
                    return r.error ? r : { data: r.data.data, error: null };
                },
                /**
                 * Places near a point, closest first, with `_distance_km`. The field holds { lat, lng } (or a GeoJSON point).
                 *
                 *   const { data } = await zyv.db.from("shops").near({ field: "location", lat: 28.61, lng: 77.21, radiusKm: 5 });
                 */
                async near(q: any) {
                    const body: any = { field: q.field, lat: q.lat, lng: q.lng, limit: q.limit ?? 20 };
                    if (q.radiusKm !== undefined)
                        body.radius_km = q.radiusKm;
                    if (q.where?.length) {
                        const p = new URLSearchParams();
                        whereParams(p, q.where);
                        body.where = p.getAll("where");
                    }
                    const r = await raw("POST", `/db/v1/_near/${c}`, JSON.stringify(body), "application/json");
                    return r.error ? r : { data: r.data.data, error: null };
                },
                /**
                 * Documents whose own area reaches a point: "which restaurants deliver to this address".
                 * Each document has a place field and a radius field in km.
                 *
                 *   const { data } = await zyv.db.from("restaurants").covers({ field: "location", radiusField: "delivery_km", lat, lng });
                 */
                async covers(q: any) {
                    const body: any = { field: q.field, radius_field: q.radiusField, lat: q.lat, lng: q.lng, limit: q.limit ?? 20 };
                    if (q.where?.length) {
                        const p = new URLSearchParams();
                        whereParams(p, q.where);
                        body.where = p.getAll("where");
                    }
                    const r = await raw("POST", `/db/v1/_covers/${c}`, JSON.stringify(body), "application/json");
                    return r.error ? r : { data: r.data.data, error: null };
                },
            };
        },
        /**
         * Several writes that succeed or fail together (up to 500), in one request.
         *
         *   const b = zyv.db.batch();
         *   b.update("posts", postId, { likes: zyv.db.increment(1) });
         *   b.create("likes", { post: postId });
         *   const { error } = await b.commit();
         */
        batch() {
            const ops: any[] = [];
            const b = {
                create: (col: any, data: any, opts: any = {}) => (ops.push({ op: "create", collection: col, data, ...(opts.id ? { id: opts.id } : {}) }), b),
                set: (col: any, id: any, data: any) => (ops.push({ op: "set", collection: col, id, data }), b),
                update: (col: any, id: any, fields: any) => (ops.push({ op: "update", collection: col, id, data: fields }), b),
                delete: (col: any, id: any) => (ops.push({ op: "delete", collection: col, id }), b),
                commit: () => commitOps(ops),
            };
            return b;
        },
        /**
         * Read, decide, write: all as one step. If someone else changes a document you read before you save, nothing is
         * saved and your function runs again with fresh data (up to 5 times). Do all reads before the first write, and
         * keep the function free of side effects (it may run more than once).
         *
         *   const { data: newBalance, error } = await zyv.db.transaction(async (tx) => {
         *     const acc = await tx.get("accounts", id);
         *     if (!acc || acc.balance < 100) throw new Error("Not enough money");
         *     tx.update("accounts", id, { balance: acc.balance - 100 });
         *     return acc.balance - 100;
         *   });
         */
        async transaction(fn: any, opts: any = {}) {
            const attempts = Math.max(1, Math.min(opts.maxAttempts ?? 5, 10));
            let last = null;
            for (let attempt = 1; attempt <= attempts; attempt++) {
                const read = new Map();
                const ops: any[] = [];
                const keyOf = (col: any, id: any) => `${col}\u0000${id}`;
                const tx = {
                    async get(col: any, id: any) {
                        if (ops.length)
                            throw new Error("In a transaction, do every tx.get() before the first write.");
                        const r = await raw("GET", `/db/v1/${encodeURIComponent(col)}/${encodeURIComponent(id)}`);
                        if (r.error && r.error.code !== "document_not_found")
                            throw Object.assign(new Error(r.error.message), { zyv: r.error });
                        const doc = r.error ? null : r.data.data;
                        read.set(keyOf(col, id), { collection: col, id, updated_at: doc?.updated_at ?? null });
                        return doc;
                    },
                    create: (col: any, data: any, o: any = {}) => void ops.push({ op: "create", collection: col, data, ...(o.id ? { id: o.id } : {}) }),
                    set: (col: any, id: any, data: any) => void ops.push({ op: "set", collection: col, id, data }),
                    update: (col: any, id: any, fields: any) => void ops.push({ op: "update", collection: col, id, data: fields }),
                    delete: (col: any, id: any) => void ops.push({ op: "delete", collection: col, id }),
                };
                let value;
                try {
                    value = await fn(tx);
                }
                catch (e: any) {
                    const z = e.zyv;
                    return { data: null, error: z ?? { code: "transaction_aborted", message: String(e?.message ?? e), status: 0 } };
                }
                // Every document read is checked to be unchanged: written ones carry the check, the others get a "check" op.
                const guard = (o: any) => {
                    const seen = o.id ? read.get(keyOf(o.collection, o.id)) : undefined;
                    return seen ? { ...o, if: seen.updated_at ? { updated_at: seen.updated_at } : { exists: false } } : o;
                };
                const written = new Set(ops.filter((o: any) => o.id).map((o: any) => keyOf(o.collection, o.id)));
                const final = ops.map(guard);
                for (const [k, r] of read)
                    if (!written.has(k))
                        final.push({ op: "check", collection: r.collection, id: r.id, if: r.updated_at ? { updated_at: r.updated_at } : { exists: false } });
                if (!final.length)
                    return { data: value, error: null };
                const res = await commitOps(final);
                if (!res.error)
                    return { data: value, error: null };
                last = res.error;
                if (res.error.code !== "transaction_conflict")
                    return { data: null, error: res.error };
                await new Promise((r: any) => setTimeout(r, Math.min(1000, 50 * 2 ** (attempt - 1)) * (0.5 + Math.random())));
            }
            return { data: null, error: last ?? { code: "transaction_conflict", message: "Too many conflicting changes.", status: 409 } };
        },
        /** Field operations, worked out on the server so concurrent writes never overwrite each other. */
        ...fieldValues,
        /**
         * Offline mode (createClient(url, key, { offline: true })), or null when it's off:
         *   await zyv.db.offline.sync()             send waiting writes, refresh "keep offline" collections
         *   await zyv.db.offline.pending()          how many writes are waiting
         *   zyv.db.offline.onSync(({ pending, errors }) => …)   errors: writes the server refused (dropped)
         *   await zyv.db.offline.clear()            forget this device's copy (sign-out on a shared phone)
         */
        get offline() {
            return offline ? { sync: offline.sync, pending: offline.pending, onSync: offline.onSync, clear: offline.clear } : null;
        },
    };
    offline = options.offline
        ? offlineEngine({
            options: options.offline === true ? {} : options.offline,
            online: (c: any) => database.fromOnline(c),
            raw: (m: any, p: any) => raw(m, p),
            scope: key.slice(0, 24),
        })
        : null;
    const commitOps = (ops: any) => raw("POST", "/db/v1/_batch", JSON.stringify({ ops }), "application/json").then((r: any) => (r.error ? r : { data: r.data.data, error: null }));
    /**
     * Email (Vybase Email). Server only: needs the secret key (sk_…), never ship it to a browser.
     *
     *   await zyv.email.send({ to: "asha@example.com", subject: "Welcome!", html: "<p>Hi Asha</p>" });
     *   await zyv.email.send({ to: user.email, template: "welcome", data: { name: "Asha" } });
     */
    const oneMsg = (r: any) => (r.error ? r : { data: r.data.data, error: null });
    const idem = (key: any): Record<string, string> => (key ? { "idempotency-key": String(key) } : {});
    const email = {
        /** `idempotencyKey`: a retry with the same key (24 hours) returns the first answer instead of sending twice. */
        send: (msg: any, opts: any = {}) => raw("POST", "/email/v1/send", JSON.stringify(msg), "application/json", idem(opts.idempotencyKey)),
        /** Up to 100 different emails in one call (no attachments or scheduling). One invalid email fails the whole batch. */
        batch: (msgs: any, opts: any = {}) => raw("POST", "/email/v1/batch", JSON.stringify(msgs), "application/json", idem(opts.idempotencyKey)),
        /** Status of one email (queued, scheduled, sent, delivered, bounced, complained, failed, suppressed, canceled) and its events. */
        get: (id: any) => raw("GET", `/email/v1/messages/${encodeURIComponent(id)}`).then(oneMsg),
        /** Move a scheduled email. */
        reschedule: (id: any, scheduledAt: any) => raw("PATCH", `/email/v1/messages/${encodeURIComponent(id)}`, JSON.stringify({ scheduled_at: new Date(scheduledAt).toISOString() }), "application/json").then(oneMsg),
        /** Cancel a scheduled email before it goes out. */
        cancel: (id: any) => raw("POST", `/email/v1/messages/${encodeURIComponent(id)}/cancel`).then(oneMsg),
        /**
         * Checks that a webhook call really came from Vybase (and isn't older than 5 minutes). Pass the raw body as text,
         * the request headers and the endpoint's signing secret (whsec_…, console → Email → Webhooks).
         */
        verifyWebhook: (rawBody: any, headers: any, secret: any) => verifyEmailWebhook(rawBody, headers, secret),
    };
    /**
     * Functions (Vybase Functions): your server code. The signed-in user's token is sent automatically.
     *
     *   const { data, error } = await zyv.functions.invoke("hello", { body: { name: "Asha" } });
     *   await zyv.functions.invoke("report", { body: { month: "2026-11" }, background: true }); // 202, runs with retries
     */
    const functions = {
        /** The function's address (for webhooks, forms or fetch). */
        url: (name: any) => `${base}/functions/v1/${encodeURIComponent(name)}`,
        async invoke(name: any, opts: any = {}) {
            const headers = { "x-zyvraon-key": key, ...(opts.headers ?? {}) };
            const token = await optionalToken();
            if (token && !headers.authorization && !headers.Authorization)
                headers.authorization = `Bearer ${token}`;
            if (opts.background)
                headers["x-vybase-async"] = "true";
            let body;
            const b = opts.body;
            if (b !== undefined && b !== null) {
                const isBinary = typeof b === "string" ||
                    (typeof Blob !== "undefined" && b instanceof Blob) ||
                    (typeof FormData !== "undefined" && b instanceof FormData) ||
                    (typeof URLSearchParams !== "undefined" && b instanceof URLSearchParams) ||
                    b instanceof ArrayBuffer ||
                    ArrayBuffer.isView(b);
                if (isBinary)
                    body = b;
                else {
                    body = JSON.stringify(b);
                    if (!Object.keys(headers).some((h: any) => h.toLowerCase() === "content-type"))
                        headers["content-type"] = "application/json";
                }
                if (typeof b === "string" && !Object.keys(headers).some((h: any) => h.toLowerCase() === "content-type"))
                    headers["content-type"] = "text/plain";
            }
            const method = opts.method ?? (body === undefined ? "GET" : "POST");
            const sub = opts.path ? `/${opts.path.replace(/^\/+/, "")}` : "";
            let res;
            try {
                res = await doFetch(`${base}/functions/v1/${encodeURIComponent(name)}${sub}`, { method, headers, body: method === "GET" ? undefined : (body as BodyInit | undefined) });
            }
            catch (e: any) {
                return err("network_error", String(e?.message ?? e));
            }
            const type = res.headers.get("content-type") ?? "";
            let data = null;
            if (res.status !== 204) {
                if (type.includes("application/json"))
                    data = await res.json().catch(() => null);
                else if (type.startsWith("text/"))
                    data = await res.text();
                else
                    data = await res.blob();
            }
            if (!res.ok) {
                const e = data?.error;
                const code = typeof e === "object" && e?.code ? e.code : "function_http_error";
                const message = typeof e === "object" && e?.message ? e.message : typeof e === "string" ? e : typeof data === "string" && data ? data.slice(0, 300) : `The function answered ${res.status}.`;
                return err(code, message, res.status);
            }
            return { data: data, error: null };
        },
    };
    /**
     * Realtime channels: Broadcast (send messages to everyone in a channel: typing dots, cursors, game moves) and
     * Presence (who is here now, with a small shared state). Like Supabase's channels.
     *
     *   const room = zyv.channel("room-42");
     *   room.on("broadcast", "typing", (p) => showTyping(p.name));
     *   room.on("presence", "sync", () => setOnline(room.presenceState()));
     *   await room.subscribe();
     *   await room.track({ name: "Asha" });          // I'm here
     *   await room.send("typing", { name: "Asha" });  // everyone else sees it
     *   room.unsubscribe();                          // leave (others get a presence leave)
     *
     * Channel names: anything with letters, digits, _ : . -; "private-…" needs a signed-in user; "user-<id>" is only
     * that user's. A signed-in user's presence key is their user id.
     */
    function channel(name: any) {
        const enc = encodeURIComponent(name);
        let presence: Record<string, any> = {};
        let conn: string | null = null;
        let closed = false;
        let ctl: AbortController | null = null;
        let ready: Promise<void> | null = null;
        const handlers: any[] = [];
        const fire = (kind: any, event: any, payload: any) => {
            for (const h of handlers)
                if (h.kind === kind && (h.event === event || h.event === "*"))
                    h.fn(payload);
        };
        const applyPresence = (m: any) => {
            if (m.type === "sync") {
                presence = (m.state ?? {});
                fire("presence", "sync", presence);
                return;
            }
            const list = (presence[m.key] ?? []).filter((e: any) => e.conn !== m.conn);
            if (m.type === "join")
                presence = { ...presence, [m.key]: [...list, { conn: m.conn, state: (m.state ?? {}) }] };
            else if (list.length)
                presence = { ...presence, [m.key]: list };
            else {
                const { [m.key]: _gone, ...rest } = presence;
                presence = rest;
            }
            fire("presence", m.type, { key: m.key, state: m.state });
            fire("presence", "sync", presence);
        };
        const headers = async () => {
            const h: Record<string, string> = { "x-zyvraon-key": key };
            const token = await optionalToken();
            if (token)
                h.authorization = `Bearer ${token}`;
            return h;
        };
        const api = {
            on(kind: any, event: any, fn: any) {
                handlers.push({ kind, event, fn });
                return api;
            },
            /** Connects (and reconnects by itself). Resolves once the channel is joined. */
            subscribe(opts: any = {}) {
                if (ready)
                    return ready;
                ready = new Promise((resolve: any) => {
                    let wait = 1000;
                    const run = async () => {
                        while (!closed) {
                            ctl = new AbortController();
                            try {
                                const res = await doFetch(`${base}/rt/v1/channels/${enc}`, { headers: { ...(await headers()), accept: "text/event-stream" }, signal: ctl.signal });
                                if (!res.ok || !res.body) {
                                    const j = (await res.json().catch(() => null));
                                    opts.onError?.({ code: j?.error?.code ?? "http_error", message: j?.error?.message ?? res.statusText, status: res.status });
                                    if (res.status === 401 || res.status === 403 || res.status === 400)
                                        closed = true;
                                }
                                else {
                                    const reader = res.body.getReader();
                                    const dec = new TextDecoder();
                                    let buf = "";
                                    for (;;) {
                                        const { value, done } = await reader.read();
                                        if (done)
                                            break;
                                        buf += dec.decode(value, { stream: true }).replace(/\r\n/g, "\n");
                                        let i;
                                        while ((i = buf.indexOf("\n\n")) >= 0) {
                                            const block = buf.slice(0, i);
                                            buf = buf.slice(i + 2);
                                            let event = "message";
                                            let data = "";
                                            for (const line of block.split("\n")) {
                                                if (line.startsWith("event:"))
                                                    event = line.slice(6).trim();
                                                else if (line.startsWith("data:"))
                                                    data += line.slice(5).trim();
                                            }
                                            if (!data)
                                                continue;
                                            try {
                                                const m = JSON.parse(data);
                                                if (event === "ready") {
                                                    conn = m.conn;
                                                    wait = 1000;
                                                    resolve();
                                                }
                                                else if (event === "broadcast")
                                                    fire("broadcast", m.event, m.payload);
                                                else if (event === "presence")
                                                    applyPresence(m);
                                            }
                                            catch {
                                                /* a bad frame is skipped */
                                            }
                                        }
                                    }
                                }
                            }
                            catch (e: any) {
                                if (!closed)
                                    opts.onError?.({ code: "network_error", message: String(e?.message ?? e), status: 0 });
                            }
                            if (closed)
                                break;
                            await new Promise((r: any) => setTimeout(r, wait));
                            wait = Math.min(wait * 2, 30_000);
                        }
                        resolve();
                    };
                    void run();
                });
                return ready;
            },
            /** Sends a message to everyone in the channel (yourself included). */
            async send(event: any, payload: any) {
                const r = await raw("POST", `/rt/v1/channels/${enc}/broadcast`, JSON.stringify({ event, payload: payload ?? null }), "application/json");
                return r.error ? r : { data: null, error: null };
            },
            /** Shares your state with the channel (call again to change it; at most 5 changes in 30 seconds). */
            async track(state: any = {}) {
                await api.subscribe();
                if (!conn)
                    return err("not_connected", "The channel isn't connected.");
                return raw("PUT", `/rt/v1/channels/${enc}/presence`, JSON.stringify({ conn, state }), "application/json");
            },
            async untrack() {
                if (!conn)
                    return { data: null, error: null };
                return raw("DELETE", `/rt/v1/channels/${enc}/presence?conn=${encodeURIComponent(conn)}`);
            },
            /** Who is here: presence key → their connections' states (one person can have several tabs). */
            presenceState: () => presence,
            /** Leaves the channel; others see you leave. */
            unsubscribe() {
                closed = true;
                ctl?.abort();
            },
        };
        return api;
    }
    /**
     * SQL (the project's own Postgres database, turned on in the console under Database → SQL database). Tables of the public
     * schema are served with the rules set per table in the console (no rules = only your server with the secret key).
     *
     *   const { data } = await zyv.sql.from("todos").select({ where: [["done", "eq", false]], order: ["id", "desc"], limit: 20 });
     *   await zyv.sql.from("todos").insert({ title: "Buy milk" });             // owner_id = the signed-in user, if the table has it
     *   await zyv.sql.from("todos").update([["id", "eq", 7]], { done: true });
     *   await zyv.sql.from("todos").delete([["id", "eq", 7]]);
     *   const { data: rows } = await server.sql.query("SELECT count(*) FROM todos WHERE done = $1", [true]); // secret key
     */
    const sqlParams = (q: any) => {
        const p = new URLSearchParams();
        whereParams(p, q.where);
        if (q.order)
            p.set("order", (Array.isArray(q.order[0]) ? q.order : [q.order]).map(([f, d]: any) => `${f}.${d ?? "asc"}`).join(","));
        if (q.limit !== undefined)
            p.set("limit", String(q.limit));
        if (q.offset !== undefined)
            p.set("offset", String(q.offset));
        if (q.fields?.length)
            p.set("fields", q.fields.join(","));
        if (q.count)
            p.set("count", "true");
        return p;
    };
    const sql = {
        from(table: any) {
            const t = encodeURIComponent(table);
            const qs = (p: any) => (p.toString() ? `?${p}` : "");
            return {
                /** Rows (at most 1,000 at once; default 100), in primary key order unless `order` says otherwise. */
                async select(q: any = {}) {
                    const r = await raw("GET", `/sql/v1/${t}${qs(sqlParams(q))}`);
                    return r.error ? { data: null, error: r.error } : { data: r.data.data, error: null, ...(r.data.count !== undefined ? { count: r.data.count } : {}) };
                },
                /** Adds one row or many (up to 500). `onConflict` (columns with a unique key) turns it into an upsert. */
                async insert(rows: any, opts: any = {}) {
                    const oc = opts.onConflict ? `?on_conflict=${encodeURIComponent([opts.onConflict].flat().join(","))}` : "";
                    const r = await raw("POST", `/sql/v1/${t}${oc}`, JSON.stringify(rows), "application/json");
                    return r.error ? r : { data: r.data.data, error: null };
                },
                /** Changes the given columns of the rows matching `where` (a filter is required). */
                async update(where: any, changes: any) {
                    const p = new URLSearchParams();
                    whereParams(p, where);
                    const r = await raw("PATCH", `/sql/v1/${t}${qs(p)}`, JSON.stringify(changes), "application/json");
                    return r.error ? r : { data: r.data.data, error: null };
                },
                /** Deletes the rows matching `where` (a filter is required) and returns them. */
                async delete(where: any) {
                    const p = new URLSearchParams();
                    whereParams(p, where);
                    const r = await raw("DELETE", `/sql/v1/${t}${qs(p)}`);
                    return r.error ? r : { data: r.data.data, error: null };
                },
            };
        },
        /** Any SQL with $1, $2 … parameters. Secret key only (your server, functions): it bypasses table rules. */
        async query(text: any, params: any = []) {
            const r = await raw("POST", "/sql/v1/_query", JSON.stringify({ sql: text, params }), "application/json");
            return r.error ? r : { data: r.data.data, error: null, fields: r.data.fields, rowCount: r.data.row_count };
        },
        /** Applies migrations not applied yet, in order (secret key; `npx vybase db migrate` uses this). */
        migrate: (migrations: any, opts: any = {}) => raw("POST", "/sql/v1/_migrate", JSON.stringify({ migrations, dry_run: opts.dryRun ?? false }), "application/json"),
    };
    const analytics = createAnalytics({
        base,
        key,
        storage,
        doFetch,
        token: async () => (await auth.getSession()).data?.access_token ?? null,
        options: options.analytics === false ? { enabled: false } : options.analytics === true ? { enabled: true } : (options.analytics ?? {}),
    });
    /** Vybase Push: notifications to your app's users (see push.ts). */
    const push = createPush({
        raw: (method: any, path: any, body: any, contentType: any) => raw(method, path, body, contentType),
        storage,
        onAuthChange: (fn: any) => void auth.onAuthStateChange(() => fn()),
        userId: async () => (await auth.getSession()).data?.user?.id ?? null,
        channel: (name: any) => channel(name),
    });
    /** Remote config, feature flags and A/B tests (see config.ts). */
    const config = createConfig({
        key,
        storage,
        raw: (method: any, path: any, body: any, contentType: any) => raw(method, path, body, contentType),
        userId: async () => (await auth.getSession()).data?.user?.id ?? null,
    });
    /** Vybase Calls: voice and video calls between your app's users, with a ready call screen (see calls.ts). */
    const callsCore = createCalls({
        raw: (method: any, path: any, body: any, contentType: any) => raw(method, path, body, contentType),
        channel: (name: any) => channel(name),
        userId: async () => (await auth.getSession()).data?.user?.id ?? null,
        onAuthChange: (fn: any) => void auth.onAuthStateChange(() => fn()),
    });
    const calls = { ...callsCore, mountUI: (opts: any) => mountCallUI(callsCore, opts) };
    /** AI for your app with your own AI key, kept on Vybase (see ai.ts). */
    const ai = createAi({
        raw: (method: any, path: any, body: any, contentType: any) => raw(method, path, body, contentType),
        stream: async (path: any, body: any) => doFetch(`${base}${path}`, { method: "POST", headers: await appHeaders({ "content-type": "application/json" }), body }),
    });
    /** Queues and durable workflows (secret key only; see queues.ts and workflow.ts). */
    const rawCall = (method: any, path: any, body: any, contentType: any) => raw(method, path, body, contentType);
    const queues = createQueues(rawCall);
    const workflows = createWorkflows(rawCall);
    /**
     * GraphQL over your collections and SQL tables (same keys, sign-in and rules as the rest):
     *   const { data, errors } = await zyv.graphql(`{ notes(limit: 5) { data { id title } } }`);
     *   await zyv.graphql(`mutation($d: JSON!) { insert_notes(data: $d) { id } }`, { d: { title: "Hi" } });
     * `errors` lists problems with the query or a field (each with extensions.code); `error` is a failed request.
     */
    async function graphql(query: any, variables: any, operationName: any) {
        const r = await raw("POST", "/graphql/v1", JSON.stringify({ query, variables, operationName }), "application/json");
        return { data: (r.data?.data ?? null), errors: r.data?.errors ?? null, error: r.error };
    }
    return { auth, storage: files, db: database, sql, email, functions, channel, analytics, push, config, calls, ai, queues, workflows, graphql };
}
/** Checks a Vybase email webhook's signature (vybase-signature: v1,<base64 HMAC-SHA256 of "id.timestamp.body">). */
export async function verifyEmailWebhook(rawBody: string, headers: Record<string, string | undefined> | Headers, secret: string, toleranceSeconds = 300) {
    const get = (k: any) => (typeof (headers as Headers).get === "function" ? (headers as Headers).get(k) : (headers as Record<string, string | undefined>)[k]) ?? "";
    const id = get("vybase-id");
    const ts = Number(get("vybase-timestamp"));
    const sig = get("vybase-signature");
    if (!id || !ts || !sig || Math.abs(Date.now() / 1000 - ts) > toleranceSeconds)
        return false;
    const subtle = globalThis.crypto?.subtle;
    if (!subtle)
        throw new Error("verifyWebhook needs Web Crypto (Node 18+ or a browser).");
    const enc = new TextEncoder();
    const key = await subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = new Uint8Array(await subtle.sign("HMAC", key, enc.encode(`${id}.${ts}.${rawBody}`)));
    let bin = "";
    for (const b of mac)
        bin += String.fromCharCode(b);
    const want = `v1,${btoa(bin)}`;
    if (want.length !== sig.length)
        return false;
    let diff = 0;
    for (let i = 0; i < want.length; i++)
        diff |= want.charCodeAt(i) ^ sig.charCodeAt(i);
    return diff === 0;
}
/**
 * Field operations for insert/update/set and batches (also on `zyv.db`):
 *   update(id, { likes: increment(1), tags: arrayUnion("new"), seen_at: serverTimestamp(), draft: deleteField() })
 * In update(), "stats.views" changes one nested field and keeps the others.
 */
export const increment = (n: number) => ({ $increment: n });
export const arrayUnion = (...values: unknown[]) => ({ $arrayUnion: values });
export const arrayRemove = (...values: unknown[]) => ({ $arrayRemove: values });
export const serverTimestamp = () => ({ $serverTimestamp: true });
export const deleteField = () => ({ $delete: true });
/** Keeps the larger (max) or smaller (min) of the stored number and this one: high scores, lowest prices. */
export const max = (n: number) => ({ $max: n });
export const min = (n: number) => ({ $min: n });
const fieldValues = { increment, arrayUnion, arrayRemove, serverTimestamp, deleteField, max, min };
/** Files over this size upload in resumable chunks by themselves. */
const RESUMABLE_OVER = 6 * 1024 * 1024;
/** Offline data kept in memory (Node, tests, or when IndexedDB isn't there). */
export function memoryOfflineStore(): OfflineStore {
    const m = new Map();
    return {
        get: async (k: any) => (m.has(k) ? JSON.parse(m.get(k)) : undefined),
        set: async (k: any, v: any) => void m.set(k, JSON.stringify(v)),
        delete: async (k: any) => void m.delete(k),
        entries: async (p: any) => [...m].filter(([k]) => k.startsWith(p)).map(([k, v]) => [k, JSON.parse(v)]),
    };
}
/** Offline data in the browser's IndexedDB (kept across reloads), or null where there's no IndexedDB. */
export function indexedDbStore(name = "vybase-offline"): OfflineStore | null {
    const idb = globalThis.indexedDB;
    if (!idb)
        return null;
    let dbp = null;
    const open = () => (dbp ??= new Promise((resolve: any, reject: any) => {
        const req = idb.open(name, 1);
        req.onupgradeneeded = () => req.result.createObjectStore("kv");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    }));
    const run = async (mode: any, fn: any) => {
        const db = await open();
        return new Promise((resolve: any, reject: any) => {
            const r = fn(db.transaction("kv", mode).objectStore("kv"));
            r.onsuccess = () => resolve(r.result);
            r.onerror = () => reject(r.error);
        });
    };
    return {
        get: (k: any) => run("readonly", (s: any) => s.get(k)),
        set: async (k: any, v: any) => void (await run("readwrite", (s: any) => s.put(v, k))),
        delete: async (k: any) => void (await run("readwrite", (s: any) => s.delete(k))),
        async entries(p: any) {
            const range = IDBKeyRange.bound(p, `${p}￿`);
            const [keys, values] = await Promise.all([run("readonly", (s: any) => s.getAllKeys(range)), run("readonly", (s: any) => s.getAll(range))]);
            return (keys as IDBValidKey[]).map((k: any, i: any) => [String(k), (values as unknown[])[i]]);
        },
    };
}
const getPath = (o: any, path: any) => {
    let v = o;
    for (const p of path.split("."))
        v = v && typeof v === "object" ? v[p] : undefined;
    return v;
};
const typedValue = (v: any) => (v === "true" ? true : v === "false" ? false : v === "null" ? null : /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(v) ? Number(v) : v);
const textOf = (v: any) => (v === null || v === undefined ? undefined : typeof v === "object" ? JSON.stringify(v) : String(v));
/** Runs a select on cached documents the way the server would (filters, order, limit, paging). */
function localQuery(docs: any, q: any) {
    let out = docs.filter((d: any) => (q.where ?? []).every(([f, op, val]: any) => {
        const v = getPath(d, f);
        const want = Array.isArray(val) ? val : typedValue(val === null ? "null" : String(val));
        switch (op) {
            case "eq":
                return want === null ? v === null || v === undefined : textOf(v) === String(want);
            case "neq":
                return want === null ? v !== null && v !== undefined : textOf(v) !== String(want);
            case "gt":
            case "gte":
            case "lt":
            case "lte": {
                if (v === undefined || v === null)
                    return false;
                const a = typeof want === "number" ? (typeof v === "number" ? v : NaN) : String(v);
                const b = typeof want === "number" ? want : String(want);
                if (typeof a === "number" && Number.isNaN(a))
                    return false;
                return op === "gt" ? a > b : op === "gte" ? a >= b : op === "lt" ? a < b : a <= b;
            }
            case "in":
                return (Array.isArray(val) ? val : String(val).split(",")).map((x: any) => String(typedValue(String(x)))).includes(textOf(v) ?? "\u0000");
            case "contains":
                return Array.isArray(v) && v.some((x: any) => textOf(x) === textOf(want));
            case "like":
                return (textOf(v) ?? "").toLowerCase().includes(String(val).toLowerCase());
        }
        return true;
    }));
    const [field, dir] = [q.order?.[0] ?? "created_at", q.order?.[1] ?? (q.order ? "asc" : "desc")];
    const cmp = (a: any, b: any) => (a === b ? 0 : a === undefined || a === null ? -1 : b === undefined || b === null ? 1 : typeof a === "number" && typeof b === "number" ? a - b : String(a) < String(b) ? -1 : 1);
    out.sort((x: any, y: any) => (dir === "desc" ? -1 : 1) * (cmp(getPath(x, field), getPath(y, field)) || (x.id < y.id ? -1 : 1)));
    const count = out.length;
    const offset = q.cursor?.startsWith("local:") ? Number(q.cursor.slice(6)) || 0 : 0;
    const limit = q.limit ?? 50;
    out = out.slice(offset, offset + limit);
    const fields = q.fields?.length ? new Set([...q.fields, "id"]) : null;
    const data = fields ? out.map((d: any) => Object.fromEntries(Object.entries(d).filter(([k]) => fields.has(k)))) : out;
    return { data, nextCursor: offset + limit < count ? `local:${offset + limit}` : null, count };
}
/** Field operations applied on the device, so a write made offline shows at once (the server redoes them exactly). */
function applyLocal(base: any, fields: any, now: any, merge: any) {
    const out = merge && base ? structuredClone(base) : {};
    for (const [path, raw] of Object.entries(fields)) {
        const parts = path.split(".");
        let obj = out;
        for (const p of parts.slice(0, -1))
            obj = (obj[p] && typeof obj[p] === "object" ? obj[p] : (obj[p] = {}));
        const k = parts[parts.length - 1];
        const cur = obj[k];
        const v = raw;
        if (v && typeof v === "object" && !Array.isArray(v)) {
            if ("$increment" in v)
                obj[k] = (typeof cur === "number" ? cur : 0) + Number(v.$increment);
            else if ("$arrayUnion" in v)
                obj[k] = [...(Array.isArray(cur) ? cur : []), ...(v.$arrayUnion as any[]).filter((x: any) => !(Array.isArray(cur) ? cur : []).some((c: any) => JSON.stringify(c) === JSON.stringify(x)))];
            else if ("$arrayRemove" in v)
                obj[k] = (Array.isArray(cur) ? cur : []).filter((c: any) => !(v.$arrayRemove as any[]).some((x: any) => JSON.stringify(c) === JSON.stringify(x)));
            else if ("$max" in v)
                obj[k] = typeof cur === "number" ? Math.max(cur, Number(v.$max)) : v.$max;
            else if ("$min" in v)
                obj[k] = typeof cur === "number" ? Math.min(cur, Number(v.$min)) : v.$min;
            else if ("$serverTimestamp" in v)
                obj[k] = now;
            else if ("$delete" in v)
                delete obj[k];
            else
                obj[k] = v;
        }
        else if (raw === null && merge)
            delete obj[k];
        else
            obj[k] = raw;
    }
    return out;
}
const newLocalId = () => {
    const b = globalThis.crypto.getRandomValues(new Uint8Array(12));
    return `doc_${base64url(b)}`;
};
/**
 * The offline engine: reads are cached as they happen and served from the cache when the network is down
 * (fromCache: true); writes made offline show at once (pending: true), wait in a queue and are sent in order when the
 * app is back online (last write wins, field by field for updates, like Firestore); "keep offline" collections are
 * copied to the device in full and kept current from the server's change journal.
 */
function offlineEngine(o: any) {
    const store = o.options.store ?? indexedDbStore() ?? memoryOfflineStore();
    const maxBytes = o.options.maxBytes ?? 50 * 1024 * 1024;
    const P = `${o.scope}:`;
    const docKey = (c: any, id: any) => `${P}doc:${c}\u0000${id}`;
    const listeners = new Set();
    let keep = new Set();
    let flushing = null;
    let bytes: number | null = null;
    let seq = 0;
    const isNet = (e: any) => e?.code === "network_error";
    const now = () => new Date().toISOString();
    async function cacheDoc(c: any, doc: any, pending: any = false) {
        const size = JSON.stringify(doc).length;
        const prev = (await store.get(docKey(c, doc.id)));
        await store.set(docKey(c, doc.id), { doc, at: Date.now(), size, ...(pending ? { pending: true } : {}) });
        if (bytes !== null)
            bytes += size - (prev?.size ?? 0);
        // The first write counts what's stored; after that the running total decides.
        if (bytes === null || bytes > maxBytes)
            await evict();
    }
    async function dropDoc(c: any, id: any) {
        const prev = (await store.get(docKey(c, id)));
        await store.delete(docKey(c, id));
        if (bytes !== null && prev)
            bytes -= prev.size;
    }
    async function cachedDocs(c: any) {
        return (await store.entries(`${P}doc:${c}\u0000`)).map(([, v]: any) => v);
    }
    /** Least recently used documents go first, never unsent writes or "keep offline" collections. */
    let evicting = null;
    function evict() {
        return (evicting ??= evictNow().finally(() => (evicting = null)));
    }
    async function evictNow() {
        const all = (await store.entries(`${P}doc:`));
        bytes = all.reduce((n: any, [, v]: any) => n + v.size, 0);
        if ((bytes ?? 0) <= maxBytes)
            return;
        const free = all.filter(([k, v]: any) => !v.pending && !keep.has(k.slice(`${P}doc:`.length).split("\u0000")[0])).sort((a: any, b: any) => a[1].at - b[1].at);
        for (const [k, v] of free) {
            if ((bytes ?? 0) <= maxBytes * 0.9)
                break;
            await store.delete(k);
            bytes = (bytes ?? 0) - v.size;
        }
    }
    async function queue(op: any) {
        if (!seq)
            seq = Math.max(0, ...(await store.entries(`${P}q:`)).map(([, v]: any) => v.seq));
        const q = { ...op, seq: ++seq, at: now() };
        await store.set(`${P}q:${String(q.seq).padStart(12, "0")}`, q);
        notify([]);
    }
    const pendingOps = async () => (await store.entries(`${P}q:`)).map(([, v]: any) => v).sort((a: any, b: any) => a.seq - b.seq);
    const notify = (errors: any) => void pendingOps().then((q: any) => listeners.forEach((l: any) => l({ pending: q.length, errors })));
    /** Sends queued writes in order. Stops at the first network failure; a refused write is dropped and reported. */
    function flush() {
        return (flushing ??= (async () => {
            const errors = [];
            try {
                for (const q of await pendingOps()) {
                    const col = o.online(q.collection);
                    const r = q.op === "create" ? await col.insert(q.data, { id: q.id }) : q.op === "update" ? await col.update(q.id, q.data) : q.op === "set" ? await col.set(q.id, q.data, { upsert: true }) : await col.delete(q.id);
                    if (isNet(r.error))
                        return;
                    const done = !r.error || (q.op === "create" && r.error.code === "document_exists") || (q.op === "delete" && r.error.code === "document_not_found");
                    await store.delete(`${P}q:${String(q.seq).padStart(12, "0")}`);
                    const stillPending = (await pendingOps()).some((x: any) => x.collection === q.collection && x.id === q.id);
                    if (r.data && !stillPending)
                        await cacheDoc(q.collection, r.data);
                    if (!done) {
                        errors.push({ op: q.op, collection: q.collection, id: q.id, error: r.error });
                        // Put the device back in line with the server.
                        const fresh = await col.get(q.id);
                        if (fresh.data)
                            await cacheDoc(q.collection, fresh.data);
                        else if (!isNet(fresh.error))
                            await dropDoc(q.collection, q.id);
                    }
                    else if (q.op === "delete")
                        await dropDoc(q.collection, q.id);
                }
            }
            finally {
                flushing = null;
                notify(errors);
            }
        })());
    }
    /** Pending local writes laid over server results (a create made offline shows in lists before it's sent). */
    async function overlay(c: any, docs: any, q: any) {
        const ops = (await pendingOps()).filter((x: any) => x.collection === c);
        if (!ops.length)
            return docs;
        const touched = new Set(ops.map((x: any) => x.id));
        const out = docs.filter((d: any) => !touched.has(d.id));
        for (const id of touched) {
            const cached = (await store.get(docKey(c, id)));
            if (cached && !ops.some((x: any) => x.id === id && x.op === "delete"))
                out.push(cached.doc);
        }
        return q ? localQuery(out, { ...q, cursor: null, limit: Math.max(q.limit ?? 50, out.length) }).data : out;
    }
    // ---- keep-offline collections ----
    async function syncCollection(c: any) {
        const st = (await store.get(`${P}sync:${c}`));
        let next = st?.next;
        for (let guard = 0; guard < 1000; guard++) {
            const r = await o.raw("GET", `/db/v1/_changes/${encodeURIComponent(c)}${next ? `?since=${next}` : ""}`);
            if (r.error)
                return r.error;
            if (r.data.reset) {
                // Copy everything again, then follow the journal from where the copy started.
                const start = r.data.next;
                for (const d of await cachedDocs(c))
                    if (!d.pending)
                        await dropDoc(c, d.doc.id);
                let cursor = null;
                do {
                    const page: any = await o.online(c).select({ limit: 100, cursor, order: ["id", "asc"] });
                    if (page.error)
                        return page.error;
                    for (const d of page.data)
                        await cacheDoc(c, d);
                    cursor = page.nextCursor;
                } while (cursor);
                next = start;
                await store.set(`${P}sync:${c}`, { next });
                continue;
            }
            for (const ch of r.data.changes) {
                if ((await pendingOps()).some((x: any) => x.collection === c && x.id === (ch.type === "upsert" ? ch.doc.id : ch.id)))
                    continue;
                if (ch.type === "upsert")
                    await cacheDoc(c, ch.doc);
                else
                    await dropDoc(c, ch.id);
            }
            next = r.data.next;
            await store.set(`${P}sync:${c}`, { next });
            if (!r.data.more)
                return null;
        }
        return null;
    }
    /** Sends waiting writes, then brings "keep offline" collections up to date. */
    async function sync() {
        await flush();
        let error = null;
        if (o.options.syncCollections !== false) {
            const list = await o.raw("GET", "/db/v1/_offline");
            if (list.error)
                error = list.error;
            else {
                keep = new Set(list.data.collections);
                await store.set(`${P}keep`, list.data.collections);
                for (const c of keep)
                    error = (await syncCollection(c)) ?? error;
            }
        }
        return { pending: (await pendingOps()).length, error };
    }
    void store.get(`${P}keep`).then((k: any) => (keep = new Set(k ?? [])));
    const g = globalThis;
    g.addEventListener?.("online", () => void sync());
    if (o.options.syncEveryMs !== 0) {
        const t = setInterval(() => void sync().catch(() => undefined), o.options.syncEveryMs ?? 60_000);
        (t as unknown as { unref?: () => void }).unref?.();
    }
    /** The offline-aware version of zyv.db.from(collection). */
    function wrap(c: any, onlineT: any) {
        const online = onlineT;
        const kick = () => void flush();
        return {
            ...online,
            async insert(doc: any, opts: any = {}) {
                const id = opts.id ?? newLocalId();
                const r = await online.insert(doc, { id });
                if (!isNet(r.error)) {
                    if (r.data)
                        await cacheDoc(c, r.data);
                    if (!r.error)
                        kick();
                    return r;
                }
                const t = now();
                const local = { ...applyLocal(null, doc, t, false), id, owner_id: null, created_at: t, updated_at: t };
                await cacheDoc(c, local, true);
                await queue({ op: "create", collection: c, id, data: doc });
                return { data: local, error: null, pending: true };
            },
            async update(id: any, fields: any) {
                const r = await online.update(id, fields);
                if (!isNet(r.error)) {
                    if (r.data)
                        await cacheDoc(c, r.data);
                    if (!r.error)
                        kick();
                    return r;
                }
                const base = (await store.get(docKey(c, id)))?.doc ?? { id, owner_id: null, created_at: now() };
                const local = { ...applyLocal(base, fields, now(), true), id, updated_at: now() };
                await cacheDoc(c, local, true);
                await queue({ op: "update", collection: c, id, data: fields });
                return { data: local, error: null, pending: true };
            },
            async set(id: any, doc: any, opts: any = {}) {
                const r = await online.set(id, doc, opts);
                if (!isNet(r.error)) {
                    if (r.data)
                        await cacheDoc(c, r.data);
                    if (!r.error)
                        kick();
                    return r;
                }
                const prev = (await store.get(docKey(c, id)))?.doc;
                const local = { ...applyLocal(null, doc, now(), false), id, owner_id: prev?.owner_id ?? null, created_at: prev?.created_at ?? now(), updated_at: now() };
                await cacheDoc(c, local, true);
                await queue({ op: "set", collection: c, id, data: doc });
                return { data: local, error: null, pending: true };
            },
            async delete(id: any) {
                const r = await online.delete(id);
                if (!isNet(r.error)) {
                    if (!r.error) {
                        await dropDoc(c, id);
                        kick();
                    }
                    return r;
                }
                await dropDoc(c, id);
                await queue({ op: "delete", collection: c, id });
                return { data: null, error: null, pending: true };
            },
            async get(id: any, opts: any = {}) {
                const r = await online.get(id, opts);
                if (!isNet(r.error)) {
                    if (r.data && !(await pendingOps()).some((x: any) => x.collection === c && x.id === id))
                        await cacheDoc(c, r.data);
                    else if (r.error?.code === "document_not_found")
                        await dropDoc(c, id);
                    if (!r.error)
                        kick();
                    const cached = (await store.get(docKey(c, id)));
                    return cached?.pending ? { data: cached.doc, error: null, pending: true } : r;
                }
                const cached = (await store.get(docKey(c, id)));
                if (!cached)
                    return { data: null, error: { code: "offline_not_cached", message: "You're offline and this document isn't on the device yet.", status: 0 } };
                await store.set(docKey(c, id), { ...cached, at: Date.now() });
                return { data: cached.doc, error: null, fromCache: true, ...(cached.pending ? { pending: true } : {}) };
            },
            async select(q: any = {}) {
                const r = await online.select(q);
                if (!isNet(r.error)) {
                    if (r.data) {
                        for (const d of r.data)
                            if (!q.fields?.length)
                                await cacheDoc(c, d);
                        kick();
                        return { ...r, data: await overlay(c, r.data, q) };
                    }
                    return r;
                }
                const local = localQuery((await cachedDocs(c)).map((x: any) => x.doc), q);
                return { data: local.data, error: null, nextCursor: local.nextCursor, ...(q.count ? { count: local.count } : {}), fromCache: true };
            },
        };
    }
    return {
        wrap,
        sync,
        flush,
        /** Writes made offline that haven't reached the server yet. */
        pending: async () => (await pendingOps()).length,
        onSync(fn: any) {
            listeners.add(fn);
            return () => void listeners.delete(fn);
        },
        /** Forget everything on this device (on sign-out of a shared device). Unsent writes are lost. */
        async clear() {
            for (const [k] of await store.entries(P))
                await store.delete(k);
            bytes = 0;
        },
    };
}
