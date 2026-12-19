import { describe, expect, it, vi } from "vitest";
import {
  callTool, createRpcLedger, inputHash, ToolInputError, ToolRegistry,
  type BeginDecision, type FinishRequest, type ToolHandler, type ToolLedger,
} from "./toolLayer.ts";

function fakeLedger(decision: BeginDecision) {
  const finishes: FinishRequest[] = [];
  const ledger: ToolLedger = {
    begin: vi.fn(async () => decision),
    finish: vi.fn(async (request: FinishRequest) => { finishes.push(request); return { status: request.ok ? "succeeded" : "failed", result: request.result }; }),
    reject: vi.fn(async () => ({})),
  };
  return { ledger, finishes };
}

const allow = (deadlineMs: number): BeginDecision => ({
  decision: "allow", call_id: "call-1", max_tokens: 400, deadline: new Date(deadlineMs).toISOString(),
});

const echo: ToolHandler<{ text: string }, string> = {
  name: "echo_text",
  access: "read",
  maxTokens: 400,
  estimateInr: () => 0.25,
  validate(input) {
    const text = (input as { text?: unknown })?.text;
    if (typeof text !== "string") throw new ToolInputError("text required");
    return { text };
  },
  async run(input, { maxTokens }) {
    return { output: `${input.text}:${maxTokens}`, summary: "echoed", model: "fictional", tokensIn: 3, tokensOut: 4, costInr: 0.1 };
  },
};

const base = { orgId: 0, loopRunId: "00000000-0000-4000-8000-000000000001", tool: "echo_text", idempotencyKey: "key-1" };

