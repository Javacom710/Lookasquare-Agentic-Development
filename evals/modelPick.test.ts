import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { buildModelPrompt } from "../supabase/functions/_shared/modelAdapter.ts";
import {
  buildShopDeskPrompt, shopDeskDay, SHOP_DESK_DEFAULT_MAX_TOKENS, SHOP_DESK_PLAN_SCHEMA, SHOP_DESK_PROMPT_VERSION,
} from "../supabase/functions/_shared/shopDesk.ts";
import { inputHash } from "../supabase/functions/_shared/toolLayer.ts";
import type { EvalCase } from "./accuracy.ts";
import { runModelPick, type ModelPickConfig } from "./modelPick.ts";
import fixture from "./enquiries/FICTIONAL-enquiries.json" with { type: "json" };
import liveConfig from "./model-pick.json" with { type: "json" };

const workflow = readFileSync(new URL("../.github/workflows/model-pick.yml", import.meta.url), "utf8");

const config: ModelPickConfig = {
  orgId: 0,
  models: [
    { id: "evaluation-candidate-a", maxInputTokens: 700, maxTokens: 1_500 },
    { id: "evaluation-candidate-b", maxInputTokens: 700, maxTokens: 1_500 },
  ],
};
const fixtureKey = "fixture-auth-value";
const rawResponseText = "FICTIONAL model text that must never appear in the report";

function expectedPlan({ kind, expected }: EvalCase) {
  if (kind === "none") return { kind: "ignore" };
  if (kind === "new") {
    return { kind: "capture", fields: {
      name: expected.contact_name, phone: expected.phone, source: expected.source, category: expected.category,
      need: expected.need, qty: expected.qty, unit: expected.unit, installNeeded: expected.install_needed,
      area: expected.area, nextAction: expected.next_action, nextActionDue: expected.next_action_due,
    } };
  }
  return { kind: "update", target: expected.contact_name, fields: {
    stage: expected.stage, amount: expected.won_amount_inr, lostReason: expected.lost_reason,
    parkedUntil: expected.parked_until, nextAction: expected.next_action, nextActionDue: expected.next_action_due,
  } };
}

function provider(text: string, tokensIn = 22, tokensOut = 7, finishReason = "STOP") {
  return Response.json({
    candidates: [{ finishReason, content: { parts: [{ text }] } }],
    usageMetadata: { promptTokenCount: tokensIn, candidatesTokenCount: tokensOut },
  });
}

function requestDetails(input: string | URL | Request, init?: RequestInit) {
  const endpoint = new URL(String(input));
  const model = endpoint.pathname.split("/").at(-1)?.split(":")[0];
  const payload = JSON.parse(String(init?.body));
  const prompt = payload.contents[0].parts[0].text as string;
  const testCase = fixture.cases.find(c => prompt.includes("Quoted enquiry: " + JSON.stringify(c.text)));
  if (!testCase || !model) throw new Error("Unexpected fake request");
  return { endpoint, model, prompt, testCase, outputLimit: payload.generationConfig.maxOutputTokens };
}

