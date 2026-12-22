import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchStatus, type ConsoleConfig } from "./systemCheck";

// FICTIONAL values only.
const config: ConsoleConfig = { supabaseUrl: "https://abcd1234.supabase.co", publishableKey: "pk" };
const endpoint = "https://abcd1234.supabase.co/functions/v1/system-check";

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

let originalFetch: typeof fetch;

beforeEach(() => {
  originalFetch = globalThis.fetch;
  globalThis.fetch = vi.fn() as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("fetchStatus", () => {
  it("sends one GET without a body when not pinging", async () => {
    const status = { secrets: { a: true }, models: {}, policy: "FICTIONAL" };
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => jsonResponse(status));
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await fetchStatus(config, false);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(endpoint);
    expect(options?.method).toBe("GET");
    expect(options?.body).toBeUndefined();
    expect((options?.headers as Record<string, string>).apikey).toBe("pk");
    expect((options?.headers as Record<string, string>).authorization).toBe("Bearer pk");
    expect(result).toEqual(status);
  });

  it("sends one POST with the ping body when pinging", async () => {
    const status = {
      secrets: {},
      models: { FICTIONAL: "ok" },
      policy: "FICTIONAL",
      ping: { ok: true, provider: "FICTIONAL", model: "FICTIONAL", reply: "pong", ms: 12 },
    };
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => jsonResponse(status));
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await fetchStatus(config, true);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(endpoint);
    expect(options?.method).toBe("POST");
    expect(options?.body).toBe('{"ping":true}');
    expect((options?.headers as Record<string, string>).apikey).toBe("pk");
    expect((options?.headers as Record<string, string>).authorization).toBe("Bearer pk");
    expect(result).toEqual(status);
  });
});