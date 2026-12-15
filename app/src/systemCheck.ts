// Talks to the system-check Edge Function. URL and publishable key are public by design
// and are built in at deploy time; nothing secret ever reaches the browser.
export interface SystemStatus {
  secrets: Record<string, boolean>;
  models: Record<string, string>;
  policy: string;
  ping?: { ok: boolean; provider?: string; model?: string; reply?: string; ms?: number; error?: string };
}

export interface ConsoleConfig {
  supabaseUrl: string;
  publishableKey: string;
}

export function readConfig(env: Record<string, string | undefined>): ConsoleConfig | null {
  const supabaseUrl = env.VITE_SUPABASE_URL?.trim();
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!supabaseUrl || !publishableKey) return null;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(supabaseUrl)) return null;
  return { supabaseUrl: supabaseUrl.replace(/\/$/, ""), publishableKey };
}

export async function fetchStatus(cfg: ConsoleConfig, ping: boolean): Promise<SystemStatus> {
  const res = await fetch(`${cfg.supabaseUrl}/functions/v1/system-check`, {
    method: ping ? "POST" : "GET",
    headers: {
      apikey: cfg.publishableKey,
      authorization: `Bearer ${cfg.publishableKey}`,
      "content-type": "application/json",
    },
    body: ping ? JSON.stringify({ ping: true }) : undefined,
  });
  return (await res.json()) as SystemStatus;
}
