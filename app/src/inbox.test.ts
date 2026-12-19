// @vitest-environment jsdom
// FICTIONAL data only.
import { act, createElement, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConsoleSession } from "./App";
import { tabs } from "./api/console";
import { createMockConsoleApi } from "./api/mock";
import { classifyLink, firstUrl, MAX_UPLOAD_BYTES, storagePath, takeSharedItem, validateDraft } from "./inbox";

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
});

function fileOf(name: string, type: string, size: number): File {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

async function render(api = createMockConsoleApi(), route: (typeof tabs)[number]["id"] = "desk", strict = false) {
  const session = createElement(ConsoleSession, {
    email: "operator@example.test", route, onSignOut() {}, busy: false, api,
  });
  await act(async () => root.render(strict ? createElement(StrictMode, null, session) : session));
  return api;
}

function stubShareCache(problem: string | null = null) {
  const store = new Map<string, Response>();
  store.set("/shared/fields", new Response(JSON.stringify({ title: "FICTIONAL reel", text: "Look https://youtu.be/FICTIONAL2", url: "", problem })));
  store.set("/shared/file", new Response("x", {
    headers: { "content-type": "image/png", "x-file-name": encodeURIComponent("FICTIONAL shot.png") },
  }));
  vi.stubGlobal("caches", {
    async open() {
      return {
        async match(key: string) { return store.get(key)?.clone(); },
        async delete(key: string) { return store.delete(key); },
      };
    },
  });
  return store;
}

async function openSheet() {
  await act(async () => container.querySelector<HTMLButtonElement>("button.fab")?.click());
  expect(container.querySelector('[role="dialog"]')).toBeTruthy();
}

function setValue(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value")!.set!;
  setter.call(element, value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
}

async function chooseFile(file: File) {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
}

describe("Founder Inbox (T22 part A)", () => {
  it("shows the + button on every tab", async () => {
    for (const { id } of tabs) {
      await render(createMockConsoleApi(), id);
      expect(container.querySelectorAll("button.fab")).toHaveLength(1);
    }
  });

  it("accepts photos and videos only and offers the four use-for chips", async () => {
    await render();
    await openSheet();
    expect(container.querySelector('input[type="file"]')?.getAttribute("accept")).toBe("image/*,video/*");
    const chips = [...container.querySelectorAll(".chip")].map((chip) => chip.textContent);
    expect(chips).toEqual(["style", "hook", "topic", "competitor"]);
  });

  it("saves once when Save is tapped twice", async () => {
    const api = await render();
    const save = vi.spyOn(api, "saveReference");
    await openSheet();
    await act(async () => setValue(container.querySelector<HTMLInputElement>('input[name="url"]')!, "https://www.instagram.com/reel/FICTIONAL1/"));
    await act(async () => {
      const button = container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
      button.click();
      button.click();
    });
    expect(save).toHaveBeenCalledTimes(1);
    const items = await api.listReferences();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "post", status: "new" });
    expect(container.querySelector(".reference-list")?.textContent).toContain("Waiting");
  });

  it("a retry with the same key never saves twice", async () => {
    const api = createMockConsoleApi();
    const draft = { note: "FICTIONAL idea: before/after of a bedroom floor", useFor: ["hook"], idempotencyKey: "k-1" };
    const first = await api.saveReference(draft);
    const second = await api.saveReference(draft);
    expect(second).toBe(first);
    expect(await api.listReferences()).toHaveLength(1);
  });

  it("rejects a 21 MB file before saving", async () => {
    const api = await render();
    const save = vi.spyOn(api, "saveReference");
    await openSheet();
    await chooseFile(fileOf("FICTIONAL-clip.mp4", "video/mp4", 21 * 1024 * 1024));
    await act(async () => container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click());
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("over 20 MB");
    expect(save).not.toHaveBeenCalled();
  });

  it("saves a photo at the limit", async () => {
    const api = await render();
    await openSheet();
    await chooseFile(fileOf("FICTIONAL-floor.jpg", "image/jpeg", MAX_UPLOAD_BYTES));
    await act(async () => container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click());
    expect((await api.listReferences())[0]).toMatchObject({ kind: "image", label: "FICTIONAL-floor.jpg" });
  });

  it.each([
    ["from the share URL", "/?share-target=1#inbox", false],
    ["after the sign-in redirect dropped the share URL", "/#desk", false],
    ["under StrictMode's replayed effects", "/?share-target=1#inbox", true],
  ])("opens prefilled from a phone share %s", async (_case, url, strict) => {
    const store = stubShareCache();
    window.history.replaceState(null, "", url);
    await render(createMockConsoleApi(), "desk", strict);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(container.querySelector('[role="dialog"]')).toBeTruthy();
    expect(container.querySelector<HTMLInputElement>('input[name="url"]')!.value).toBe("https://youtu.be/FICTIONAL2");
    expect(container.querySelector<HTMLTextAreaElement>('textarea[name="note"]')!.value).toBe("FICTIONAL reel\nLook https://youtu.be/FICTIONAL2");
    expect(container.querySelector('[data-testid="chosen-file"]')?.textContent).toBe("FICTIONAL shot.png");
    expect(store.size).toBe(0);
    expect(window.location.search).toBe("");
  });

  it("says so when a shared file was too big to keep", async () => {
    const store = stubShareCache("too_large");
    store.delete("/shared/file");
    window.history.replaceState(null, "", "/?share-target=1#inbox");
    await render();
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(container.querySelector('[role="dialog"] [role="alert"]')?.textContent).toContain("over 20 MB");
    expect(container.querySelector('[data-testid="chosen-file"]')).toBeNull();
  });

  it("leaves a share waiting while a blocked account is signed in", async () => {
    const store = stubShareCache();
    window.history.replaceState(null, "", "/?share-target=1#inbox");
    await act(async () => root.render(createElement(ConsoleSession, {
      email: "unlisted@example.test", route: "desk", onSignOut() {}, busy: false, api: createMockConsoleApi(),
    })));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(container.querySelector("h2")?.textContent).toBe("Account blocked");
    expect(store.size).toBe(2);
  });

  it("stays closed when nothing was shared", async () => {
    stubShareCache().clear();
    await render();
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });
});

describe("inbox helpers", () => {
  it("classifies links", () => {
    expect(classifyLink("https://www.instagram.com/fictional_shop/")).toBe("social_page");
    expect(classifyLink("https://www.instagram.com/p/FICTIONAL/")).toBe("post");
    expect(classifyLink("https://www.youtube.com/watch?v=FICTIONAL")).toBe("post");
    expect(classifyLink("https://example.test/flooring-guide")).toBe("link");
  });

  it("validates drafts", () => {
    expect(validateDraft({ useFor: [] })).toMatch(/Add a link/);
    expect(validateDraft({ url: "not a link at all", useFor: [] })).toMatch(/web link/);
    expect(validateDraft({ file: fileOf("a.pdf", "application/pdf", 10), useFor: [] })).toMatch(/photos and videos/);
    expect(validateDraft({ note: "FICTIONAL idea", useFor: [] })).toBeNull();
  });

  it("builds storage paths inside the org folder", () => {
    expect(storagePath(1, "abc-123", "../../My Floor (1).jpg")).toBe("1/abc-123-My-Floor-1-.jpg");
    expect(firstUrl("see https://example.test/a).")).toBe("https://example.test/a");
  });

  it("returns nothing when no share is waiting", async () => {
    const open = vi.fn(async () => ({ match: async () => undefined, delete: async () => false }));
    expect(await takeSharedItem({ open } as unknown as CacheStorage)).toBeNull();
  });
});
