import { describe, expect, it, vi } from "vitest";
import { estimateModelCostInr, runModel, type ModelAdapterConfig, type ModelRequest } from "./modelAdapter.ts";
import { callTool, ToolInputError, ToolRegistry, type FinishRequest, type ToolLedger } from "./toolLayer.ts";

const schema = {
  type: "object",
  properties: { category: { enum: ["laminate", "hardware"] } },
  required: ["category"],
  additionalProperties: false,
} satisfies ModelRequest["schema"];
const request: ModelRequest = { orgId: 0, prompt: "FICTIONAL: demo enquiry", schema };
const validAnswer = '{"category":"laminate"}';

function gemini(text: string, tokensIn = 14, tokensOut = 3): Response {
  return Response.json({
    candidates: [{ content: { parts: [{ text }] } }],
    usageMetadata: { promptTokenCount: tokensIn, candidatesTokenCount: tokensOut },
  });
}

function deepinfra(text: string, tokensIn: number, tokensOut: number): Response {
  return Response.json({
    choices: [{ message: { content: text } }],
    usage: { prompt_tokens: tokensIn, completion_tokens: tokensOut },
  });
}

function config(http: typeof fetch): ModelAdapterConfig {
  return {
    env: { GEMINI_API_KEY: "fake-gemini-key", DEEPINFRA_API_KEY: "fake-deepinfra-key" },
    models: {
      gemini: {
        id: "fictional-gemini-model",
        inputInrPerMillion: 0,
        outputInrPerMillion: 0,
        inputTokenUpperBound: () => 20,
      },
      deepinfra: {
        id: "fictional-deepinfra-model",
        inputInrPerMillion: 100,
        outputInrPerMillion: 300,
        inputTokenUpperBound: () => 20,
      },
    },
    http,
  };
}

const context = (maxTokens = 100) => ({ signal: new AbortController().signal, maxTokens });

