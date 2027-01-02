import { describe, expect, it, vi } from "vitest";
import { createShopDeskHandler } from "./shopDeskEndpoint.ts";

const project = "https://example.test";
const publicKey = "fictional-public-key";
const serviceKey = "fictional-service-key";
const token = "fictional-session";
const email = "Fictional.Operator+fixture@example.test";
const operatorId = "00000000-0000-4000-8000-000000000001";
const authId = "00000000-0000-4000-8000-000000000002";
const agentId = "00000000-0000-4000-8000-000000000003";
const requestId = "00000000-0000-4000-8000-000000000004";
const command = { kind: "start", agentId, requestId, message: "FICTIONAL enquiry" };
const env: Record<string, string> = {
  SUPABASE_URL: project, SUPABASE_ANON_KEY: publicKey, SUPABASE_SERVICE_ROLE_KEY: serviceKey,
};
const user = { id: authId, email, email_confirmed_at: "2027-01-01T00:00:00Z" };

function post(body: unknown, bearer?: string): Request {
  const headers = new Headers({ "content-type": "application/json" });
  if (bearer !== undefined) headers.set("authorization", "Bearer " + bearer);
  return new Request(project + "/functions/v1/shop-desk", {
    method: "POST", headers, body: JSON.stringify(body),
  });
}

function fixture({ authStatus = 200, authUser = user, listed = true, operatorStatus = 200, rpcStatus = 200 } = {}) {
  const http = vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    expect(url.origin).toBe(project);
    expect(init?.redirect).toBe("error");
    switch (url.pathname) {
      case "/auth/v1/user":
        expect(headers.get("authorization")).toBe("Bearer " + token);
        expect(headers.get("apikey")).toBe(publicKey);
        return Response.json(authStatus === 200 ? authUser : { detail: "FICTIONAL sensitive Auth response" },
          { status: authStatus });
      case "/rest/v1/operators": {
        expect(headers.get("authorization")).toBe("Bearer " + token);
        expect(headers.get("apikey")).toBe(publicKey);
        const filter = url.searchParams.get("and");
        expect(filter).toMatch(/^\(email\.imatch\./);
        const pattern = JSON.parse(filter!.slice('(email.imatch.'.length, -',role.in.(founder,operator))'.length));
        expect(new RegExp(pattern, "i").test(email.toLowerCase())).toBe(true);
        expect(new RegExp(pattern, "i").test("fictionalXoperator+fixture@example.test")).toBe(false);
        return Response.json(listed ? [{ id: operatorId, org_id: 0, email: email.toLowerCase(), role: "operator" }] : [],
          { status: operatorStatus });
      }
      case "/rest/v1/rpc/loop_turn_claim":
        expect(headers.get("authorization")).toBe("Bearer " + serviceKey);
        expect(headers.get("apikey")).toBe(serviceKey);
        expect(init?.method).toBe("POST");
        return Response.json(rpcStatus === 200 ? { status: "busy" } : { detail: serviceKey + " FICTIONAL enquiry" },
          { status: rpcStatus });
      default: throw new Error("Unexpected network request in fixture.");
    }
  });
  const getEnv = vi.fn((name: string) => env[name]);
  return { handler: createShopDeskHandler(getEnv, http), http, getEnv };
}

describe("T24 Shop Desk HTTP boundary", () => {
  it("rejects a missing or invalid session before any database calls", async () => {
    const { handler, http, getEnv } = fixture({ authStatus: 401 });

    expect((await handler(post(command))).status).toBe(401);
    expect(http).not.toHaveBeenCalled();
    const response = await handler(post(command, token));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "A valid sign-in is required." });
    expect(http).toHaveBeenCalledTimes(1);
    expect(getEnv).not.toHaveBeenCalledWith("SUPABASE_SERVICE_ROLE_KEY");
  });

  it("blocks unconfirmed and unlisted identities before constructing the service client", async () => {
    const unconfirmed = fixture({ authUser: { ...user, email_confirmed_at: "" } });
    expect((await unconfirmed.handler(post(command, token))).status).toBe(401);
    expect(unconfirmed.http).toHaveBeenCalledTimes(1);

    const unlisted = fixture({ listed: false });
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect((await unlisted.handler(post(command, token))).status).toBe(403);
      expect(warning.mock.calls).toEqual([["Shop Desk access denied", 403]]);
    } finally {
      warning.mockRestore();
    }
    expect(unlisted.http).toHaveBeenCalledTimes(2);
    expect(unlisted.getEnv).not.toHaveBeenCalledWith("SUPABASE_SERVICE_ROLE_KEY");

    const refused = fixture({ operatorStatus: 403 });
    expect((await refused.handler(post(command, token))).status).toBe(403);
    expect(refused.http).toHaveBeenCalledTimes(2);
    expect(refused.getEnv).not.toHaveBeenCalledWith("SUPABASE_SERVICE_ROLE_KEY");
  });

  it("validates every command and rejects oversized streams before an RPC", async () => {
    const { handler, http } = fixture();
    const commands = [
      { ...command, kind: "unknown" },
      { ...command, agentId: "bad-id" },
      { ...command, message: "x".repeat(5001) },
      { kind: "edit", requestId, runId: requestId, reviewId: requestId, fields: { org_id: 1 } },
      { ...command, ignored: "x".repeat(66 * 1024) },
    ];
    for (const invalid of commands) {
      const response = await handler(post(invalid, token));
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "Invalid Shop Desk command." });
    }
    expect(http).toHaveBeenCalledTimes(commands.length * 2);
    expect(http.mock.calls.some(([url]) => String(url).includes("/rpc/"))).toBe(false);
  });

  it("ignores forged client identity and model settings and hashes only the validated command", async () => {
    const { handler, http } = fixture();
    const first = await handler(post({ ...command, org_id: 1, operator_id: authId, model: "unapproved", maxTokens: 9999 }, token));
    expect(first.status).toBe(200);
    expect(first.headers.get("cache-control")).toBe("no-store");
    expect(await first.json()).toEqual({ status: "busy" });
    const second = await handler(post(command, token));
    expect(await second.json()).toEqual({ status: "busy" });

    const calls = http.mock.calls.filter(([url]) => String(url).includes("/rpc/loop_turn_claim"));
    expect(calls).toHaveLength(2);
    const args = calls.map(([, init]) => JSON.parse(String(init?.body)));
    expect(args[0]).toEqual({ p_org_id: 0, p_operator_id: operatorId,
      p_run_id: requestId, p_request_id: requestId, p_agent_id: agentId,
      p_expected_review_id: null, p_input_hash: expect.stringMatching(/^[a-f0-9]{64}$/) });
    expect(args[1]).toEqual(args[0]);
  });

  it("returns a generic error when an upstream RPC fails", async () => {
    const { handler } = fixture({ rpcStatus: 500 });
    const response = await handler(post(command, token));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Shop Desk is temporarily unavailable." });
  });
});
