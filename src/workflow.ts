/**
 * Durable workflows on Vybase Functions (MASTER_PLAN item 28). Wrap a function's `event` handler:
 *
 *   import { workflow } from "@vybase/js";
 *   export const event = workflow(async (input, step) => {
 *     const order = await step.run("charge", () => charge(input.orderId));   // runs once, ever
 *     await step.sleep("wait-a-day", 24 * 3600);                              // nothing runs while it waits
 *     await step.run("follow-up", () => sendEmail(order.email));
 *     return { done: true };
 *   });
 *
 * Start a run from your server: await zyv.workflows.start("onboarding", { orderId: 42 }).
 *
 * How it works: Vybase calls the function again for each new step, passing the results of the steps already done.
 * A finished step returns its saved result at once (its code doesn't run again), so put each side effect (charge,
 * email, API call) in its own step.run, and keep code outside steps free of side effects. Step results must be
 * JSON (up to 256 KB). A step that throws is tried again later (5 tries, growing waits); the run fails after that.
 */
export interface WorkflowStep {
  /** Runs `fn` once; later calls give back its saved result. */
  run<T>(name: string, fn: () => T | Promise<T>): Promise<T>;
  /** Waits (1 s to 365 days) without anything running. */
  sleep(name: string, seconds: number): Promise<void>;
}
export interface WorkflowEvent {
  workflow?: {
    run_id: string;
    input: unknown;
    steps: Record<string, unknown>;
    attempt: number;
  };
}
/** What a workflow call answers Vybase with (internal). */
type Answer =
  | {
      kind: "step";
      name: string;
      result: unknown;
    }
  | {
      kind: "sleep";
      name: string;
      seconds: number;
    }
  | {
      kind: "error";
      name: string;
      message: string;
    }
  | {
      kind: "done";
      output: unknown;
    };

class Pause {
  answer: Answer;
  constructor(answer: Answer) {
    this.answer = answer;
  }
}

export function workflow<I = unknown, O = unknown>(
  fn: (input: I, step: WorkflowStep, info: { runId: string; attempt: number }) => Promise<O> | O,
): (event: WorkflowEvent) => Promise<{ __vybase_workflow: Answer }> {
  return async (event: any) => {
    const w = event?.workflow;
    if (!w) throw new Error("This function is a workflow: start it with zyv.workflows.start(name, input), not as a plain event.");
    const done = w.steps ?? {};
    const step: WorkflowStep = {
      async run<T>(name: string, f: () => T | Promise<T>): Promise<T> {
        if (Object.prototype.hasOwnProperty.call(done, name)) return done[name] as T;
        let result: T;
        try {
          result = await f();
        } catch (e: any) {
          throw new Pause({ kind: "error", name, message: e instanceof Error ? e.message : String(e) });
        }
        // JSON round trip: the saved result is exactly what later calls get.
        throw new Pause({ kind: "step", name, result: result === undefined ? null : JSON.parse(JSON.stringify(result)) });
      },
      async sleep(name: string, seconds: number) {
        if (Object.prototype.hasOwnProperty.call(done, name)) return;
        throw new Pause({ kind: "sleep", name, seconds });
      },
    };
    try {
      const output = await fn(w.input as I, step, { runId: w.run_id, attempt: w.attempt });
      return { __vybase_workflow: { kind: "done", output: output === undefined ? null : output } };
    } catch (e: any) {
      if (e instanceof Pause) return { __vybase_workflow: e.answer };
      throw e;
    }
  };
}
