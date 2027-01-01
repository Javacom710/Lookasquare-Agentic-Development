import { estimateModelCostInr, runModel, type ModelAnswer, type ModelAdapterConfig, type ModelConfiguration,
  type ModelRequest } from "./modelAdapter.ts";
import { dataClassForOrg } from "./modelRoute.ts";
import { callTool, inputHash, ToolInputError, ToolRegistry, type RpcClient, type ToolHandler,
  type ToolLedger, type ToolOutcome, type ToolRunResult } from "./toolLayer.ts";

export const REVISION_LIMIT = 3;

export const LOOP_STAGE = {
  gather: 1, understand: 2, plan: 3, instruct: 4, do: 5, refine: 6, selfCheck: 7,
  review: 8, prepare: 9, approve: 10, act: 11, measure: 12, learn: 13,
} as const;

export type LoopStage = typeof LOOP_STAGE[keyof typeof LOOP_STAGE];
export type LoopStatus = "waiting_review" | "done" | "stopped" | "failed";

export interface LoopIdentity {
  orgId: number;
  operatorId: string;
}

export interface LoopContext extends LoopIdentity {
  runId: string;
  requestId: string;
  model: string;
  promptVersion: string;
  maxTokens: number;
  roundsUsed: number;
}

export interface LoopResult {
  status: LoopStatus;
  stage: LoopStage;
  roundsUsed: number;
}

export interface LoopFeedback {
  before: unknown;
  after: unknown;
  comment: string | null;
}

export type LoopTurn<R extends LoopResult> =
  | { status: "acquired"; context: LoopContext; previous: R | null }
  | { status: "replay"; result: R }
  | { status: "busy" | "stale" | "unavailable" };

export interface LoopStore<R extends LoopResult> {
  claim(identity: LoopIdentity, request: {
    requestId: string;
    runId: string;
    agentId: string | null;
    expectedReviewId: string | null;
    hash: string;
  }): Promise<LoopTurn<R>>;
  finish(context: LoopContext, record: {
    result: R;
    stages: readonly LoopStage[];
    feedback?: LoopFeedback;
    outcome?: { metric: string; value: number };
  }): Promise<void>;
}

/** Minimal trusted server dependency. Clients never call these RPCs directly. */
export function createRpcLoopStore<R extends LoopResult>(client: RpcClient): LoopStore<R> {
  return {
    async claim(identity, request) {
      const { data, error } = await client.rpc("loop_turn_claim", {
        p_org_id: identity.orgId, p_operator_id: identity.operatorId, p_run_id: request.runId,
        p_request_id: request.requestId, p_agent_id: request.agentId, p_expected_review_id: request.expectedReviewId,
        p_input_hash: request.hash,
      });
      if (error) throw new Error("Could not claim the loop turn.");
      return data as LoopTurn<R>;
    },
    async finish(context, record) {
      const { error } = await client.rpc("loop_turn_finish", {
        p_org_id: context.orgId, p_operator_id: context.operatorId, p_run_id: context.runId,
        p_request_id: context.requestId, p_result: record.result, p_stages: record.stages,
        p_feedback: record.feedback ?? null, p_outcome: record.outcome ?? null,
      });
      if (error) throw new Error("Could not record the loop turn.");
    },
  };
}

export interface LoopModelSettings {
  env: ModelAdapterConfig["env"];
  models: Readonly<Record<string, Omit<ModelConfiguration, "id">>>;
  http?: typeof fetch;
}

export function createLoopModelTool(
  name: string,
  context: LoopContext,
  settings: LoopModelSettings,
  schema: ModelRequest["schema"],
): ToolHandler<{ prompt: string }, ModelAnswer> {
  const model = Object.hasOwn(settings.models, context.model) ? settings.models[context.model] : undefined;
  if (!model || typeof model.inputTokenUpperBound !== "function") {
    throw new ToolInputError("The active model is missing a configured input token bound.");
  }
  const provider = dataClassForOrg(context.orgId) === "fictional" ? "gemini" : "deepinfra";
  const adapter = {
    env: settings.env, models: { [provider]: { ...model, id: context.model } }, http: settings.http,
  };
  return {
    name, access: "read", maxTokens: context.maxTokens,
    validate(input) {
      if (typeof input !== "object" || input === null || !("prompt" in input)
        || typeof input.prompt !== "string" || !input.prompt.trim()) throw new ToolInputError("Missing loop prompt.");
      return { prompt: input.prompt };
    },
    estimateInr: () => estimateModelCostInr(adapter, context.orgId, context.maxTokens),
    run: ({ prompt }, budget) => runModel(adapter, { orgId: context.orgId, prompt, schema }, budget),
  };
}

interface ToolAction {
  name: string;
  input: unknown;
}

export type LoopGate =
  | { risk: "internal"; confirmed: boolean }
  | { risk: "external"; reviewed: boolean; approvalId?: string };

export async function executeLoopTool<I, O>(
  context: LoopContext,
  ledger: ToolLedger,
  handler: ToolHandler<I, O>,
  input: unknown,
  gate?: LoopGate,
): Promise<ToolOutcome<O>> {
  // A server-selected handler is the only allowed tool. The reviewed action never
  // reaches T04 until the server has accepted the appropriate human gate.
  let approvalId: string | undefined;
  if (handler.access === "write") {
    if (!gate || (gate.risk === "internal" ? !gate.confirmed : !gate.reviewed || !gate.approvalId)) {
      return { status: "needs_approval", tool: handler.name };
    }
    if (gate.risk === "external") approvalId = gate.approvalId;
  }
  return callTool<O>(new ToolRegistry([handler]), ledger, {
    orgId: context.orgId, loopRunId: context.runId, tool: handler.name, input,
    idempotencyKey: loopToolKey(context, handler.name), approvalId,
  });
}

export function loopToolKey(context: LoopContext, tool: string): string {
  return `loop:${context.runId}:${context.requestId}:${tool}`;
}

/** Queue the second gate through T09, bound to the exact input T04 will verify. */
export async function requestLoopApproval(
  client: RpcClient, context: LoopContext, approvalRequestId: string,
  kind: "bulk_edit" | "soft_delete" | "contact_merge", action: ToolAction, payload: Record<string, unknown>,
): Promise<void> {
  const { error } = await client.rpc("request_action_approval", {
    p_org_id: context.orgId, p_request_id: approvalRequestId, p_kind: kind,
    p_requested_by: context.operatorId,
    p_payload: { ...payload, tool: action.name, loop_run_id: context.runId, input_hash: await inputHash(action.input) },
  });
  if (error) throw new Error("Could not queue the Founder approval.");
}

/** A fixed tool for a server-side operation. The model never receives a callable tool. */
export function defineLoopTool<I, O>(
  name: string, access: ToolHandler["access"], validate: (input: unknown) => I,
  run: (input: I, signal: AbortSignal) => Promise<O>,
): ToolHandler<I, O> {
  return {
    name, access, validate,
    async run(input, context): Promise<ToolRunResult<O>> {
      return { output: await run(input, context.signal), summary: "ok" };
    },
  };
}
