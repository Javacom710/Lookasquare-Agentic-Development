// T04 tool layer (SPEC-01 §2-A4, A7, A8). Agents act only through tools registered
// here in code AND in the org's `tools` table. Before any tool runs, the database
// function `tool_call_begin` checks the agent version, the allow-list, approvals,
// caps and the idempotency key, and takes the slot under one per-org lock. The model
// only proposes a tool name and an input; this code decides. Pure TypeScript (no Deno
// or Node APIs) so it runs in Edge Functions and in the Node test runner alike.

export type ToolAccess = "read" | "write";

export interface ToolRunResult<O> {
  output: O;
  /** Short plain summary for the event log (no customer text). */
  summary?: string;
  model?: string;
  tokensIn?: number;
  tokensOut?: number;
  costInr?: number;
}

export interface ToolHandler<I = unknown, O = unknown> {
  name: string;
  access: ToolAccess;
  /** Throws ToolInputError when the input doesn't match the tool's schema. */
  validate(input: unknown): I;
  /** Most tokens one call may use (checked against the caps). */
  maxTokens?: number;
  /** Highest ₹ this call could cost, reserved against the day and month caps. */
  estimateInr?(input: I): number;
  run(input: I, context: { signal: AbortSignal; maxTokens: number }): Promise<ToolRunResult<O>>;
}

export class ToolInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ToolInputError";
  }
}

export type BeginDecision =
  | { decision: "allow"; call_id: string; max_tokens: number; deadline: string }
  | { decision: "duplicate"; call_id: string; status: "running" | "succeeded" | "failed"; result: string | null }
  | { decision: "deny"; reason: string }
  | { decision: "needs_approval"; tool: string }
  | { decision: "manual_mode"; reason: string };

export interface BeginRequest {
  orgId: number;
  loopRunId: string;
  tool: string;
  idempotencyKey: string;
  /** SHA-256 of the validated input (see `inputHash`). */
  inputHash: string;
  isRetry: boolean;
  maxTokens: number;
  estimatedInr: number;
  approvalId: string | null;
}

export interface FinishRequest {
  orgId: number;
  callId: string;
  ok: boolean;
  result: string;
  model?: string;
  tokensIn?: number;
  tokensOut?: number;
  costInr?: number;
  latencyMs?: number;
}

/** The database side of the tool layer (see `createRpcLedger`). */
export interface ToolLedger {
  begin(request: BeginRequest): Promise<BeginDecision>;
  finish(request: FinishRequest): Promise<{ status: string; result: string | null; duplicate?: boolean }>;
  reject(orgId: number, loopRunId: string, tool: string, idempotencyKey: string, reason: "unknown_tool" | "invalid_input"): Promise<unknown>;
}

export interface ToolCallRequest {
  orgId: number;
  loopRunId: string;
  /** Proposed by the model: only a name, never code or SQL. */
  tool: string;
  input: unknown;
  /** From the phone or the loop runner; a resend reuses it. */
  idempotencyKey: string;
  isRetry?: boolean;
  approvalId?: string | null;
}

export type ToolOutcome<O = unknown> =
  | { status: "done"; callId: string; output: O }
  | { status: "failed"; callId: string; error: string }
  /** The tool ran, but its result couldn't be written back (twice). The call stays
   *  "running" in the ledger; the caller must not run it again and can retry finishing. */
  | { status: "unrecorded"; callId: string; ran: "succeeded" | "failed"; output?: O; finish: FinishRequest }
  | { status: "duplicate"; callId: string; previous: "running" | "succeeded" | "failed"; result: string | null }
  | { status: "denied"; reason: string }
  | { status: "needs_approval"; tool: string }
  | { status: "manual_mode"; reason: string };

export class ToolRegistry {
  #tools = new Map<string, ToolHandler>();

  constructor(handlers: ToolHandler<any, any>[] = []) {
    for (const handler of handlers) this.register(handler);
  }

  register(handler: ToolHandler<any, any>): void {
    if (!/^[a-z][a-z0-9_]{1,62}$/.test(handler.name)) throw new Error(`bad tool name: ${handler.name}`);
    if (this.#tools.has(handler.name)) throw new Error(`tool registered twice: ${handler.name}`);
    this.#tools.set(handler.name, handler as ToolHandler);
  }

  get(name: string): ToolHandler | undefined {
    return this.#tools.get(name);
  }
}

const KEY_PATTERN = /^[A-Za-z0-9:_.-]{1,200}$/;

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value as Record<string, unknown>).sort()
      .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
      .map((key) => [key, canonical((value as Record<string, unknown>)[key])]));
  }
  return value;
}

/**
 * SHA-256 (hex) of a tool input in canonical JSON (keys sorted). An approval for an
 * approval-gated tool records this hash, so it covers exactly the input that runs.
 */
export async function inputHash(input: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(canonical(input)) ?? "null");
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Writes the result back, trying twice (finish is idempotent in the database). */
async function record(ledger: ToolLedger, request: FinishRequest): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await ledger.finish(request);
      return true;
    } catch {
      // try once more, then report the call as unrecorded
    }
  }
  return false;
}

function timeoutError(): Error {
  const error = new Error("tool call ran past the task time cap");
  error.name = "TimeoutError";
  return error;
}

/**
 * Runs one tool call through the checks. A handler runs only after the database
 * says "allow", and the result is always written back, success or failure.
 */
