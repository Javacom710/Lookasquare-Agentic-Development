import { buildModelPrompt, runModel } from "../supabase/functions/_shared/modelAdapter.ts";
import { DEMO_ORG_ID } from "../supabase/functions/_shared/modelRoute.ts";
import { buildShopDeskPrompt, shopDeskDay, SHOP_DESK_DEFAULT_MAX_TOKENS,
  SHOP_DESK_PLAN_SCHEMA, SHOP_DESK_PROMPT_VERSION, type ShopDeskPlan } from "../supabase/functions/_shared/shopDesk.ts";
import { inputHash } from "../supabase/functions/_shared/toolLayer.ts";
import { ACCURACY_GATE_PERCENT, passesGate, scoreShopDeskPlan, scoreUnusableCase, type CaseScore, type EvalCase } from "./accuracy.ts";
import fixture from "./enquiries/FICTIONAL-enquiries.json" with { type: "json" };

const cases = fixture.cases as EvalCase[];

export interface ModelPickCandidate {
  id: string;
  maxInputTokens: number;
  /** Effective cap from the active version and org caps. Defaults to Shop Desk's org 0 cap. */
  maxTokens?: number;
}

export interface ModelPickConfig {
  orgId: number;
  /** Wait before every call after the first, so a free tier's per-minute limit isn't hit. Default 0. */
  secondsBetweenCalls?: number;
  models: readonly ModelPickCandidate[];
}

interface ModelPickTransport {
  geminiApiKey: string;
  http?: typeof fetch;
  wait?: (ms: number) => Promise<void>;
}

interface ModelScore {
  id: string;
  maxTokens: number;
  cases: { id: string; correct: number; total: number }[];
  incorrectByField: Map<string, number>;
  calls: number;
  failures: Map<string, number>;
  tokensIn: number;
  tokensOut: number;
  costInr: number;
}

class ModelPickInputError extends Error {}

const tokenCap = (candidate: ModelPickCandidate): number =>
  candidate.maxTokens === undefined ? SHOP_DESK_DEFAULT_MAX_TOKENS : candidate.maxTokens;

function checkConfig(config: ModelPickConfig, apiKey: string): void {
  if (config?.orgId !== DEMO_ORG_ID) throw new ModelPickInputError("Model pick requires fictional org 0.");
  if (!Array.isArray(config.models) || config.models.length < 2 || config.models.length > 3) {
    throw new ModelPickInputError("Configure two or three Gemini API model IDs.");
  }
  const pause = config.secondsBetweenCalls ?? 0;
  if (!Number.isInteger(pause) || pause < 0 || pause > 60) {
    throw new ModelPickInputError("The wait between calls must be 0 to 60 whole seconds.");
  }
  if (typeof apiKey !== "string" || !apiKey.trim()) throw new ModelPickInputError("The Gemini API key is missing.");

  const modelIds = new Set<string>();
  for (const model of config.models) {
    if (typeof model?.id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(model.id)
      || model.id.includes(apiKey.trim()) || modelIds.has(model.id)) {
      throw new ModelPickInputError("Configure distinct model IDs without the models/ prefix.");
    }
    const maxTokens = tokenCap(model);
    if (!Number.isInteger(model.maxInputTokens) || model.maxInputTokens <= 0
      || !Number.isInteger(maxTokens) || maxTokens > 2_147_483_647 || maxTokens <= model.maxInputTokens) {
      throw new ModelPickInputError("Each candidate needs a positive input bound below its total token limit.");
    }
    modelIds.add(model.id);
  }
}

/** Failures of the service, not of the model's answer: a low score with these proves nothing. */
const SERVICE_FAILURES = new Set(["rate_limited", "provider_unavailable", "provider_error", "timeout", "aborted"]);

function markdown(models: readonly ModelScore[], schemaHash: string, promptHash: string): string {
  const lines = [
    "# FICTIONAL model-pick evaluation",
    "",
    `Prompt version \`${SHOP_DESK_PROMPT_VERSION}\``,
    "",
    `Schema SHA-256 \`${schemaHash}\` · Rendered prompts SHA-256 \`${promptHash}\``,
    "",
    "The gate uses the exact field score. Usage per call uses adapter-reported counts and includes retries. Cases without a valid, complete answer score zero. A model below the gate with service failures is INCOMPLETE.",
    "",
    "| Model | Field accuracy | ≥ " + ACCURACY_GATE_PERCENT + "% gate | HTTP attempts | Input tokens/call | Output tokens/call | ₹/call | Adapter failures |",
    "| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |",
  ];
  for (const model of models) {
    const correct = model.cases.reduce((sum, row) => sum + row.correct, 0);
    const total = model.cases.reduce((sum, row) => sum + row.total, 0);
    const percent = 100 * correct / total;
    const adapterFailures = [...model.failures.values()].reduce((sum, count) => sum + count, 0);
    const serviceFailed = [...model.failures.keys()].some(status => SERVICE_FAILURES.has(status));
    const gate = passesGate({ correct, total }) ? "PASS" : serviceFailed ? "INCOMPLETE" : "FAIL";
    const mean = (sum: number, digits: number) => model.calls ? (sum / model.calls).toFixed(digits) : "n/a";
    lines.push(`| ${model.id} | ${percent.toFixed(2)}% (${correct}/${total}) | ${gate} | ${model.calls} | ${mean(model.tokensIn, 2)} | ${mean(model.tokensOut, 2)} | ${mean(model.costInr, 6)} | ${adapterFailures} |`);
  }
  for (const model of models) {
    lines.push("", `## ${model.id}`, "", `Per-call token cap \`${model.maxTokens}\``,
      "", "| FICTIONAL case | Fields correct |", "| --- | ---: |");
    for (const row of model.cases) lines.push(`| ${row.id} | ${row.correct}/${row.total} |`);
    lines.push("", "| Field | Incorrect checks |", "| --- | ---: |");
    const failures = [...model.incorrectByField].sort(([a], [b]) => a.localeCompare(b));
    for (const [field, count] of failures) lines.push(`| ${field} | ${count} |`);
    if (failures.length === 0) lines.push("| None | 0 |");
    if (model.failures.size > 0) {
      lines.push("", "| Adapter failure | Cases |", "| --- | ---: |");
      for (const [status, count] of [...model.failures].sort(([a], [b]) => a.localeCompare(b))) {
        lines.push(`| ${status} | ${count} |`);
      }
    }
  }
  return lines.join("\n") + "\n";
}

