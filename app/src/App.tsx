import { useEffect, useState } from "react";
import { fetchStatus, readConfig, type SystemStatus } from "./systemCheck";

const cfg = readConfig(import.meta.env as Record<string, string | undefined>);

export function App() {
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
    <main className="wrap">
      <header>
        <h1>Swarm Console</h1>
        <p className="muted">System check · demo data only</p>
      </header>

      {!cfg && <p className="card">Not connected yet — the deploy fills in the backend address.</p>}

      {cfg && (
        <section className="card">
          <h2>Services</h2>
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
    </main>
  );
}
