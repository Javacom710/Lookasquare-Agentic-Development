// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

const auth = vi.hoisted(() => ({
  email: null as string | null,
  signInWithOAuth: vi.fn(async () => ({ error: null })),
  signOut: vi.fn(async () => ({ error: null })),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      ...auth,
      onAuthStateChange: (callback: (event: string, session: unknown) => void) => {
        callback("INITIAL_SESSION", auth.email ? { user: { id: "fictional-user", email: auth.email } } : null);
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
  }),
}));

vi.mock("./systemCheck", async (importOriginal) => ({
  ...await importOriginal<typeof import("./systemCheck")>(),
  readConfig: () => ({ supabaseUrl: "https://fictional.supabase.co", publishableKey: "fictional" }),
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  window.history.replaceState(null, "", "/");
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

async function openApp(email: string | null) {
  auth.email = email;
  await act(async () => root.render(createElement(App)));
}

describe("console shell", () => {
  it("starts Google OAuth with a Console return URL", async () => {
    await openApp(null);
    await act(async () => container.querySelector("button")?.click());
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: new URL("/", location.origin).href },
    });
  });

  it("T7 shows the blocked screen and sign-out for a signed-in unlisted account", async () => {
    await openApp("unlisted@example.test");
    expect(container.querySelector("h2")?.textContent).toBe("Account blocked");
    expect(container.querySelector('[aria-label="Console"]')).toBeNull();
    expect(container.querySelector("a[href='#system-check']")).toBeTruthy();
    await act(async () => container.querySelector("button")?.click());
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("routes each bottom navigation link and marks its page active", async () => {
    await openApp("operator@example.test");
    const links = [...container.querySelectorAll<HTMLAnchorElement>("nav a")];
    expect(links.map((link) => link.textContent)).toEqual(["Desk", "Records", "Approvals", "Today"]);
    expect(links[0].getAttribute("aria-current")).toBe("page");

    for (const link of links.slice(1)) {
      await act(async () => {
        const changed = new Promise((resolve) => window.addEventListener("hashchange", resolve, { once: true }));
        link.click();
        await changed;
      });
      expect(container.querySelector("h2")?.textContent).toBe(link.textContent);
      expect(container.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
      expect(link.getAttribute("aria-current")).toBe("page");
    }

    await act(async () => {
      window.history.replaceState(null, "", "#records");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(container.querySelector("h2")?.textContent).toBe("Records");
  });
});
