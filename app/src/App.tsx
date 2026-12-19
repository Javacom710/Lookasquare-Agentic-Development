import { createClient, type Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { tabs, type ConsoleApi, type Tab } from "./api/console";
import { mockConsoleApi } from "./api/mock";
import { takeSharedItem, type SharedItem } from "./inbox";
import { InboxButton } from "./InboxSheet";
import { readConfig } from "./systemCheck";
import { SystemCheck } from "./SystemCheckScreen";

const config = readConfig(import.meta.env);
const supabase = config
  ? createClient(config.supabaseUrl, config.publishableKey, { auth: { flowType: "pkce" } })
  : null;

function readRoute(): Tab | "system-check" {
  const hash = window.location.hash.slice(1);
  if (hash === "system-check") return hash;
  if (hash === "inbox") return "desk";
  return tabs.find(({ id }) => id === hash)?.id ?? "desk";
}

function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const update = () => setRoute(readRoute());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return route;
}

function TabScreen({ tab, api }: { tab: Tab; api: ConsoleApi }) {
  const [content, setContent] = useState<Awaited<ReturnType<ConsoleApi["tabContent"]>>>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void api.tabContent(tab).then(
      (value) => { if (active) setContent(value); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [tab, api]);

  return (
    <section aria-labelledby="current-tab">
      <div className="page-title">
        <h2 id="current-tab">{tabs.find(({ id }) => id === tab)?.label}</h2>
        <span className="demo-label">Mock data</span>
      </div>
      <div className="card empty-state">
        {content ? (
          <>
            <h3>{content.heading}</h3>
            <p className="muted">{content.detail}</p>
          </>
        ) : failed ? <p role="alert">Could not load this screen.</p> : <p role="status">Loading…</p>}
      </div>
    </section>
  );
}

/**
 * Reads a waiting "Share to Swarm" item once. It checks the share cache on every
 * signed-in start, not only when the share URL is present, so a share made while
 * signed out survives the Google sign-in redirect. A replayed effect (StrictMode)
 * can't lose it: a read that finds nothing never clears one that found it.
 */
function useSharedItem(enabled: boolean) {
  const [shared, setShared] = useState<SharedItem | null>(null);
  useEffect(() => {
    // Only an allowed account takes the share; a blocked or failed check leaves it
    // waiting for the right account.
    if (!enabled) return;
    const params = new URLSearchParams(window.location.search);
    if (params.has("share-target")) window.history.replaceState(null, "", `${window.location.pathname}#desk`);
    if (!("caches" in window)) return;
    void takeSharedItem(window.caches).then((item) => { if (item) setShared(item); }, () => {});
  }, [enabled]);
  return [shared, () => setShared(null)] as const;
}

export function ConsoleSession({
  email, route, onSignOut, busy, api = mockConsoleApi,
}: {
  email: string;
  route: Tab;
  onSignOut: () => void;
  busy: boolean;
  api?: ConsoleApi;
}) {
  const [access, setAccess] = useState<"checking" | "allowed" | "blocked" | "error">("checking");
  const [shared, clearShared] = useSharedItem(access === "allowed");

  useEffect(() => {
    let active = true;
    void api.operatorAccess(email).then(
      (allowed) => { if (active) setAccess(allowed ? "allowed" : "blocked"); },
      () => { if (active) setAccess("error"); },
    );
    return () => { active = false; };
  }, [email, api]);

  if (access === "checking") return <p role="status">Checking account access…</p>;

  if (access !== "allowed") {
    return (
      <section className="card session-card">
        <h2>{access === "blocked" ? "Account blocked" : "Could not check account access"}</h2>
        <p className="muted">
          {access === "blocked"
            ? `${email || "This Google account"} is outside the mock operator allow-list.`
            : "Sign out and try again."}
        </p>
        <button onClick={onSignOut} disabled={busy}>Sign out</button>
      </section>
    );
  }

  return (
    <>
      <TabScreen key={route} tab={route} api={api} />
      <button className="secondary" onClick={onSignOut} disabled={busy}>Sign out</button>
      <InboxButton api={api} shared={shared} onSharedUsed={clearShared} />
      <nav className="tab-bar" aria-label="Console">
        {tabs.map(({ id, label }) => (
          <a key={id} href={`#${id}`} aria-current={route === id ? "page" : undefined}>{label}</a>
        ))}
      </nav>
    </>
  );
}

export function App() {
  const route = useRoute();
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, current) => setSession(current));
    return () => data.subscription.unsubscribe();
  }, []);

  async function changeSession(action: "signIn" | "signOut") {
    if (!supabase) return;
    setBusy(true);
    setError(null);
    try {
      const { error: authError } = action === "signIn"
        ? await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: new URL("/", window.location.origin).href },
        })
        : await supabase.auth.signOut({ scope: "local" });
      if (authError) throw authError;
    } catch {
      setError(action === "signIn" ? "Google sign-in could not start. Try again." : "Sign-out failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="wrap">
      <header className="app-header">
        <h1>Swarm Console</h1>
        {route === "system-check"
          ? <a href="#desk">Console</a>
          : <a href="#system-check">System check</a>}
      </header>
      {error && <p className="err" role="alert">{error}</p>}
      {route === "system-check" ? <SystemCheck cfg={config} /> : session === undefined ? (
        <p role="status">Checking sign-in…</p>
      ) : session ? (
        <ConsoleSession
          key={`${session.user.id}:${session.user.email ?? ""}`}
          email={session.user.email ?? ""}
          route={route}
          onSignOut={() => void changeSession("signOut")}
          busy={busy}
        />
      ) : (
        <section className="card session-card">
          <h2>Sign in</h2>
          {config ? (
            <button disabled={busy} onClick={() => void changeSession("signIn")}>Continue with Google</button>
          ) : <p className="muted">Sign-in is unavailable until Supabase is configured.</p>}
        </section>
      )}
    </main>
  );
}
