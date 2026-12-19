// The share-target part of the service worker, run with stand-ins for the worker
// globals. FICTIONAL data only.
import { readFile } from "node:fs/promises";
import { beforeEach, describe, expect, it, vi } from "vitest";

type FetchHandler = (event: { request: Request; respondWith(response: Promise<Response>): void }) => void;

let fetchHandler: FetchHandler;
let store: Map<string, Response>;

beforeEach(async () => {
  store = new Map();
  const listeners: Record<string, FetchHandler> = {};
  vi.stubGlobal("self", {
    location: new URL("https://console.example.test/sw.js"),
    addEventListener: (type: string, handler: FetchHandler) => { listeners[type] = handler; },
    skipWaiting() {},
    clients: { claim() {} },
  });
  vi.stubGlobal("caches", {
    async open() {
      return {
        async put(key: string, response: Response) { store.set(key, response); },
        async delete(key: string) { return store.delete(key); },
      };
    },
  });
  new Function(await readFile(new URL("../public/sw.js", import.meta.url), "utf8"))();
  fetchHandler = listeners.fetch;
});

async function share(file: File | null) {
  const form = new FormData();
  form.set("title", "FICTIONAL reel");
  form.set("url", "https://example.test/FICTIONAL");
  if (file) form.set("media", file);
  let response!: Promise<Response>;
  fetchHandler({
    request: new Request("https://console.example.test/share-target", { method: "POST", body: form }),
    respondWith(value) { response = value; },
  });
  return response;
}

function sized(name: string, type: string, size: number) {
  return new File([new Uint8Array(size)], name, { type });
}

describe("share target service worker", () => {
  it("keeps a photo and opens the Inbox", async () => {
    const response = await share(new File(["x"], "FICTIONAL.jpg", { type: "image/jpeg" }));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://console.example.test/?share-target=1#inbox");
    expect(await store.get("/shared/fields")!.json()).toMatchObject({ url: "https://example.test/FICTIONAL", problem: null });
    expect(store.get("/shared/file")?.headers.get("x-file-name")).toBe("FICTIONAL.jpg");
  });

  it("reports a file over 20 MB instead of dropping it silently", async () => {
    await share(sized("FICTIONAL.mp4", "video/mp4", 20 * 1024 * 1024 + 1));
    expect(await store.get("/shared/fields")!.json()).toMatchObject({ problem: "too_large" });
    expect(store.has("/shared/file")).toBe(false);
  });

  it("reports a file that isn't a photo or video", async () => {
    await share(new File(["x"], "FICTIONAL.pdf", { type: "application/pdf" }));
    expect(await store.get("/shared/fields")!.json()).toMatchObject({ problem: "not_media" });
  });
});
