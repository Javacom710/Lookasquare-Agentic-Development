// system-check: proves the wiring end to end without touching any customer data.
// GET  -> which secrets are present (names only, never values) and config in use.
// POST {"ping": true} -> one tiny call with a FICTIONAL prompt through the routing policy.
import { complete, DEFAULT_DEEPINFRA_MODEL, DEFAULT_GEMINI_MODEL } from "../_shared/providers.ts";

const env = {
  GEMINI_API_KEY: Deno.env.get("GEMINI_API_KEY") ?? undefined,
  GEMINI_MODEL: Deno.env.get("GEMINI_MODEL") ?? undefined,
  DEEPINFRA_API_KEY: Deno.env.get("DEEPINFRA_API_KEY") ?? undefined,
  DEEPINFRA_MODEL: Deno.env.get("DEEPINFRA_MODEL") ?? undefined,
};

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const status = {
    secrets: {
      GEMINI_API_KEY: Boolean(env.GEMINI_API_KEY),
      DEEPINFRA_API_KEY: Boolean(env.DEEPINFRA_API_KEY),
    },
    models: {
      gemini: env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
      deepinfra: env.DEEPINFRA_MODEL || DEFAULT_DEEPINFRA_MODEL,
    },
    policy: "Gemini free tier: fictional data only. Real data: DeepInfra only.",
  };

  if (req.method === "GET") return json(status);

  if (req.method === "POST") {
    try {
      const started = Date.now();
      // FICTIONAL prompt — no customer data.
      const out = await complete(env, "fictional", "Reply with exactly: OK");
      return json({ ...status, ping: { ok: true, provider: out.provider, model: out.model, reply: out.text.slice(0, 20), ms: Date.now() - started } });
    } catch (e) {
      return json({ ...status, ping: { ok: false, error: e instanceof Error ? e.message : "unknown" } }, 502);
    }
  }

  return json({ error: "method not allowed" }, 405);
});