describe("callTool", () => {
  it("runs only after the database allows it and records the result", async () => {
    const { ledger, finishes } = fakeLedger(allow(Date.now() + 5_000));
    expect(await callTool(new ToolRegistry([echo]), ledger, { ...base, input: { text: "FICTIONAL" } }))
      .toEqual({ status: "done", callId: "call-1", output: "FICTIONAL:400" });
    expect(ledger.begin).toHaveBeenCalledWith({
      orgId: 0, loopRunId: base.loopRunId, tool: "echo_text", idempotencyKey: "key-1",
      inputHash: await inputHash({ text: "FICTIONAL" }), isRetry: false, maxTokens: 400, estimatedInr: 0.25, approvalId: null,
    });
    expect(finishes).toEqual([expect.objectContaining({ ok: true, result: "echoed", costInr: 0.1, tokensIn: 3, tokensOut: 4, model: "fictional" })]);
  });

  it.each([
    [{ decision: "deny", reason: "tool_not_allowed" }, { status: "denied", reason: "tool_not_allowed" }],
    [{ decision: "needs_approval", tool: "echo_text" }, { status: "needs_approval", tool: "echo_text" }],
    [{ decision: "manual_mode", reason: "monthly_inr_cap" }, { status: "manual_mode", reason: "monthly_inr_cap" }],
    [{ decision: "duplicate", call_id: "c0", status: "succeeded", result: "echoed" }, { status: "duplicate", callId: "c0", previous: "succeeded", result: "echoed" }],
  ] as const)("never runs the handler when the database says %o", async (decision, outcome) => {
    const run = vi.fn(echo.run);
    const { ledger, finishes } = fakeLedger(decision as BeginDecision);
    expect(await callTool(new ToolRegistry([{ ...echo, run }]), ledger, { ...base, input: { text: "x" } })).toEqual(outcome);
    expect(run).not.toHaveBeenCalled();
    expect(finishes).toEqual([]);
  });

  it("refuses unknown tools and bad input without asking for a slot", async () => {
    const { ledger } = fakeLedger(allow(Date.now() + 5_000));
    const registry = new ToolRegistry([echo]);
    expect(await callTool(registry, ledger, { ...base, tool: "drop_table", input: {} })).toEqual({ status: "denied", reason: "unknown_tool" });
    expect(await callTool(registry, ledger, { ...base, input: { text: 5 } })).toEqual({ status: "denied", reason: "invalid_input" });
    expect(await callTool(registry, ledger, { ...base, idempotencyKey: "has spaces", input: { text: "x" } })).toEqual({ status: "denied", reason: "bad_idempotency_key" });
    expect(ledger.begin).not.toHaveBeenCalled();
    expect(ledger.reject).toHaveBeenCalledTimes(2);
  });

  it("records a failure when the tool throws, without leaking its message", async () => {
    const { ledger, finishes } = fakeLedger(allow(Date.now() + 5_000));
    const broken = { ...echo, run: async () => { throw new Error("FICTIONAL secret detail"); } };
    expect(await callTool(new ToolRegistry([broken]), ledger, { ...base, input: { text: "x" } }))
      .toEqual({ status: "failed", callId: "call-1", error: "tool error" });
    expect(finishes).toEqual([expect.objectContaining({ ok: false, result: "tool error", costInr: 0.25 })]);
  });

  it("stops a tool at the task deadline and aborts it", async () => {
    vi.useFakeTimers();
    try {
      const { ledger, finishes } = fakeLedger(allow(Date.now() + 1_000));
      let aborted = false;
      let startedRun!: () => void;
      const running = new Promise<void>((resolve) => { startedRun = resolve; });
      const slow = { ...echo, run: (_: unknown, { signal }: { signal: AbortSignal }) => new Promise<never>(() => {
        signal.addEventListener("abort", () => { aborted = true; });
        startedRun();
      }) };
      const pending = callTool(new ToolRegistry([slow]), ledger, { ...base, input: { text: "x" } });
      await running;
      await vi.advanceTimersByTimeAsync(1_001);
      expect(await pending).toEqual({ status: "failed", callId: "call-1", error: "timed out" });
      expect(aborted).toBe(true);
      // It keeps the ₹ it reserved: an aborted provider call may still be charged.
      expect(finishes).toEqual([expect.objectContaining({ ok: false, result: "timed out", costInr: 0.25 })]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("doesn't start a tool once the deadline has passed", async () => {
    const run = vi.fn(echo.run);
    const { ledger, finishes } = fakeLedger(allow(Date.now() - 1));
    expect(await callTool(new ToolRegistry([{ ...echo, run }]), ledger, { ...base, input: { text: "x" } }))
      .toMatchObject({ status: "failed", error: "timed out" });
    expect(run).not.toHaveBeenCalled();
    // Nothing ran, so nothing is charged.
    expect(finishes).toEqual([expect.objectContaining({ ok: false, result: "timed out", costInr: 0 })]);
  });
});

describe("recording results", () => {
  it("retries a failed write-back once and never turns it into a tool failure", async () => {
    const { ledger } = fakeLedger(allow(Date.now() + 5_000));
    const finish = vi.mocked(ledger.finish);
    finish.mockRejectedValueOnce(new Error("network"));
    expect(await callTool(new ToolRegistry([echo]), ledger, { ...base, input: { text: "x" } }))
      .toEqual({ status: "done", callId: "call-1", output: "x:400" });
    expect(finish).toHaveBeenCalledTimes(2);
    expect(finish.mock.calls.every(([request]) => request.ok && request.costInr === 0.1)).toBe(true);
  });

  it("reports a successful call it couldn't record, with its accounting, as unrecorded", async () => {
    const { ledger } = fakeLedger(allow(Date.now() + 5_000));
    vi.mocked(ledger.finish).mockRejectedValue(new Error("network"));
    expect(await callTool(new ToolRegistry([echo]), ledger, { ...base, input: { text: "x" } })).toEqual({
      status: "unrecorded", callId: "call-1", ran: "succeeded", output: "x:400",
      finish: expect.objectContaining({ ok: true, costInr: 0.1, tokensIn: 3, tokensOut: 4 }),
    });
  });
});

describe("inputHash", () => {
  it("ignores key order and changes with any value", async () => {
    const a = await inputHash({ table: "contacts", ids: [1, 2], meta: { b: 1, a: 2 } });
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await inputHash({ meta: { a: 2, b: 1 }, ids: [1, 2], table: "contacts" })).toBe(a);
    expect(await inputHash({ table: "contacts", ids: [2, 1], meta: { b: 1, a: 2 } })).not.toBe(a);
  });
});

describe("ToolRegistry", () => {
  it("rejects bad and repeated names", () => {
    expect(() => new ToolRegistry([{ ...echo, name: "Drop Table;" }])).toThrow(/bad tool name/);
    expect(() => new ToolRegistry([echo, echo])).toThrow(/twice/);
  });
});

describe("createRpcLedger", () => {
  it("maps to the database functions and surfaces errors", async () => {
    const rpc = vi.fn(async (fn: string) => fn === "tool_call_finish"
      ? { data: null, error: { message: "denied" } }
      : { data: { decision: "deny", reason: "unknown_tool" }, error: null });
    const ledger = createRpcLedger({ rpc });
    await ledger.begin({ orgId: 1, loopRunId: "r", tool: "t", idempotencyKey: "k", inputHash: "h", isRetry: true, maxTokens: 9, estimatedInr: 0.5, approvalId: null });
    expect(rpc).toHaveBeenCalledWith("tool_call_begin", {
      p_org_id: 1, p_loop_run_id: "r", p_tool: "t", p_idempotency_key: "k", p_input_hash: "h",
      p_is_retry: true, p_max_tokens: 9, p_estimated_inr: 0.5, p_approval_id: null,
    });
    await expect(ledger.finish({ orgId: 1, callId: "c", ok: true, result: "ok" })).rejects.toThrow("tool_call_finish failed: denied");
  });
});
