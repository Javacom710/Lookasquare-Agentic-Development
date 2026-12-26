// FICTIONAL data only. This fixture talks to no backend.
import { describe, expect, it } from "vitest";
import { tabs } from "./console";
import { createMockConsoleApi } from "./mock";
import { validateDraft } from "../inbox";

function fileOf(name: string, type: string, size: number): File {
  const file = new File(["FICTIONAL"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

describe("mock console api", () => {
  it.each([
    ["operator@example.test", true],
    ["  operator@example.test  ", true],
    ["OPERATOR@EXAMPLE.TEST", true],
    ["  OPERATOR@Example.Test  ", true],
    ["someone.else@example.test", false],
    ["operator@example.com", false],
    ["operator@example.test.evil.example", false],
    ["", false],
  ])("operatorAccess(%o) is %s", async (email, expected) => {
    const api = createMockConsoleApi();
    expect(await api.operatorAccess(email)).toBe(expected);
  });

  it.each(tabs.map((tab) => tab.id))("tabContent(%s) has a heading and a detail", async (id) => {
    const api = createMockConsoleApi();
    const content = await api.tabContent(id);
    expect(content.heading.trim()).not.toBe("");
    expect(content.detail.trim()).not.toBe("");
  });

  it("lists saved items newest first", async () => {
    const api = createMockConsoleApi();
    expect(await api.listReferences()).toEqual([]);

    await api.saveReference({ note: "FICTIONAL idea one", useFor: [], idempotencyKey: "fictional-1" });
    await api.saveReference({ note: "FICTIONAL idea two", useFor: [], idempotencyKey: "fictional-2" });
    await api.saveReference({ note: "FICTIONAL idea three", useFor: [], idempotencyKey: "fictional-3" });

    expect((await api.listReferences()).map((item) => item.note)).toEqual([
      "FICTIONAL idea three",
      "FICTIONAL idea two",
      "FICTIONAL idea one",
    ]);
  });

  it("labels a link with its normalised address and keeps status new", async () => {
    const api = createMockConsoleApi();
    const item = await api.saveReference({
      url: "  EXAMPLE.test/flooring-guide  ",
      useFor: ["topic"],
      idempotencyKey: "fictional-link",
    });
    expect(item).toMatchObject({
      kind: "link",
      label: "https://example.test/flooring-guide",
      note: null,
      useFor: ["topic"],
      status: "new",
    });
  });

  it("labels a file with its name", async () => {
    const api = createMockConsoleApi();
    const item = await api.saveReference({
      file: fileOf("FICTIONAL-floor.jpg", "image/jpeg", 1024),
      useFor: ["style"],
      idempotencyKey: "fictional-file",
    });
    expect(item).toMatchObject({ kind: "image", label: "FICTIONAL-floor.jpg", note: null, status: "new" });
  });

  it("labels a note with its trimmed text", async () => {
    const api = createMockConsoleApi();
    const item = await api.saveReference({
      note: "  FICTIONAL idea: before/after of a bedroom floor  ",
      useFor: ["hook"],
      idempotencyKey: "fictional-note",
    });
    expect(item).toMatchObject({
      kind: "idea",
      label: "FICTIONAL idea: before/after of a bedroom floor",
      note: "FICTIONAL idea: before/after of a bedroom floor",
      status: "new",
    });
  });

  it("stores an empty note as null", async () => {
    const api = createMockConsoleApi();
    const item = await api.saveReference({
      file: fileOf("FICTIONAL-shot.png", "image/png", 512),
      note: "   ",
      useFor: [],
      idempotencyKey: "fictional-empty-note",
    });
    expect(item.note).toBeNull();
  });

  it("refuses an invalid draft with validateDraft's message and saves nothing", async () => {
    const api = createMockConsoleApi();
    const draft = { file: fileOf("fictional.pdf", "application/pdf", 10), useFor: [], idempotencyKey: "fictional-bad-file" };
    const problem = validateDraft(draft);
    expect(problem).not.toBeNull();
    await expect(api.saveReference(draft)).rejects.toThrow(problem!);
    expect(await api.listReferences()).toEqual([]);
  });

  it("refuses an empty draft and saves nothing", async () => {
    const api = createMockConsoleApi();
    await expect(api.saveReference({ useFor: [], idempotencyKey: "fictional-empty" })).rejects.toThrow();
    expect(await api.listReferences()).toEqual([]);
  });

  it("does not share saved items between two instances", async () => {
    const first = createMockConsoleApi();
    const second = createMockConsoleApi();
    await first.saveReference({ note: "FICTIONAL only in the first api", useFor: [], idempotencyKey: "fictional-1" });

    expect(await first.listReferences()).toHaveLength(1);
    expect(await second.listReferences()).toEqual([]);

    await second.saveReference({ note: "FICTIONAL only in the second api", useFor: [], idempotencyKey: "fictional-1" });
    expect((await second.listReferences()).map((item) => item.note)).toEqual(["FICTIONAL only in the second api"]);
    expect((await first.listReferences()).map((item) => item.note)).toEqual(["FICTIONAL only in the first api"]);
  });
});
