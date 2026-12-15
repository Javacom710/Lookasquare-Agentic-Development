import { describe, expect, it } from "vitest";
import { readConfig } from "./systemCheck";

describe("console config", () => {
  it("accepts a Supabase project URL and key", () => {
    expect(readConfig({ VITE_SUPABASE_URL: "https://abcd1234.supabase.co/", VITE_SUPABASE_PUBLISHABLE_KEY: "pk" }))
      .toEqual({ supabaseUrl: "https://abcd1234.supabase.co", publishableKey: "pk" });
  });

  it("returns null when not configured", () => {
    expect(readConfig({})).toBeNull();
  });

  it("rejects a non-Supabase URL", () => {
    expect(readConfig({ VITE_SUPABASE_URL: "https://evil.example.com", VITE_SUPABASE_PUBLISHABLE_KEY: "pk" })).toBeNull();
  });
});
