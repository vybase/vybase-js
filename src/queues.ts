/**
 * Queues and workflows (MASTER_PLAN item 28). These need the project's secret key, so use them on your server or
 * inside Vybase Functions (process.env.VYBASE_SECRET_KEY), never in a browser or app.
 *
 *   const zyv = createClient(url, process.env.VYBASE_SECRET_KEY);
 *   await zyv.queues.send("emails", { to: "asha@example.com", template: "welcome" }, { delaySeconds: 60 });
 *
 *   // Pull yourself (or link the queue to a function in the console and Vybase delivers each message to it):
 *   const { data } = await zyv.queues.pull("emails", { max: 10 });
 *   for (const m of data) { await send(m.body); await zyv.queues.ack("emails", m.lease); }
 *
 *   const { data: run } = await zyv.workflows.start("onboarding", { userId });
 */
import type { Result } from "./index.js";

export interface QueueMessage<T = unknown> {
  id: string;
  body: T;
  /** 1 on the first try. */
  attempts: number;
  /** Give it to ack / nack. */
  lease: string;
  created_at: string;
}
export interface SendOptions {
  /** Deliver after this many seconds (up to 7 days). */
  delaySeconds?: number;
  /** The same key while a message is waiting sends nothing new (its id comes back). */
  dedupeKey?: string;
}
export interface WorkflowRun<O = unknown> {
  id: string;
  workflow: string;
  status: "queued" | "running" | "sleeping" | "done" | "failed" | "cancelled";
  input: unknown;
  output: O | null;
  error: string | null;
  steps: {
    name: string;
    kind: "run" | "sleep";
    at: string;
    result?: unknown;
    until?: string;
  }[];
  attempts: number;
  next_at: string | null;
  created_at: string;
  finished_at: string | null;
}
type Raw = <T>(method: string, path: string, body?: string, contentType?: string) => Promise<Result<T>>;

const J = "application/json";

export function createQueues(raw: Raw) {
  const q = (name: string) => `/v1/queues/${encodeURIComponent(name)}`;
  return {
    /** Adds a message (any JSON up to 256 KB). */
    async send(queue: string, body: unknown, o: SendOptions = {}) {
      const r = await raw<{ ids: string[] }>(
        "POST",
        `${q(queue)}/messages`,
        JSON.stringify({ body, ...(o.delaySeconds ? { delay_s: o.delaySeconds } : {}), ...(o.dedupeKey ? { dedupe_key: o.dedupeKey } : {}) }),
        J,
      );
      return r.error ? r : { data: { id: r.data.ids[0] }, error: null };
    },
    /** Up to 100 messages at once. */
    async sendMany(queue: string, messages: ({ body: unknown } & SendOptions)[]) {
      const list = messages.map((m: any) => ({ body: m.body, ...(m.delaySeconds ? { delay_s: m.delaySeconds } : {}), ...(m.dedupeKey ? { dedupe_key: m.dedupeKey } : {}) }));
      return raw<{ ids: string[] }>("POST", `${q(queue)}/messages`, JSON.stringify({ messages: list }), J);
    },
    /** Takes up to `max` messages; each is hidden for `visibilitySeconds` (default: the queue's 30 s) until you ack it. */
    async pull<T = unknown>(queue: string, o: { max?: number; visibilitySeconds?: number } = {}) {
      const r = await raw<{ messages: QueueMessage<T>[] }>(
        "POST",
        `${q(queue)}/pull`,
        JSON.stringify({ max: o.max ?? 10, ...(o.visibilitySeconds ? { visibility_s: o.visibilitySeconds } : {}) }),
        J,
      );
      return r.error ? r : { data: r.data.messages, error: null };
    },
    /** Done with these messages. */
    async ack(queue: string, ...leases: string[]) {
      return raw<{ acknowledged: number }>("POST", `${q(queue)}/ack`, JSON.stringify({ leases }), J);
    },
    /** Put a message back (tried again later; dead after the queue's max tries). */
    async nack(queue: string, lease: string, o: { delaySeconds?: number; error?: string } = {}) {
      return raw<{ ok: true }>(
        "POST",
        `${q(queue)}/nack`,
        JSON.stringify({ lease, ...(o.delaySeconds !== undefined ? { delay_s: o.delaySeconds } : {}), ...(o.error ? { error: o.error } : {}) }),
        J,
      );
    },
  };
}

export function createWorkflows(raw: Raw) {
  return {
    /** Starts a run of a workflow function. With dedupeKey, the same key gives back the first run instead of a new one. */
    async start(workflow: string, input: unknown, o: { dedupeKey?: string } = {}) {
      const r = await raw<{ id: string }>(
        "POST",
        `/v1/workflows/${encodeURIComponent(workflow)}/runs`,
        JSON.stringify({ input: input ?? null, ...(o.dedupeKey ? { dedupe_key: o.dedupeKey } : {}) }),
        J,
      );
      return r.error ? r : { data: { id: r.data.id }, error: null };
    },
    async get<O = unknown>(runId: string) {
      const r = await raw<{ run: WorkflowRun<O> }>("GET", `/v1/workflows/runs/${encodeURIComponent(runId)}`);
      return r.error ? r : { data: r.data.run, error: null };
    },
    async cancel(runId: string) {
      const r = await raw<{ run: WorkflowRun }>("POST", `/v1/workflows/runs/${encodeURIComponent(runId)}/cancel`, "{}", J);
      return r.error ? r : { data: r.data.run, error: null };
    },
  };
}
