import { describe, expect, it } from "vitest";
import { chooseProvider, dataClassForOrg, RouteRefused } from "./modelRoute.ts";

describe("model routing policy", () => {
  it("sends fictional data to Gemini when it is configured", () => {
    expect(chooseProvider("fictional", { gemini: true, deepinfra: true })).toBe("gemini");
  });

  it("falls back to DeepInfra for fictional data when Gemini is missing", () => {
    expect(chooseProvider("fictional", { gemini: false, deepinfra: true })).toBe("deepinfra");
  });

  it("never sends real data to Gemini, even when it is the only key set", () => {
    expect(() => chooseProvider("real", { gemini: true, deepinfra: false })).toThrow(RouteRefused);
  });

  it("sends real data to DeepInfra", () => {
    expect(chooseProvider("real", { gemini: true, deepinfra: true })).toBe("deepinfra");
  });

  it("refuses when nothing is configured", () => {
    expect(() => chooseProvider("fictional", { gemini: false, deepinfra: false })).toThrow(RouteRefused);
  });

  it("treats only org 0 as fictional", () => {
    expect(dataClassForOrg(0)).toBe("fictional");
    expect(dataClassForOrg(1)).toBe("real");
    expect(() => dataClassForOrg(-1)).toThrow(RouteRefused);
    expect(() => dataClassForOrg(1.5)).toThrow(RouteRefused);
  });
});