/** Runs the committed fictional dataset through T05 and returns Markdown with scores and usage only. */
export async function runModelPick(config: ModelPickConfig, transport: ModelPickTransport): Promise<string> {
  checkConfig(config, transport.geminiApiKey);
  const results: ModelScore[] = [];
  const send = transport.http ?? fetch;
  const wait = transport.wait ?? (ms => new Promise<void>(resolve => setTimeout(resolve, ms)));
  const pauseMs = (config.secondsBetweenCalls ?? 0) * 1_000;
  const key = transport.geminiApiKey.trim();
  const today = shopDeskDay(new Date(fixture.clock));
  const prompts = cases.map(testCase => buildShopDeskPrompt(testCase.text, today));
  // A case makes at most two calls, and the pauses before them must not eat its 20 seconds.
  const caseTimeoutMs = 20_000 + 2 * pauseMs;
  let callsSent = 0;
  for (const candidate of config.models) {
    const result: ModelScore = {
      id: candidate.id, maxTokens: tokenCap(candidate), cases: [], incorrectByField: new Map(), calls: 0, failures: new Map(),
      tokensIn: 0, tokensOut: 0, costInr: 0,
    };
    const http: typeof fetch = async (input, init) => {
      if (callsSent > 0 && pauseMs > 0) await wait(pauseMs);
      callsSent += 1;
      result.calls += 1;
      return send(input, init);
    };
    const adapter = {
      env: { GEMINI_API_KEY: key },
      models: { gemini: {
        id: candidate.id, inputInrPerMillion: 0, outputInrPerMillion: 0,
        inputTokenUpperBound: () => candidate.maxInputTokens,
      } },
      http,
    };
    for (const [index, testCase] of cases.entries()) {
      const response = await runModel(adapter, {
        orgId: config.orgId, prompt: prompts[index], schema: SHOP_DESK_PLAN_SCHEMA,
      }, { maxTokens: result.maxTokens, signal: AbortSignal.timeout(caseTimeoutMs) });
      result.tokensIn += response.tokensIn ?? 0;
      result.tokensOut += response.tokensOut ?? 0;
      result.costInr += response.costInr ?? 0;

      const output = response.output;
      if (output.status === "ok") {
        addScore(result, scoreShopDeskPlan(testCase, output.value as ShopDeskPlan));
      } else {
        addScore(result, scoreUnusableCase(testCase), output.status);
      }
    }
    results.push(result);
  }
  const schemaHash = await inputHash(SHOP_DESK_PLAN_SCHEMA);
  const promptHash = await inputHash(prompts.map(prompt => buildModelPrompt(prompt, SHOP_DESK_PLAN_SCHEMA)));
  return markdown(results, schemaHash, promptHash);
}

function addScore(result: ModelScore, { id, correct, total, mismatches }: CaseScore, failure?: string): void {
  result.cases.push({ id, correct, total });
  if (failure) result.failures.set(failure, (result.failures.get(failure) ?? 0) + 1);
  for (const { field } of mismatches) {
    result.incorrectByField.set(field, (result.incorrectByField.get(field) ?? 0) + 1);
  }
}

// Deno entry point. The same code is importable in Vitest without file writes or env reads.
interface DenoCli {
  args: string[];
  env: { get(key: string): string | undefined };
  readTextFile(path: string): Promise<string>;
  writeTextFile(path: string, contents: string): Promise<void>;
  exit(code: number): never;
}

const deno = (globalThis as typeof globalThis & { Deno?: DenoCli }).Deno;
if (deno && (import.meta as ImportMeta & { main?: boolean }).main) {
  try {
    const [configPath, reportPath] = deno.args;
    if (deno.args.length !== 2 || !configPath || !reportPath) {
      throw new ModelPickInputError("Provide a model config JSON path and a Markdown report path.");
    }
    const config = JSON.parse(await deno.readTextFile(configPath)) as ModelPickConfig;
    const report = await runModelPick(config, { geminiApiKey: deno.env.get("GEMINI_API_KEY") ?? "" });
    await deno.writeTextFile(reportPath, report);
  } catch (error) {
    // Do not print platform errors, config JSON, provider content, or secret values.
    console.error(error instanceof ModelPickInputError ? error.message : "Model pick did not save a report.");
    deno.exit(1);
  }
}