describe("T07 fictional model-pick runner", () => {
  it("runs each configured model through T05 and reports the passing and failing gate and usage", async () => {
    const seen: string[] = [];
    const today = shopDeskDay(new Date(fixture.clock));
    const shippedPrompts = fixture.cases.map(testCase => buildModelPrompt(buildShopDeskPrompt(testCase.text, today), SHOP_DESK_PLAN_SCHEMA));
    const http = vi.fn<typeof fetch>(async (input, init) => {
      const { endpoint, model, testCase, prompt } = requestDetails(input, init);
      expect(endpoint.hostname).toBe("generativelanguage.googleapis.com");
      expect(prompt).toBe(shippedPrompts[fixture.cases.indexOf(testCase)]);
      if (Object.keys(testCase.expected).length) expect(prompt).not.toContain(JSON.stringify(testCase.expected));
      expect(new Headers(init?.headers).get("x-goog-api-key")).toBe(fixtureKey);
      seen.push(model + ":" + testCase.id);
      return provider(JSON.stringify(model === config.models[0].id
        ? expectedPlan(testCase)
        : { kind: "capture", fields: { need: rawResponseText } }));
    });
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const report = await runModelPick(config, { geminiApiKey: fixtureKey, http });

      expect(seen).toEqual(config.models.flatMap(model => fixture.cases.map(c => model.id + ":" + c.id)));
      expect(report).toContain("| evaluation-candidate-a | 96.65% (202/209) | PASS | 20 | 22.00 | 7.00 | 0.000000 | 0 |");
      expect(report).toMatch(/\| evaluation-candidate-b \| [\d.]+% \(\d+\/\d+\) \| FAIL \| 20 \|/);
      expect(report).toContain("| E20 | 0/1 |");
      expect(report).toContain("| no_action | 1 |");
      expect(report).toContain("| category |");
      expect(report).toContain("| customer_type | 5 |");
      expect(report).toContain("Prompt version `" + SHOP_DESK_PROMPT_VERSION + "`");
      expect(report).toContain("Schema SHA-256 `" + await inputHash(SHOP_DESK_PLAN_SCHEMA) + "`");
      expect(report).toContain("Rendered prompts SHA-256 `" + await inputHash(shippedPrompts) + "`");
      expect(report.match(/Per-call token cap `1500`/g)).toHaveLength(config.models.length);
      for (const secret of [fixtureKey, rawResponseText, ...fixture.cases.map(c => c.text)]) {
        expect(report).not.toContain(secret);
      }
      expect(log).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
      error.mockRestore();
    }
  });

  it("counts retries as calls and scores a provider failure as zero even for the no-action case", async () => {
    const limits: number[] = [];
    const http = vi.fn<typeof fetch>(async (input, init) => {
      const { model, testCase, outputLimit } = requestDetails(input, init);
      if (model === config.models[0].id && testCase.id === "E01") {
        limits.push(outputLimit);
        if (limits.length === 1) return provider(rawResponseText, 34, 10);
      }
      if (model === config.models[0].id && testCase.id === "E20") return new Response(rawResponseText, { status: 503 });
      return provider(JSON.stringify(expectedPlan(testCase)));
    });

    const report = await runModelPick(config, { geminiApiKey: fixtureKey, http });

    expect(limits).toEqual([800, 756]);
    expect(http).toHaveBeenCalledTimes(41);
    expect(report).toMatch(/\| evaluation-candidate-a \| [\d.]+% \(\d+\/\d+\) \| PASS \| 21 \| 21\.52 \| 6\.81 \| 0\.000000 \| 1 \|/);
    expect(report.split("## evaluation-candidate-b")[0]).toContain("| E20 | 0/1 |");
    expect(report).not.toContain(rawResponseText);
  });

  it("scores a capped answer and a schema-invalid answer as zero across the original fields", async () => {
    const http = vi.fn<typeof fetch>(async (input, init) => {
      const { model, testCase, outputLimit } = requestDetails(input, init);
      const text = JSON.stringify(expectedPlan(testCase));
      if (model === config.models[0].id && testCase.id === "E01") {
        return provider(text, 22, outputLimit, "MAX_TOKENS");
      }
      if (model === config.models[0].id && testCase.id === "E02") {
        return provider(JSON.stringify({ kind: "capture", fields: { category: "FICTIONAL invalid category" } }));
      }
      return provider(text);
    });

    const report = await runModelPick(config, { geminiApiKey: fixtureKey, http });
    const first = report.split("## evaluation-candidate-b")[0];

    expect(first).toContain("| evaluation-candidate-a | 85.65% (179/209) | FAIL | 21 |");
    expect(first).toContain("| E01 | 0/12 |");
    expect(first).toContain("| E02 | 0/12 |");
    expect(first).toContain("| truncated_output | 1 |");
    expect(first).toContain("| invalid_output | 1 |");
    expect(http).toHaveBeenCalledTimes(41);
  });

  it("refuses every other organization before the provider is called", async () => {
    const http = vi.fn<typeof fetch>();
    await expect(runModelPick({ ...config, orgId: 1 }, { geminiApiKey: fixtureKey, http }))
      .rejects.toThrow("requires fictional org 0");
    expect(http).not.toHaveBeenCalled();
  });

  it("refuses invalid configuration without including supplied values or making requests", async () => {
    const http = vi.fn<typeof fetch>();
    await expect(runModelPick({ ...config, models: config.models.slice(0, 1) }, { geminiApiKey: fixtureKey, http }))
      .rejects.toThrow(/^Configure two or three Gemini API model IDs\.$/);
    const models = [config.models[0], { ...config.models[1], id: fixtureKey }];
    await expect(runModelPick({ ...config, models }, { geminiApiKey: fixtureKey, http }))
      .rejects.toThrow(/^Configure distinct model IDs without the models\/ prefix\.$/);
    models[1] = { ...config.models[1], maxInputTokens: config.models[1].maxTokens };
    await expect(runModelPick({ ...config, models }, { geminiApiKey: fixtureKey, http }))
      .rejects.toThrow(/^Each candidate needs a positive input bound below its total token limit\.$/);
    expect(http).not.toHaveBeenCalled();
  });

  it("waits before every call after the first, retries and model changes included", async () => {
    const order: string[] = [];
    let first = true;
    const http = vi.fn<typeof fetch>(async (input, init) => {
      order.push("call");
      const { testCase } = requestDetails(input, init);
      if (first) {
        first = false;
        return provider(rawResponseText);
      }
      return provider(JSON.stringify(expectedPlan(testCase)));
    });
    const wait = vi.fn(async (ms: number) => { order.push("wait " + ms); });

    await runModelPick({ ...config, secondsBetweenCalls: 5 }, { geminiApiKey: fixtureKey, http, wait });

    expect(http).toHaveBeenCalledTimes(41);
    expect(order).toEqual(["call", ...Array.from({ length: 40 }, () => ["wait 5000", "call"]).flat()]);
    await expect(runModelPick({ ...config, secondsBetweenCalls: 61 }, { geminiApiKey: fixtureKey, http, wait }))
      .rejects.toThrow(/^The wait between calls must be 0 to 60 whole seconds\.$/);
  });

  it("marks a model INCOMPLETE when the service failed, and FAIL when only its answers were wrong", async () => {
    const http = vi.fn<typeof fetch>(async (input, init) =>
      requestDetails(input, init).model === config.models[0].id
        ? new Response(rawResponseText, { status: 429 })
        : provider(rawResponseText));

    const report = await runModelPick(config, { geminiApiKey: fixtureKey, http });

    expect(report).toMatch(/\| evaluation-candidate-a \| 0\.00% \(0\/\d+\) \| INCOMPLETE \| 20 \|/);
    expect(report).toContain("| rate_limited | 20 |");
    expect(report).toMatch(/\| evaluation-candidate-b \| 0\.00% \(0\/\d+\) \| FAIL \| 40 \|/);
    expect(report).toContain("| invalid_output | 20 |");
    expect(report).not.toContain(rawResponseText);
  });
});

