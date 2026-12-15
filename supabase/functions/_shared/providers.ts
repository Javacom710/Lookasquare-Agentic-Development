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
  const signal = AbortSignal.timeout(timeoutMs);

  if (provider === "gemini") {
    const model = env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        signal,
        headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY! },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
      },
    );
    if (!res.ok) throw new Error(`Gemini ${res.status}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    return { provider, model, text };
  }

  const model = env.DEEPINFRA_MODEL || DEFAULT_DEEPINFRA_MODEL;
  const res = await fetch("https://api.deepinfra.com/v1/openai/chat/completions", {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${env.DEEPINFRA_API_KEY}` },
    body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], max_tokens: 256 }),
  });
  if (!res.ok) throw new Error(`DeepInfra ${res.status}`);
  const data = await res.json();
  return { provider, model, text: data?.choices?.[0]?.message?.content ?? "" };
}
