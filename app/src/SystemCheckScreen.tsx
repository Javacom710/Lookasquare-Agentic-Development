import { useEffect, useState } from "react";
import { fetchStatus, type ConsoleConfig, type SystemStatus } from "./systemCheck";

export function SystemCheck({ cfg }: { cfg: ConsoleConfig | null }) {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(ping: boolean) {
    if (!cfg) return;
    setBusy(true);
    setError(null);
    try {
      setStatus(await fetchStatus(cfg, ping));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reach the backend");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void load(false);
  }, []);

  return (
    <section aria-labelledby="system-check">
      <h2 id="system-check">System check</h2>
      <p className="muted">Demo data only</p>

      {!cfg && <p className="card">Not connected yet — the deploy fills in the backend address.</p>}

      {cfg && (
        <section className="card">
          <h3>Services</h3>
          {status ? (
            <ul>
              {Object.entries(status.secrets).map(([name, ok]) => (
                <li key={name}>
                  {ok ? "✅" : "⬜"} {name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{busy ? "Checking…" : "No answer yet."}</p>
          )}
          <button disabled={busy} onClick={() => void load(true)}>
            Test the AI (fictional prompt)
          </button>
          {status?.ping && (
            <p>
              {status.ping.ok
                ? `✅ ${status.ping.provider} · ${status.ping.model} · ${status.ping.ms} ms`
                : `❌ ${status.ping.error}`}
            </p>
          )}
          {error && <p className="err">{error}</p>}
          {status && <p className="muted small">{status.policy}</p>}
        </section>
      )}
    </section>
  );
}