export async function callTool<O = unknown>(
  registry: ToolRegistry,
  ledger: ToolLedger,
  request: ToolCallRequest,
  now: () => number = Date.now,
): Promise<ToolOutcome<O>> {
  if (!KEY_PATTERN.test(request.idempotencyKey)) return { status: "denied", reason: "bad_idempotency_key" };
  const handler = registry.get(request.tool);
  if (!handler) {
    await ledger.reject(request.orgId, request.loopRunId, request.tool.slice(0, 100), request.idempotencyKey, "unknown_tool");
    return { status: "denied", reason: "unknown_tool" };
  }

  let input: unknown;
  let estimatedInr: number;
  try {
    input = handler.validate(request.input);
    estimatedInr = handler.estimateInr ? handler.estimateInr(input) : 0;
    if (!Number.isFinite(estimatedInr) || estimatedInr < 0) throw new ToolInputError("bad cost estimate");
  } catch (error) {
    if (!(error instanceof ToolInputError)) throw error;
    await ledger.reject(request.orgId, request.loopRunId, request.tool, request.idempotencyKey, "invalid_input");
    return { status: "denied", reason: "invalid_input" };
  }

  const begin = await ledger.begin({
    orgId: request.orgId,
    loopRunId: request.loopRunId,
    tool: request.tool,
    idempotencyKey: request.idempotencyKey,
    inputHash: await inputHash(input),
    isRetry: request.isRetry ?? false,
    maxTokens: handler.maxTokens ?? 0,
    estimatedInr,
    approvalId: request.approvalId ?? null,
  });
  switch (begin.decision) {
    case "deny": return { status: "denied", reason: begin.reason };
    case "needs_approval": return { status: "needs_approval", tool: begin.tool };
    case "manual_mode": return { status: "manual_mode", reason: begin.reason };
    case "duplicate": return { status: "duplicate", callId: begin.call_id, previous: begin.status, result: begin.result };
    case "allow": break;
    default: return { status: "denied", reason: "unexpected_decision" };
  }

  const started = now();
  const remaining = Date.parse(begin.deadline) - started;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let result: ToolRunResult<unknown> | undefined;
  let error: string | undefined;
  let ran = false;
  try {
    if (!(remaining > 0)) throw timeoutError();
    ran = true;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => { controller.abort(); reject(timeoutError()); }, remaining);
    });
    result = await Promise.race([
      handler.run(input, { signal: controller.signal, maxTokens: begin.max_tokens }),
      timeout,
    ]);
  } catch (caught) {
    error = caught instanceof Error && caught.name === "TimeoutError" ? "timed out" : "tool error";
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }

  // Only the handler's own outcome decides succeeded/failed; a failed write-back is
  // reported as such and never turned into a tool failure.
  const latencyMs = Math.max(0, now() - started);
  if (result) {
    const finish: FinishRequest = {
      orgId: request.orgId, callId: begin.call_id, ok: true, result: result.summary ?? "ok",
      model: result.model, tokensIn: result.tokensIn, tokensOut: result.tokensOut,
      costInr: result.costInr, latencyMs,
    };
    if (!await record(ledger, finish)) {
      return { status: "unrecorded", callId: begin.call_id, ran: "succeeded", output: result.output as O, finish };
    }
    return { status: "done", callId: begin.call_id, output: result.output as O };
  }
  // A tool that ran and failed or passed the deadline may still have been charged
  // (aborting doesn't undo a provider call), so it keeps the ₹ it reserved; a late
  // result is dropped. A call that never started costs nothing.
  const finish: FinishRequest = {
    orgId: request.orgId, callId: begin.call_id, ok: false, result: error!, costInr: ran ? estimatedInr : 0, latencyMs,
  };
  if (!await record(ledger, finish)) return { status: "unrecorded", callId: begin.call_id, ran: "failed", finish };
  return { status: "failed", callId: begin.call_id, error: error! };
}

/** Minimal slice of the supabase-js client this needs (service-role client only). */
export interface RpcClient {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }>;
}

async function rpc<T>(client: RpcClient, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new Error(`${fn} failed: ${error.message}`);
  return data as T;
}

export function createRpcLedger(client: RpcClient): ToolLedger {
  return {
    begin: (r) => rpc<BeginDecision>(client, "tool_call_begin", {
      p_org_id: r.orgId, p_loop_run_id: r.loopRunId, p_tool: r.tool, p_idempotency_key: r.idempotencyKey,
      p_input_hash: r.inputHash, p_is_retry: r.isRetry, p_max_tokens: r.maxTokens, p_estimated_inr: r.estimatedInr, p_approval_id: r.approvalId,
    }),
    finish: (r) => rpc(client, "tool_call_finish", {
      p_org_id: r.orgId, p_call_id: r.callId, p_ok: r.ok, p_result: r.result, p_model: r.model ?? null,
      p_tokens_in: r.tokensIn ?? 0, p_tokens_out: r.tokensOut ?? 0, p_cost_inr: r.costInr ?? 0,
      p_latency_ms: r.latencyMs ?? null,
    }),
    reject: (orgId, loopRunId, tool, key, reason) => rpc(client, "tool_call_reject", {
      p_org_id: orgId, p_loop_run_id: loopRunId, p_tool: tool, p_idempotency_key: key, p_reason: reason,
    }),
  };
}
