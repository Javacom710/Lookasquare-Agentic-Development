// Thin provider clients. Model IDs are configuration, never hard-coded in callers.
import { chooseProvider, type DataClass, type Provider } from "./modelRoute.ts";

export interface ModelEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  DEEPINFRA_API_KEY?: string;
  DEEPINFRA_MODEL?: string;
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_DEEPINFRA_MODEL = "meta-llama/Llama-3.3-70B-Instruct";

export interface Completion {
  provider: Provider;
  model: string;
  text: string;
}

export interface TokenUsage {
  tokensIn: number;
  tokensOut: number;
}

export class ProviderHttpError extends Error {
  constructor(readonly status: number, provider: Provider) {
    super(`${provider === "gemini" ? "Gemini" : "DeepInfra"} ${status}`);
    this.name = "ProviderHttpError";
  }
}

interface ProviderRequest {
  signal: AbortSignal;
  maxOutputTokens?: number;
  http?: typeof fetch;
}

interface GeminiResponse {
  candidates?: { finishReason?: string; content?: { parts?: { text?: unknown; thought?: boolean }[] } }[];
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    totalTokenCount?: number;
  };
}

interface DeepInfraResponse {
  choices?: { finish_reason?: string; message?: { content?: unknown } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
}

function tokenUsage(input: number | undefined, output: number | undefined, total?: number): TokenUsage | null {
  const valid = (count: unknown): count is number =>
    typeof count === "number" && Number.isSafeInteger(count) && count >= 0 && count <= 2_147_483_647;
  if (!valid(input) || !valid(output) || (total !== undefined && !valid(total))) return null;
  return { tokensIn: input, tokensOut: Math.max(output, (total ?? 0) - input) };
}

export async function complete(
  env: ModelEnv,
  dataClass: DataClass,
  prompt: string,
  timeoutMs = 20_000,
): Promise<Completion> {
  const provider = chooseProvider(dataClass, {
    gemini: Boolean(env.GEMINI_API_KEY),
    deepinfra: Boolean(env.DEEPINFRA_API_KEY),
  });
  const model = provider === "gemini"
    ? env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL
    : env.DEEPINFRA_MODEL || DEFAULT_DEEPINFRA_MODEL;
  const { text } = await requestCompletion(env, provider, model, prompt, { signal: AbortSignal.timeout(timeoutMs) });
  return { provider, model, text };
}

export async function requestCompletion(
  env: ModelEnv,
  provider: Provider,
  model: string,
  prompt: string,
  { signal, maxOutputTokens, http = fetch }: ProviderRequest,
): Promise<{ text: string; usage: TokenUsage | null; truncated: boolean }> {
  signal.throwIfAborted();

  if (provider === "gemini") {
    const res = await http(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        signal,
        redirect: "error",
        headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY! },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: maxOutputTokens === undefined ? undefined : { maxOutputTokens },
        }),
      },
    );
    if (!res.ok) throw new ProviderHttpError(res.status, provider);
    const data: GeminiResponse | null = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts)
      ? parts.map(part => part?.thought || typeof part?.text !== "string" ? "" : part.text).join("")
      : "";
    const counts = data?.usageMetadata;
    const usage = counts && tokenUsage(
      counts.promptTokenCount,
      (counts.candidatesTokenCount ?? 0) + (counts.thoughtsTokenCount ?? 0),
      counts.totalTokenCount,
    );
    return { text, usage: usage ?? null, truncated: data?.candidates?.[0]?.finishReason === "MAX_TOKENS" };
  }

  const res = await http("https://api.deepinfra.com/v1/openai/chat/completions", {
    method: "POST",
    signal,
    redirect: "error",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.DEEPINFRA_API_KEY}` },
    body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], max_tokens: maxOutputTokens ?? 256 }),
  });
  if (!res.ok) throw new ProviderHttpError(res.status, provider);
  const data: DeepInfraResponse | null = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  const counts = data?.usage;
  return {
    text: typeof content === "string" ? content : "",
    usage: tokenUsage(counts?.prompt_tokens, counts?.completion_tokens, counts?.total_tokens),
    truncated: data?.choices?.[0]?.finish_reason === "length",
  };
}
