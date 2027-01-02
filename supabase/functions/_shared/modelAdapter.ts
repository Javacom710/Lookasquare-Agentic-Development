// T05. Server-owned model settings and schemas go through this adapter; T04
// reserves the budget and records the result. No business data is written here.
import { Validator, type Schema } from "npm:@cfworker/json-schema@4.1.9";
import { chooseProvider, dataClassForOrg, RouteRefused, type Provider } from "./modelRoute.ts";
import { ProviderHttpError, requestCompletion, type ModelEnv } from "./providers.ts";
import { ToolInputError, type ToolRunResult } from "./toolLayer.ts";

export interface ModelConfiguration {
  id: string;
  inputInrPerMillion: number;
  outputInrPerMillion: number;
  /**
   * Server-owned upper bound for this model's full input, including provider
   * framing. Receives the exact prompt, including the serialized response schema.
   * A best-effort estimate cannot enforce a combined input/output limit.
   */
  inputTokenUpperBound: (prompt: string) => number;
}

export interface ModelAdapterConfig {
  env: ModelEnv;
  models: Partial<Record<Provider, ModelConfiguration>>;
  http?: typeof fetch;
}

export interface ModelRequest {
  orgId: number;
  prompt: string;
  schema: Schema | boolean;
}

/** The complete text sent to the provider, also used for token checks. */
export function buildModelPrompt(prompt: string, schema: ModelRequest["schema"]): string {
  return `${prompt}\n\nReturn only JSON conforming to this JSON Schema:\n${JSON.stringify(schema)}`;
}

type Failure =
  | "route_refused"
  | "model_unconfigured"
  | "invalid_schema"
  | "invalid_output"
  | "token_budget_exhausted"
  | "token_limit_exceeded"
  | "truncated_output"
  | "usage_unavailable"
  | "rate_limited"
  | "provider_unavailable"
  | "provider_error"
  | "timeout"
  | "aborted"
  | "empty_output";

export type ModelAnswer =
  | { status: "ok"; value: unknown }
  | { status: Failure; message: string };

const messages: Record<Failure, string> = {
  route_refused: "No approved provider is available for this organization.",
  model_unconfigured: "The approved model needs valid pricing and an input token bound.",
  invalid_schema: "The response schema could not be used.",
  invalid_output: "Please rephrase your request or use the manual Add form.",
  token_budget_exhausted: "The model call does not fit within the token budget.",
  token_limit_exceeded: "The provider exceeded the configured token bound.",
  truncated_output: "The model answer was cut off at the token limit.",
  usage_unavailable: "The provider did not report usable token counts.",
  rate_limited: "The model provider is rate limited.",
  provider_unavailable: "The model provider is temporarily unavailable.",
  provider_error: "The model provider request failed.",
  timeout: "The model provider request timed out.",
  aborted: "The model call was cancelled.",
  empty_output: "The model returned an empty answer.",
};

const TOKENS_PER_MILLION = 1_000_000;
const LEDGER_COST_SCALE = 10_000;
const MAX_LEDGER_COST = 99_999_999.9999;

function isTokenCount(count: number): boolean {
  return Number.isInteger(count) && count >= 0 && count <= 2_147_483_647;
}

function selectModel(config: ModelAdapterConfig, orgId: number):
  | { provider: Provider; model: ModelConfiguration }
  | { failure: "route_refused" | "model_unconfigured" } {
  let provider: Provider;
  try {
    const dataClass = dataClassForOrg(orgId);
    provider = chooseProvider(dataClass, {
      gemini: Boolean(config.env.GEMINI_API_KEY?.trim()),
      // T05 runs the demo only on Gemini's free tier.
      deepinfra: dataClass === "real" && Boolean(config.env.DEEPINFRA_API_KEY?.trim()),
    });
  } catch (error) {
    if (error instanceof RouteRefused) return { failure: "route_refused" };
    throw error;
  }
  const model = config.models[provider];
  if (typeof model?.id !== "string" || !model.id.trim() || typeof model.inputTokenUpperBound !== "function"
    || ![model.inputInrPerMillion, model.outputInrPerMillion].every(rate => Number.isFinite(rate) && rate >= 0)
    || (provider === "gemini" && (model.inputInrPerMillion !== 0 || model.outputInrPerMillion !== 0))) {
    return { failure: "model_unconfigured" };
  }
  return { provider, model };
}

function worstCost(model: ModelConfiguration, maxTokens: number): number {
  const rate = Math.max(model.inputInrPerMillion, model.outputInrPerMillion);
  return maxTokens * (rate / TOKENS_PER_MILLION);
}

