import { describe, expect, it, vi } from "vitest";
import { runModelPick, type ModelPickConfig } from "./modelPick.ts";
import fixture from "./enquiries/FICTIONAL-enquiries.json" with { type: "json" };

const config: ModelPickConfig = {
  orgId: 0,
  models: [
    { id: "evaluation-candidate-a", maxInputTokens: 700, maxTokens: 1_500 },
    { id: "evaluation-candidate-b", maxInputTokens: 700, maxTokens: 1_500 },
  ],
};
const fixtureKey = "fixture-auth-value";
const rawResponseText = "FICTIONAL model text that must never appear in the report";

function provider(text: string, tokensIn = 22, tokensOut = 7) {
  return Response.json({
    candidates: [{ content: { parts: [{ text }] } }],
    usageMetadata: { promptTokenCount: tokensIn, candidatesTokenCount: tokensOut },
  });
}

function requestDetails(input: string | URL | Request, init?: RequestInit) {
  const endpoint = new URL(String(input));
  const model = endpoint.pathname.split("/").at(-1)?.split(":")[0];
  const payload = JSON.parse(String(init?.body));
  const prompt = payload.contents[0].parts[0].text as string;
  const testCase = fixture.cases.find(c => prompt.includes("Enquiry: " + JSON.stringify(c.text)));
  if (!testCase || !model) throw new Error("Unexpected fake request");
  return { endpoint, model, prompt, testCase, outputLimit: payload.generationConfig.maxOutputTokens };
}

describe("T07 fictional model-pick runner", () => {
  it("runs each configured model through T05 and reports the passing and failing gate and usage", async () => {
    const seen: string[] = [];
    const http = vi.fn<typeof fetch>(async (input, init) => {
      const { endpoint, model, testCase, prompt } = requestDetails(input, init);
      expect(endpoint.hostname).toBe("generativelanguage.googleapis.com");
      expect(prompt).toContain(fixture.clock);
      if (Object.keys(testCase.expected).length) expect(prompt).not.toContain(JSON.stringify(testCase.expected));
      expect(new Headers(init?.headers).get("x-goog-api-key")).toBe(fixtureKey);
      seen.push(model + ":" + testCase.id);
      return provider(JSON.stringify(model === config.models[0].id ? testCase.expected : { need: rawResponseText }));
    });
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const report = await runModelPick(config, { geminiApiKey: fixtureKey, http });

      expect(seen).toEqual(config.models.flatMap(model => fixture.cases.map(c => model.id + ":" + c.id)));
      expect(report).toMatch(/\| evaluation-candidate-a \| 100\.00% \(\d+\/\d+\) \| PASS \| 20 \| 22\.00 \| 7\.00 \| 0\.000000 \| 0 \|/);
      expect(report).toMatch(/\| evaluation-candidate-b \| [\d.]+% \(\d+\/\d+\) \| FAIL \| 20 \|/);
      expect(report).toContain("| E20 | 0/1 |");
      expect(report).toContain("| no_action | 1 |");
      expect(report).toContain("| category |");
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
      return provider(JSON.stringify(testCase.expected));
    });

    const report = await runModelPick(config, { geminiApiKey: fixtureKey, http });

    expect(limits).toEqual([800, 756]);
    expect(http).toHaveBeenCalledTimes(41);
    expect(report).toMatch(/\| evaluation-candidate-a \| [\d.]+% \(\d+\/\d+\) \| PASS \| 21 \| 21\.52 \| 6\.81 \| 0\.000000 \| 1 \|/);
    expect(report.split("## evaluation-candidate-b")[0]).toContain("| E20 | 0/1 |");
    expect(report).not.toContain(rawResponseText);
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
});
