// Model routing policy for the swarm. Pure TypeScript (no Deno or Node APIs) so it
// runs in Supabase Edge Functions and in the Node test runner alike.
//
// Owner rules (Himmy, 15 Dec 2026):
// - The Gemini API key stays on the free tier with no billing. Google may use free-tier
//   inputs to improve its products, so Gemini only ever sees FICTIONAL (demo org) data.
// - Real customer data (any org other than the demo org) goes only to a provider that
//   does not train on or store inputs: DeepInfra with an open-weight model.
// - If no allowed provider is configured, the call is refused. There is no fallback
//   that relaxes these rules.

export type DataClass = "fictional" | "real";
export type Provider = "gemini" | "deepinfra";

export interface ProviderAvailability {
  gemini: boolean;
  deepinfra: boolean;
}

export class RouteRefused extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RouteRefused";
  }
}

/** Providers allowed for each data class, in order of preference. */
export const ALLOWED: Record<DataClass, readonly Provider[]> = {
  fictional: ["gemini", "deepinfra"],
  real: ["deepinfra"],
};

/** The demo org holds fictional data only (SPEC-01 §2-A1). */
export const DEMO_ORG_ID = 0;

export function dataClassForOrg(orgId: number): DataClass {
  if (!Number.isInteger(orgId) || orgId < 0) {
    throw new RouteRefused(`Unknown org id: ${orgId}`);
  }
  return orgId === DEMO_ORG_ID ? "fictional" : "real";
}

export function chooseProvider(
  dataClass: DataClass,
  available: ProviderAvailability,
): Provider {
  const allowed = ALLOWED[dataClass];
  if (!allowed) throw new RouteRefused(`Unknown data class: ${String(dataClass)}`);
  for (const provider of allowed) {
    if (available[provider]) return provider;
  }
  throw new RouteRefused(
    dataClass === "real"
      ? "Real customer data needs DEEPINFRA_API_KEY; Gemini (free tier) is never used for it."
      : "No model provider is configured (set GEMINI_API_KEY or DEEPINFRA_API_KEY).",
  );
}
