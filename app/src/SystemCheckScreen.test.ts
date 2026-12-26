// @vitest-environment jsdom
// FICTIONAL data only.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SystemCheck } from "./SystemCheckScreen";
import { fetchStatus, type ConsoleConfig, type SystemStatus } from "./systemCheck";

vi.mock("./systemCheck", async (importOriginal) => ({
  ...await importOriginal<typeof import("./systemCheck")>(),
  fetchStatus: vi.fn(),
}));

const fetchStatusMock = vi.mocked(fetchStatus);
const config: ConsoleConfig = { supabaseUrl: "https://abcd1234.supabase.co", publishableKey: "fictionalkey" };

function statusOf(ping?: SystemStatus["ping"]): SystemStatus {
  return {
    secrets: { FICTIONAL_ONE: true, FICTIONAL_TWO: false },
    models: { FICTIONAL_MODEL: "ok" },
    policy: "FICTIONAL policy",
    ...(ping ? { ping } : {}),
  };
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  fetchStatusMock.mockReset();
  fetchStatusMock.mockResolvedValue(statusOf());
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function render(cfg: ConsoleConfig | null) {
  await act(async () => root.render(createElement(SystemCheck, { cfg })));
}

function button() {
  return container.querySelector("button")!;
}

function services() {
  return [...container.querySelectorAll("li")].map((li) => li.textContent);
}

describe("System check screen", () => {
  it("says the backend is missing and never asks for status when no config is set", async () => {
    await render(null);
    expect(container.textContent).toContain("Not connected yet");
    expect(fetchStatusMock).not.toHaveBeenCalled();
    expect(container.querySelector("button")).toBeNull();
  });

  it("asks once on open without a ping and lists each service", async () => {
    await render(config);
    expect(fetchStatusMock).toHaveBeenCalledTimes(1);
    expect(fetchStatusMock).toHaveBeenCalledWith(config, false);
    expect(services()).toEqual(["✅ FICTIONAL_ONE", "⬜ FICTIONAL_TWO"]);
    expect(container.querySelector(".err")).toBeNull();
  });

  it("shows Checking… with the button disabled while it waits, then shows the policy", async () => {
    let answer: (value: SystemStatus) => void = () => {};
    fetchStatusMock.mockReturnValue(new Promise<SystemStatus>((resolve) => { answer = resolve; }));

    await render(config);
    expect(container.textContent).toContain("Checking…");
    expect(button().disabled).toBe(true);

    await act(async () => answer(statusOf()));
    expect(button().disabled).toBe(false);
    expect(container.textContent).toContain("FICTIONAL policy");
  });

  it("asks again with a ping and shows provider, model and time when the AI worked", async () => {
    await render(config);
    fetchStatusMock.mockResolvedValueOnce(statusOf({
      ok: true, provider: "fictional-provider", model: "fictional-model", reply: "pong", ms: 42,
    }));

    await act(async () => button().click());

    expect(fetchStatusMock).toHaveBeenCalledTimes(2);
    expect(fetchStatusMock).toHaveBeenLastCalledWith(config, true);
    const lines = [...container.querySelectorAll("p")].map((p) => p.textContent);
    expect(lines).toContain("✅ fictional-provider · fictional-model · 42 ms");
    expect(container.querySelector(".err")).toBeNull();
  });

  it("shows ❌ and the error when the AI test did not work", async () => {
    await render(config);
    fetchStatusMock.mockResolvedValueOnce(statusOf({ ok: false, error: "fictional model offline" }));

    await act(async () => button().click());

    const lines = [...container.querySelectorAll("p")].map((p) => p.textContent);
    expect(lines).toContain("❌ fictional model offline");
  });

  it("shows the error message and lets the button work again when the request fails", async () => {
    await render(config);
    let fail: (reason: Error) => void = () => {};
    fetchStatusMock.mockReturnValueOnce(new Promise<SystemStatus>((_resolve, reject) => { fail = reject; }));

    await act(async () => button().click());
    expect(button().disabled).toBe(true);

    await act(async () => fail(new Error("fictional backend unreachable")));
    expect(container.querySelector(".err")?.textContent).toBe("fictional backend unreachable");
    expect(button().disabled).toBe(false);

    fetchStatusMock.mockResolvedValueOnce(statusOf());
    await act(async () => button().click());
    expect(fetchStatusMock).toHaveBeenCalledTimes(3);
    expect(container.querySelector(".err")).toBeNull();
  });
});