/** Pass this value to ToolHandler.estimateInr with the same org and token cap as the run. */
export function estimateModelCostInr(config: ModelAdapterConfig, orgId: number, maxTokens: number): number {
  const selected = selectModel(config, orgId);
  if ("failure" in selected) throw new ToolInputError(messages[selected.failure]);
  const estimate = Math.ceil(worstCost(selected.model, maxTokens) * LEDGER_COST_SCALE)
    / LEDGER_COST_SCALE;
  if (!isTokenCount(maxTokens) || !Number.isFinite(estimate) || estimate > MAX_LEDGER_COST) {
    throw new ToolInputError(messages.token_budget_exhausted);
  }
  return estimate;
}

function providerFailure(error: unknown, signal: AbortSignal): Failure {
  const name = signal.aborted && signal.reason instanceof Error
    ? signal.reason.name
    : error instanceof Error ? error.name : "";
  if (name === "TimeoutError") return "timeout";
  if (signal.aborted || name === "AbortError") return "aborted";
  if (error instanceof ProviderHttpError) {
    if (error.status === 429) return "rate_limited";
    if (error.status >= 500) return "provider_unavailable";
  }
  return "provider_error";
}

export async function runModel(
  config: ModelAdapterConfig,
  request: ModelRequest,
  { maxTokens, signal }: { maxTokens: number; signal: AbortSignal },
): Promise<ToolRunResult<ModelAnswer>> {
  let tokensIn = 0;
  let tokensOut = 0;
  let costInr = 0;
  let modelId: string | undefined;
  const finish = (output: ModelAnswer): ToolRunResult<ModelAnswer> => ({
    output,
    summary: output.status,
    model: modelId,
    tokensIn,
    tokensOut,
    costInr,
  });
  const fail = (status: Failure) => finish({ status, message: messages[status] });
  if (signal.aborted) return fail(providerFailure(signal.reason, signal));

  const selected = selectModel(config, request.orgId);
  if ("failure" in selected) return fail(selected.failure);
  const { provider, model } = selected;
  if (!isTokenCount(maxTokens) || maxTokens === 0 || worstCost(model, maxTokens) > MAX_LEDGER_COST) {
    return fail("token_budget_exhausted");
  }

  let validator: Validator;
  let prompt: string;
  try {
    validator = new Validator(request.schema, "2020-12", true);
    prompt = buildModelPrompt(request.prompt, request.schema);
  } catch {
    return fail("invalid_schema");
  }

  let inputBound: number;
  try {
    inputBound = model.inputTokenUpperBound(prompt);
  } catch {
    return fail("model_unconfigured");
  }
  if (!isTokenCount(inputBound)) return fail("model_unconfigured");

  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (signal.aborted) return fail(providerFailure(signal.reason, signal));
    const maxOutputTokens = maxTokens - tokensIn - tokensOut - inputBound;
    if (maxOutputTokens <= 0) return fail(attempt === 0 ? "token_budget_exhausted" : "invalid_output");

    modelId = model.id;
    // If telemetry is lost, keep this attempt's upper-bound charge. Known
    // usage from an earlier attempt remains intact.
    const unknownUsageCost = (inputBound * model.inputInrPerMillion
      + maxOutputTokens * model.outputInrPerMillion) / TOKENS_PER_MILLION;

    let response: Awaited<ReturnType<typeof requestCompletion>>;
    try {
      response = await requestCompletion(config.env, provider, model.id, prompt, {
        signal, maxOutputTokens, http: config.http,
      });
    } catch (error) {
      costInr += unknownUsageCost;
      return fail(providerFailure(error, signal));
    }

    if (!response.usage) {
      costInr += unknownUsageCost;
      if (signal.aborted) return fail(providerFailure(signal.reason, signal));
      if (response.truncated) return fail("truncated_output");
      return fail(response.text.trim() ? "usage_unavailable" : "empty_output");
    }
    tokensIn += response.usage.tokensIn;
    tokensOut += response.usage.tokensOut;
    costInr = (tokensIn * model.inputInrPerMillion + tokensOut * model.outputInrPerMillion)
      / TOKENS_PER_MILLION;
    if (signal.aborted) return fail(providerFailure(signal.reason, signal));
    if (response.usage.tokensIn > inputBound || response.usage.tokensOut > maxOutputTokens) {
      return fail("token_limit_exceeded");
    }
    if (response.truncated) return fail("truncated_output");
    if (!response.text.trim()) return fail("empty_output");

    let value: unknown;
    try {
      value = JSON.parse(response.text);
    } catch {
      continue;
    }
    try {
      if (validator.validate(value).valid) return finish({ status: "ok", value });
    } catch {
      return fail("invalid_schema");
    }
  }
  return fail("invalid_output");
}
