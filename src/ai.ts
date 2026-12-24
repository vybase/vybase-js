/**
 * AI for your app (MASTER_PLAN item 23): ask an AI model from the app with your own AI key, which stays on Vybase
 * (never inside the app). Add the key and choose models in the console (AI page); each user gets a daily limit.
 *
 *   const { data } = await zyv.ai.chat({ messages: [{ role: "user", content: "Write a haiku about chai" }] });
 *   console.log(data.content);
 *
 *   // Text as it is written:
 *   for await (const piece of zyv.ai.stream({ messages })) output.textContent += piece;
 */
import type { Result } from "./index.js";

export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}
export interface AiChatOptions {
  messages: AiMessage[];
  /** "provider/model", e.g. "openai/gpt-4o-mini", one the console allows. Default: the app's default model. */
  model?: string;
  /** At most the app's limit (console). */
  max_tokens?: number;
  temperature?: number;
}
export interface AiUsage {
  input_tokens: number;
  output_tokens: number;
}
export interface AiReply {
  id: string;
  model: string;
  content: string;
  finish_reason: string;
  usage: AiUsage;
}
export interface AiStream extends AsyncIterable<string> {
  /** The whole reply once the stream ends (rejects with { code, message } on an error). */
  done: Promise<AiReply>;
}
type Raw = <T>(method: string, path: string, body?: BodyInit, contentType?: string) => Promise<Result<T>>;
interface Ctx {
  raw: Raw;
  stream(path: string, body: string): Promise<Response>;
}

export function createAi(ctx: Ctx) {
  return {
    /** One question, one answer. */
    chat(o: AiChatOptions) {
      return ctx.raw<AiReply>("POST", "/v1/ai/chat", JSON.stringify({ ...o, stream: false }), "application/json");
    },
    /** The models this app may use. */
    models() {
      return ctx.raw<{ default: string | null; models: string[] }>("GET", "/v1/ai/models");
    },
    /** The reply piece by piece, as it is written: for await (const text of zyv.ai.stream(...)). */
    stream(o: AiChatOptions): AiStream {
      const queue: string[] = [];
      let wake: (() => void) | null = null;
      let finished = false;
      let failure: { code: string; message: string } | null = null;
      let content = "";
      let resolveDone!: (v: AiReply) => void;
      let rejectDone!: (e: unknown) => void;
      const done = new Promise<AiReply>((res: any, rej: any) => {
        resolveDone = res;
        rejectDone = rej;
      });
      done.catch(() => {});
      const push = () => {
        wake?.();
        wake = null;
      };
      (async () => {
        try {
          const res = await ctx.stream("/v1/ai/chat", JSON.stringify({ ...o, stream: true }));
          if (!res.ok || !res.body) {
            const j = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
            throw j?.error ?? { code: "http_error", message: res.statusText };
          }
          const reader = res.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          for (;;) {
            const { done: end, value } = await reader.read();
            if (end) break;
            buf += dec.decode(value, { stream: true });
            let nl;
            while ((nl = buf.indexOf("\n")) >= 0) {
              const line = buf.slice(0, nl).trim();
              buf = buf.slice(nl + 1);
              if (!line.startsWith("data:")) continue;
              const ev = JSON.parse(line.slice(5)) as {
                type: string;
                text?: string;
                code?: string;
                message?: string;
                id: string;
                model: string;
                finish_reason?: string;
                usage: AiUsage;
              };
              if (ev.type === "delta" && ev.text) {
                content += ev.text;
                queue.push(ev.text);
                push();
              } else if (ev.type === "error") throw { code: ev.code ?? "ai_provider_error", message: ev.message ?? "AI error" };
              else if (ev.type === "done") resolveDone({ id: ev.id, model: ev.model, content, finish_reason: ev.finish_reason ?? "stop", usage: ev.usage });
            }
          }
        } catch (e: any) {
          const err = e as { code?: string; message?: string };
          failure = err.code ? { code: err.code, message: err.message ?? "AI error" } : { code: "network_error", message: String(err?.message ?? e) };
          rejectDone(failure);
        } finally {
          finished = true;
          push();
        }
      })();
      return {
        done,
        async *[Symbol.asyncIterator]() {
          for (;;) {
            if (queue.length) {
              yield queue.shift()!;
              continue;
            }
            if (finished) {
              if (failure) throw failure;
              return;
            }
            await new Promise<void>((r: any) => (wake = r));
          }
        },
      };
    },
  };
}
export type Ai = ReturnType<typeof createAi>;