describe("T05 model adapter", () => {
  it("refuses org 1 with only Gemini configured without sending a request", async () => {
    const http = vi.fn<typeof fetch>();
    const settings = config(http);
    settings.env = { GEMINI_API_KEY: "fake-gemini-key" };

    expect((await runModel(settings, { ...request, orgId: 1 }, context())).output.status).toBe("route_refused");
    expect(() => estimateModelCostInr(settings, 1, 100)).toThrow(ToolInputError);
    expect(http).not.toHaveBeenCalled();
  });

  it("refuses a demo request with only DeepInfra configured", async () => {
    const http = vi.fn<typeof fetch>();
    const settings = config(http);
    settings.env = { DEEPINFRA_API_KEY: "fake-deepinfra-key" };

    expect((await runModel(settings, request, context())).output.status).toBe("route_refused");
    expect(http).not.toHaveBeenCalled();
  });

  it("returns only the locally validated answer and counts Gemini thinking tokens", async () => {
    const http = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      candidates: [{ content: { parts: [{ thought: true, text: "FICTIONAL thought" }, { text: validAnswer }] } }],
      usageMetadata: { promptTokenCount: 14, candidatesTokenCount: 3, thoughtsTokenCount: 4, totalTokenCount: 21 },
    }));
    const settings = config(http);
    const boundInput = vi.fn(() => 20);
    settings.models.gemini!.inputTokenUpperBound = boundInput;

    const result = await runModel(settings, request, context());

    expect(result).toEqual({
      output: { status: "ok", value: { category: "laminate" } },
      summary: "ok", model: "fictional-gemini-model", tokensIn: 14, tokensOut: 7, costInr: 0,
    });
    expect(http).toHaveBeenCalledTimes(1);
    const [url, options] = http.mock.calls[0];
    const payload = JSON.parse(String(options?.body));
    expect(String(url)).toContain("generativelanguage.googleapis.com/v1beta/models/fictional-gemini-model");
    expect(payload.contents[0].parts[0].text).toContain(JSON.stringify(schema));
    expect(boundInput).toHaveBeenCalledWith(payload.contents[0].parts[0].text);
    expect(payload.generationConfig.maxOutputTokens).toBe(80);
  });

  it.each([
    ["invalid JSON", "not JSON"],
    ["missing required field", "{}"],
    ["unknown category", '{"category":"unknown"}'],
  ])("T8: retries %s once and yields no value", async (_case, answer) => {
    const http = vi.fn<typeof fetch>().mockResolvedValueOnce(gemini(answer)).mockResolvedValueOnce(gemini(answer));

    const result = await runModel(config(http), request, context());

    expect(result.output).toEqual({
      status: "invalid_output", message: "Please rephrase your request or use the manual Add form.",
    });
    expect(result).toMatchObject({ tokensIn: 28, tokensOut: 6, costInr: 0 });
    expect(http).toHaveBeenCalledTimes(2);
  });

  it("can recover from an invalid first answer", async () => {
    const http = vi.fn<typeof fetch>().mockResolvedValueOnce(gemini("{}")).mockResolvedValueOnce(gemini(validAnswer));

    const result = await runModel(config(http), request, context());

    expect(result.output).toEqual({ status: "ok", value: { category: "laminate" } });
    expect(result).toMatchObject({ tokensIn: 28, tokensOut: 6 });
  });

  it("rejects a DeepInfra length stop even when the returned JSON is valid", async () => {
    const http = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      choices: [{ finish_reason: "length", message: { content: validAnswer } }],
      usage: { prompt_tokens: 14, completion_tokens: 80 },
    }));

    const result = await runModel(config(http), { ...request, orgId: 1 }, context());

    expect(result.output).toMatchObject({ status: "truncated_output" });
    expect(result).toMatchObject({ tokensIn: 14, tokensOut: 80 });
    expect(http).toHaveBeenCalledTimes(1);
  });

  it("reserves cost and reports the measured usage of both attempts through callTool", async () => {
    // FICTIONAL transport responses. No real org data or credentials are used.
    const http = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(deepinfra("invalid", 10, 3))
      .mockResolvedValueOnce(deepinfra('{"category":"unknown"}', 11, 5));
    const settings = config(http);
    const maxTokens = 100;
    const orgId = 1;
    const finish = vi.fn<ToolLedger["finish"]>().mockResolvedValue({ status: "succeeded", result: "invalid_output" });
    const ledger: ToolLedger = {
      begin: vi.fn(async () => ({
        decision: "allow", call_id: "call", max_tokens: maxTokens, deadline: new Date(10_000).toISOString(),
      })),
      finish,
      reject: vi.fn(),
    };
    const registry = new ToolRegistry([{
      name: "parse_enquiry",
      access: "read",
      validate: () => request.prompt,
      maxTokens,
      estimateInr: () => estimateModelCostInr(settings, orgId, maxTokens),
      run: (prompt, ctx) => runModel(settings, { ...request, orgId, prompt }, ctx),
    }]);

    const outcome = await callTool(registry, ledger, {
      orgId, loopRunId: "run", tool: "parse_enquiry", input: request.prompt, idempotencyKey: "fictional-call",
    }, () => 1_000);

    expect(outcome).toMatchObject({ status: "done", output: { status: "invalid_output" } });
    expect(ledger.begin).toHaveBeenCalledWith(expect.objectContaining({ estimatedInr: 0.03, maxTokens }));
    expect(finish).toHaveBeenCalledTimes(1);
    const usage: FinishRequest = finish.mock.calls[0][0];
    expect(usage).toMatchObject({ model: "fictional-deepinfra-model", tokensIn: 21, tokensOut: 8, latencyMs: 0 });
    expect(usage.costInr).toBeCloseTo(0.0045);
    expect(http.mock.calls.map(([url, init]) => [url, JSON.parse(String(init?.body)).max_tokens])).toEqual([
      ["https://api.deepinfra.com/v1/openai/chat/completions", 80],
      ["https://api.deepinfra.com/v1/openai/chat/completions", 67],
    ]);
  });

  it("subtracts measured input and output before budgeting the retry", async () => {
    const http = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(gemini("bad JSON", 15, 8))
      .mockResolvedValueOnce(gemini(validAnswer, 19, 7));

    const result = await runModel(config(http), request, context(50));

    expect(result.output.status).toBe("ok");
    expect(result.tokensIn! + result.tokensOut!).toBe(49);
    expect(http.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).generationConfig.maxOutputTokens))
      .toEqual([30, 7]);
  });

  it("never sends an attempt that cannot fit its full input plus output", async () => {
    const http = vi.fn<typeof fetch>().mockResolvedValueOnce(gemini("bad JSON", 20, 7));
    const settings = config(http);

    expect((await runModel(settings, request, context(20))).output.status).toBe("token_budget_exhausted");
    expect(http).not.toHaveBeenCalled();
    expect((await runModel(settings, request, context(40))).output.status).toBe("invalid_output");
    expect(http).toHaveBeenCalledTimes(1);
  });

  it("stops without exposing a reply when provider usage violates the input bound", async () => {
    const http = vi.fn<typeof fetch>().mockResolvedValue(gemini(validAnswer, 21, 3));

    expect((await runModel(config(http), request, context())).output.status).toBe("token_limit_exceeded");
    expect(http).toHaveBeenCalledTimes(1);
  });

  it("shares one abort signal and never retries an aborted call", async () => {
    const controller = new AbortController();
    const http = vi.fn<typeof fetch>().mockImplementationOnce(async (_url, options) => {
      expect(options?.signal).toBe(controller.signal);
      controller.abort();
      return gemini("{}");
    });

    const result = await runModel(config(http), request, { maxTokens: 100, signal: controller.signal });

    expect(result.output.status).toBe("aborted");
    expect(result).toMatchObject({ tokensIn: 14, tokensOut: 3 });
    expect(http).toHaveBeenCalledTimes(1);
  });

  it("does not send a request with a pre-aborted signal or missing price", async () => {
    const http = vi.fn<typeof fetch>();
    const controller = new AbortController();
    controller.abort();
    const settings = config(http);
    settings.models.gemini!.inputInrPerMillion = Number.NaN;

    expect((await runModel(settings, request, { maxTokens: 100, signal: controller.signal })).output.status).toBe("aborted");
    expect((await runModel(settings, request, context())).output.status).toBe("model_unconfigured");
    expect(() => estimateModelCostInr(settings, 0, 100)).toThrow(ToolInputError);
    expect(http).not.toHaveBeenCalled();
  });

  it.each([[429, "rate_limited"], [503, "provider_unavailable"]] as const)(
    "sanitizes HTTP %d and does not retry or switch provider", async (status, failure) => {
      const http = vi.fn<typeof fetch>().mockResolvedValue(new Response("FICTIONAL provider content", { status }));

      const result = await runModel(config(http), request, context());

      expect(result.output.status).toBe(failure);
      expect(JSON.stringify(result)).not.toContain("FICTIONAL");
      expect(http).toHaveBeenCalledTimes(1);
    },
  );

  it("returns typed timeout and empty-response failures without retrying", async () => {
    const http = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new DOMException("FICTIONAL timeout detail", "TimeoutError"))
      .mockResolvedValueOnce(gemini(""));
    const settings = config(http);

    const timeout = await runModel(settings, request, context());
    const empty = await runModel(settings, request, context());

    expect(timeout.output.status).toBe("timeout");
    expect(JSON.stringify(timeout)).not.toContain("FICTIONAL");
    expect(empty.output.status).toBe("empty_output");
    expect(http).toHaveBeenCalledTimes(2);
  });

  it("keeps a conservative charge when a priced provider returns no usage", async () => {
    const http = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      choices: [{ message: { content: validAnswer } }],
    }));

    const result = await runModel(config(http), { ...request, orgId: 1 }, context());

    expect(result.output.status).toBe("usage_unavailable");
    expect(result.costInr).toBeCloseTo(0.026);
    expect(http).toHaveBeenCalledTimes(1);
  });
});