describe("the committed live run", () => {
  it("uses a config the runner accepts, on org 0, with room for every prompt", async () => {
    let longest = 0;
    const http = vi.fn<typeof fetch>(async (input, init) => {
      const { model, prompt, testCase, outputLimit } = requestDetails(input, init);
      const candidate = liveConfig.models.find(entry => entry.id === model)!;
      expect(outputLimit).toBe(SHOP_DESK_DEFAULT_MAX_TOKENS - candidate.maxInputTokens);
      longest = Math.max(longest, prompt.length);
      return provider(JSON.stringify(expectedPlan(testCase)));
    });
    const report = await runModelPick(liveConfig, { geminiApiKey: fixtureKey, http, wait: async () => {} });

    expect(liveConfig.orgId).toBe(0);
    expect(SHOP_DESK_DEFAULT_MAX_TOKENS).toBe(2_000);
    expect(report.match(/Per-call token cap `2000`/g)).toHaveLength(liveConfig.models.length);
    expect(report.match(/\| PASS \|/g)).toHaveLength(liveConfig.models.length);
    // Two characters a token is a pessimistic count for this English and JSON prompt.
    for (const model of liveConfig.models) expect(model.maxInputTokens).toBeGreaterThan(longest / 2);
  });

  it("starts by hand only and gives the key to one step", () => {
    const code = workflow.replace(/^\s*#.*$/gm, "");
    expect(code).toMatch(/^on:\n {2}workflow_dispatch:\npermissions:\n {2}contents: read\n/m);
    expect(code).toContain("if: github.ref == 'refs/heads/main'");
    expect(code).toContain("persist-credentials: false");
    // The first mention only tests whether the secret exists; the second is the run step.
    expect(code.match(/secrets\.\w+/g)).toEqual(["secrets.GEMINI_API_KEY", "secrets.GEMINI_API_KEY"]);
    expect(code.match(/GEMINI_API_KEY: \$\{\{ secrets\.GEMINI_API_KEY \}\}/g)).toHaveLength(1);
    expect(code).toContain("${{ secrets.GEMINI_API_KEY != '' }}");
    expect(code).not.toMatch(/upload-artifact|actions\/cache|set -x|ACTIONS_STEP_DEBUG/);
    for (const [, ref] of code.matchAll(/uses: \S+@(\S+)/g)) expect(ref).toMatch(/^[0-9a-f]{40}$/);
  });
});
