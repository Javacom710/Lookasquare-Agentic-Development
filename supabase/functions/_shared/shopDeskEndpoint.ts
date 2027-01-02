import { createRpcShopDesk, parseShopDeskCommand, type ShopDeskCommand } from "./shopDesk.ts";
import type { LoopIdentity, LoopModelSettings } from "./loopRunner.ts";
import type { RpcClient } from "./toolLayer.ts";

type GetEnv = (name: string) => string | undefined;

const maxBodyBytes = 64 * 1024;
const authTimeoutMs = 10_000;
const databaseTimeoutMs = 20_000;
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
};
const jsonHeaders = { ...cors, "cache-control": "no-store" };
const unavailable = () => Response.json({ error: "Shop Desk is temporarily unavailable." },
  { status: 503, headers: jsonHeaders });

function denied(status: 401 | 403): Response {
  // Auth denials carry no email, token, record identifier or request body.
  console.warn("Shop Desk access denied", status);
  const message = status === 401 ? "A valid sign-in is required." : "This account cannot use Shop Desk.";
  return Response.json({ error: message }, { status, headers: jsonHeaders });
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

async function readCommand(request: Request): Promise<ShopDeskCommand | null> {
  if (!request.body || Number(request.headers.get("content-length")) > maxBodyBytes) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxBodyBytes) return null;
      body += decoder.decode(chunk.value, { stream: true });
    }
    return parseShopDeskCommand(JSON.parse(body + decoder.decode()));
  } catch {
    return null;
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function projectUrl(getEnv: GetEnv): URL {
  const url = new URL(getEnv("SUPABASE_URL") ?? "");
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password || url.search || url.hash) {
    throw new Error("Invalid Shop Desk project URL.");
  }
  return url;
}

function requiredEnv(getEnv: GetEnv, name: string): string {
  const value = getEnv(name)?.trim();
  if (!value) throw new Error("Missing Shop Desk configuration.");
  return value;
}

async function findOperator(url: URL, headers: HeadersInit, email: string, http: typeof fetch): Promise<LoopIdentity | null> {
  const endpoint = new URL("/rest/v1/operators", url);
  endpoint.searchParams.set("select", "id,org_id,email,role");
  endpoint.searchParams.set("limit", "2");
  // Escape it as a literal regex, then quote it for PostgREST's logical-filter syntax.
  const pattern = "^" + email.replace(/[.*+?^$(){}[\]|\\]/g, "\\$&") + "$";
  endpoint.searchParams.set("and", "(email.imatch." + JSON.stringify(pattern) + ",role.in.(founder,operator))");
  const response = await http(endpoint, { headers, redirect: "error", signal: AbortSignal.timeout(authTimeoutMs) });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error("Shop Desk allow-list lookup failed.");
  const result: unknown = await response.json();
  if (!Array.isArray(result) || result.length !== 1) return null;
  const row = asRecord(result[0]);
  if (!row || typeof row.email !== "string" || row.email.toLowerCase() !== email.toLowerCase()
    || (row.role !== "founder" && row.role !== "operator") || typeof row.id !== "string" || !row.id
    || typeof row.org_id !== "number" || !Number.isSafeInteger(row.org_id) || row.org_id < 0) return null;
  return { operatorId: row.id, orgId: row.org_id };
}

function nonnegativeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function readModels(getEnv: GetEnv, http: typeof fetch): LoopModelSettings {
  const config = asRecord(JSON.parse(getEnv("SHOP_DESK_MODELS") ?? "{}"));
  if (!config) throw new Error("Invalid Shop Desk model configuration.");
  const models: Record<string, LoopModelSettings["models"][string]> = Object.create(null);
  for (const [id, value] of Object.entries(config)) {
    const properties = asRecord(value);
    if (!properties || !id.trim()) throw new Error("Invalid Shop Desk model configuration.");
    const { inputInrPerMillion, outputInrPerMillion, maxInputTokens, maxPromptBytes } = properties;
    if (!nonnegativeNumber(inputInrPerMillion) || !nonnegativeNumber(outputInrPerMillion)
      || !positiveInteger(maxInputTokens) || maxInputTokens > 2_147_483_647
      || (maxPromptBytes !== undefined && !positiveInteger(maxPromptBytes))) {
      throw new Error("Invalid Shop Desk model configuration.");
    }
    models[id] = {
      inputInrPerMillion, outputInrPerMillion,
      inputTokenUpperBound(prompt) {
        if (maxPromptBytes !== undefined && new TextEncoder().encode(prompt).byteLength > maxPromptBytes) {
          throw new Error("The calibrated input bound does not cover this prompt.");
        }
        return maxInputTokens;
      },
    };
  }
  return {
    env: { GEMINI_API_KEY: getEnv("GEMINI_API_KEY"), DEEPINFRA_API_KEY: getEnv("DEEPINFRA_API_KEY") },
    models,
    http,
  };
}

function serviceClient(url: URL, key: string, http: typeof fetch): RpcClient {
  return {
    async rpc(fn, args) {
      const response = await http(new URL("/rest/v1/rpc/" + encodeURIComponent(fn), url), {
        method: "POST",
        headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json" },
        body: JSON.stringify(args),
        redirect: "error",
        signal: AbortSignal.timeout(databaseTimeoutMs),
      });
      if (!response.ok) return { data: null, error: { message: "Shop Desk database request failed." } };
      return { data: response.status === 204 ? null : await response.json(), error: null };
    },
  };
}

export function createShopDeskHandler(getEnv: GetEnv, http: typeof fetch = fetch) {
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") {
      return Response.json({ error: "Use POST for a Shop Desk command." },
        { status: 405, headers: { ...jsonHeaders, allow: "POST, OPTIONS" } });
    }
    const token = /^Bearer[ \t]+([^\s,]+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
    if (!token) return denied(401);

    try {
      const url = projectUrl(getEnv);
      const headers = { apikey: requiredEnv(getEnv, "SUPABASE_ANON_KEY"), authorization: "Bearer " + token };
      const auth = await http(new URL("/auth/v1/user", url), {
        headers, redirect: "error", signal: AbortSignal.timeout(authTimeoutMs),
      });
      if (!auth.ok) return auth.status >= 400 && auth.status < 500 && auth.status !== 429 ? denied(401) : unavailable();
      const user = asRecord(await auth.json());
      if (!user || typeof user.id !== "string" || !user.id || typeof user.email !== "string"
        || !user.email.trim() || typeof user.email_confirmed_at !== "string" || !user.email_confirmed_at
        || user.is_anonymous === true) return denied(401);

      const identity = await findOperator(url, headers, user.email, http);
      if (!identity) return denied(403);
      const command = await readCommand(request);
      if (!command) {
        return Response.json({ error: "Invalid Shop Desk command." }, { status: 400, headers: jsonHeaders });
      }

      const client = serviceClient(url, requiredEnv(getEnv, "SUPABASE_SERVICE_ROLE_KEY"), http);
      const run = createRpcShopDesk(client, readModels(getEnv, http));
      return Response.json(await run(identity, command), { headers: jsonHeaders });
    } catch {
      return unavailable();
    }
  };
}
