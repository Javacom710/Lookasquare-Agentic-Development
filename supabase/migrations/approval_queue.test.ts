// T09 exercises the actual migrations through the caller roles. All fixtures
// are fictional and scoped to org 0. No hosted database or Auth service is used.
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const db = new PGlite();
const founder = "00000000-0000-4000-8000-0000000000f0";
const founderEmail = "fictional-founder@example.test";
const operatorEmail = "fictional-operator@example.test";
const requestedBy = "FICTIONAL Shop Desk";
const actionPayload = { records: ["fictional-1", "fictional-2"] };

type Approval = {
  id: string;
  org_id: number;
  kind: string;
  status: string;
  decided_by: string | null;
  decided_at: string | null;
  payload: { agent_version_id?: string; prompt_version?: string };
};

async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await db.query<T>(sql, params);
  return rows[0];
}

async function asRole<T>(role: "anon" | "authenticated" | "service_role", run: () => Promise<T>) {
  await db.exec(`set local role ${role}`);
  try {
    return await run();
  } finally {
    // A failed SQL command requires a savepoint rollback before RESET ROLE.
    await db.exec("reset role").catch(() => {});
  }
}

async function signedIn<T>(email: string, run: () => Promise<T>, sub: string | null = founder) {
  await db.query("select set_config('request.jwt.claims', $1, true)", [
    JSON.stringify({ sub, email, user_metadata: { role: "founder", email: founderEmail } }),
  ]);
  return asRole("authenticated", run);
}

async function fails(run: () => Promise<unknown>, code: string) {
  await db.exec("savepoint denial");
  let error: unknown;
  try {
    await run();
  } catch (caught) {
    error = caught;
  } finally {
    await db.exec("rollback to savepoint denial");
    await db.exec("release savepoint denial");
  }
  expect(error).toMatchObject({ code });
}

const newAgent = async () => (await one<{ id: string }>(
  "insert into agents (org_id, name) values (0, 'FICTIONAL Shop Desk') returning id",
)).id;

const requestVersion = (agent: string, prompt: string, requestId = crypto.randomUUID(), orgId = 0) =>
  asRole("service_role", () => one<Approval>(
    "select * from public.request_agent_version($1, $2, $3, $4, $5, $6, $7, $8, $9)",
    [orgId, agent, requestId, requestedBy, "FICTIONAL mandate", ["parse_enquiry", "bulk_edit"],
      "fictional-model", "{}", prompt],
  ));

const requestAction = (requestId = crypto.randomUUID(), payload: object = actionPayload) =>
  asRole("service_role", () => one<Approval>(
    "select * from public.request_action_approval(0, $1, 'bulk_edit', $2, $3)",
    [requestId, JSON.stringify(payload), requestedBy],
  ));

const decision = (id: string, status = "approved") =>
  one<Approval>("select * from public.decide_approval($1, $2)", [id, status]);

const decide = (id: string, status = "approved") => signedIn(founderEmail, () => decision(id, status));

const versions = async (agent: string) => (await db.query(
  "select version, status, prompt_version from agent_versions where agent_id = $1 order by version", [agent],
)).rows;

const audit = async () => (await db.query<{ result: string }>(
  "select result from events where tool = 'approval_queue' order by result",
)).rows.map(row => row.result);

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    grant usage on schema auth to authenticated, service_role;
    create function auth.jwt() returns jsonb language sql stable as
      'select nullif(current_setting(''request.jwt.claims'', true), '''')::jsonb';
    create function auth.uid() returns uuid language sql stable as
      'select (auth.jwt() ->> ''sub'')::uuid';
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  `);
  for (const file of [
    "20261218000000_business_schema.sql",
    "20261219000000_core_schema.sql",
    "20261219200000_tool_layer.sql",
    "20261223050000_approval_queue.sql",
  ]) {
    await db.exec(await readFile(new URL(`./${file}`, import.meta.url), "utf8"));
  }
  await db.query(
    "insert into operators (id, org_id, email, role) values ($1, 0, $2, 'founder')",
    [founder, founderEmail],
  );
  await db.query("insert into operators (org_id, email, role) values (0, $1, 'operator')", [operatorEmail]);
}, 30_000);

beforeEach(async () => { await db.exec("begin"); });
afterEach(async () => { await db.exec("rollback"); });
afterAll(async () => { await db.close(); });

describe("T09 approval queue and version workflow", () => {
  it("T10: creates a changed prompt as draft and switches the active version on Founder approval", async () => {
    const agent = await newAgent();
    const first = await requestVersion(agent, "fictional-p1");
    expect(first.kind).toBe("agent_activation");
    await decide(first.id);
    const second = await requestVersion(agent, "fictional-p2");

    expect(second).toMatchObject({
      kind: "agent_version", status: "pending", payload: {
        agent_id: agent, agent_version_id: expect.any(String), version: 2, prompt_version: "fictional-p2",
        model: "fictional-model", allowed_tools: ["parse_enquiry", "bulk_edit"],
      },
    });
    expect(await versions(agent)).toEqual([
      { version: 1, status: "active", prompt_version: "fictional-p1" },
      { version: 2, status: "draft", prompt_version: "fictional-p2" },
    ]);
    const inbox = await signedIn(founderEmail, () => db.query("select id, payload from public.pending_approvals()"));
    expect(inbox.rows).toEqual([{ id: second.id, payload: second.payload }]);

    expect(await decide(second.id)).toMatchObject({ status: "approved", decided_by: founder });
    expect(await versions(agent)).toEqual([
      { version: 1, status: "paused", prompt_version: "fictional-p1" },
      { version: 2, status: "active", prompt_version: "fictional-p2" },
    ]);
    expect(await decide(second.id)).toMatchObject({ status: "approved", decided_by: founder });
    expect(await audit()).toEqual(["active", "active", "approved", "approved", "requested", "requested"]);
  });

  it("requires the allow-listed Founder JWT and keeps client table writes closed", async () => {
    const request = await requestAction();
    await fails(() => asRole("anon", () => decision(request.id)), "42501");
    await fails(() => asRole("service_role", () => decision(request.id)), "42501");
    await fails(() => signedIn(operatorEmail, () => decision(request.id)), "42501");
    await fails(() => signedIn("fictional-unlisted@example.test", () => decision(request.id)), "42501");
    await fails(() => signedIn(founderEmail, () => decision(request.id), null), "42501");
    await fails(() => signedIn(founderEmail, () => db.exec("update approvals set status = 'approved'")), "42501");
    await fails(() => signedIn(founderEmail, () => one(
      "select * from public.request_action_approval(0, gen_random_uuid(), 'bulk_edit', '{}', 'FICTIONAL')",
    )), "42501");
    expect(await decide(request.id)).toMatchObject({ status: "approved", decided_by: founder });
  });

  it("does not allow a server request to attach a draft to an agent outside its organization", async () => {
    const agent = await newAgent();
    await fails(() => requestVersion(agent, "fictional-p1", crypto.randomUUID(), 1), "42501");
    expect(await versions(agent)).toEqual([]);
  });

  it("keeps the active version and records no activation when a change is rejected", async () => {
    const agent = await newAgent();
    const first = await requestVersion(agent, "fictional-p1");
    await decide(first.id);
    const second = await requestVersion(agent, "fictional-p2");

    expect(await decide(second.id, "rejected")).toMatchObject({ status: "rejected", decided_by: founder });
    expect(await decide(second.id, "rejected")).toMatchObject({ status: "rejected" });
    await fails(() => decide(second.id), "55000");
    expect(await versions(agent)).toMatchObject([{ status: "active" }, { status: "draft" }]);
    expect(await audit()).toEqual(["active", "approved", "rejected", "requested", "requested"]);
  });

  it("can activate a still-pending approval created before the queue RPCs", async () => {
    const agent = await newAgent();
    const draft = await one<{ id: string }>(
      `insert into agent_versions (org_id, agent_id, version, mandate, model, prompt_version)
       values (0, $1, 1, 'FICTIONAL mandate', 'fictional-model', 'fictional-legacy')
       returning id`, [agent],
    );
    const legacy = await one<{ id: string }>(
      `insert into approvals (org_id, kind, payload, requested_by)
       values (0, 'agent_activation', jsonb_build_object('agent_version_id', $1::uuid), 'FICTIONAL')
       returning id`, [draft.id],
    );

    expect(await decide(legacy.id)).toMatchObject({ status: "approved", decided_by: founder });
    expect(await versions(agent)).toMatchObject([{ status: "active", prompt_version: "fictional-legacy" }]);
  });

  it("does not approve a draft whose content changed after it entered the queue", async () => {
    const agent = await newAgent();
    await decide((await requestVersion(agent, "fictional-p1")).id);
    const second = await requestVersion(agent, "fictional-p2");
    await db.query("update agent_versions set prompt_version = 'fictional-changed' where id = $1",
      [second.payload.agent_version_id]);

    await fails(() => decide(second.id), "42501");
    expect(await one("select status from approvals where id = $1", [second.id])).toEqual({ status: "pending" });
    expect(await versions(agent)).toMatchObject([{ status: "active" }, { status: "draft" }]);
  });

  it("prevents a late decision from replacing a newer active version", async () => {
    const agent = await newAgent();
    const old = await requestVersion(agent, "fictional-p1");
    const newer = await requestVersion(agent, "fictional-p2");
    await decide(newer.id);

    await fails(() => decide(old.id), "55000");
    expect(await versions(agent)).toMatchObject([{ status: "draft" }, { status: "active" }]);
  });

  it("reuses requests with the same ID and refuses different content for that ID", async () => {
    const agent = await newAgent();
    const first = await requestVersion(agent, "fictional-p1");
    expect(await requestVersion(agent, "fictional-p1", first.id)).toMatchObject({ payload: first.payload });
    await fails(() => requestVersion(agent, "fictional-p2", first.id), "22023");

    const action = await requestAction();
    expect(await requestAction(action.id)).toMatchObject({ payload: action.payload });
    await fails(() => requestAction(action.id, { records: ["fictional-other"] }), "22023");
    expect(await versions(agent)).toHaveLength(1);
    expect(await audit()).toEqual(["requested", "requested"]);
  });

  it("expires after 24 hours even inside a transaction that started before the deadline", async () => {
    const old = await one<{ id: string; duration: number }>(
      `insert into approvals (org_id, kind, payload, requested_by, created_at)
       values (0, 'bulk_edit', '{}', 'FICTIONAL', statement_timestamp() - interval '24 hours'
               + interval '50 milliseconds')
       returning id, extract(epoch from expires_at - created_at)::int as duration`,
    );
    expect(old.duration).toBe(86_400);
    await db.exec("select pg_sleep(0.1)");
    const inbox = await signedIn(founderEmail, () => db.query("select id from public.pending_approvals()"));
    expect(inbox.rows).toEqual([]);

    expect(await decide(old.id)).toMatchObject({ status: "expired", decided_by: null, decided_at: null });
    expect(await decide(old.id)).toMatchObject({ status: "expired" });
    expect(await audit()).toEqual(["expired"]);
  });

  it("lets the service sweep expired approvals once while leaving recent ones in the queue", async () => {
    const recent = await requestAction();
    const old = await one<{ id: string }>(
      `insert into approvals (org_id, kind, payload, requested_by, created_at)
       values (0, 'soft_delete', '{}', 'FICTIONAL', statement_timestamp() - interval '25 hours')
       returning id`,
    );
    const sweep = () => one<{ count: number }>("select public.expire_approvals(0) as count");
    await fails(() => signedIn(founderEmail, sweep), "42501");
    expect(await asRole("service_role", sweep)).toEqual({ count: 1 });
    expect(await asRole("service_role", sweep)).toEqual({ count: 0 });
    expect(await one("select status from approvals where id = $1", [old.id])).toEqual({ status: "expired" });
    const inbox = await signedIn(founderEmail, () => db.query("select id from public.pending_approvals()"));
    expect(inbox.rows).toEqual([{ id: recent.id }]);
    expect(await audit()).toEqual(["expired", "requested"]);
  });

  it("passes an approved action to the existing T04 gate with its exact run and input binding", async () => {
    const agent = await newAgent();
    const starting = await requestVersion(agent, "fictional-p1");
    await decide(starting.id);
    const run = await one<{ id: string }>(
      "insert into loop_runs (org_id, agent_version_id) values (0, $1) returning id",
      [starting.payload.agent_version_id],
    );
    await db.exec("insert into tools (org_id, name, access, needs_approval) values (0, 'bulk_edit', 'write', true)");
    const hash = "a".repeat(64);
    const action = await requestAction(crypto.randomUUID(), { ...actionPayload,
      loop_run_id: run.id, tool: "bulk_edit", input_hash: hash });
    const attempt = (id: string, inputHash = hash) => asRole("service_role", () => one(
      "select public.tool_call_begin(0, $1, 'bulk_edit', $2, $3, false, 0, 0, $4) as result",
      [run.id, id, inputHash, action.id],
    ));

    expect(await attempt("fictional-pending")).toMatchObject({ result: { reason: "approval_invalid" } });
    await decide(action.id);
    expect(await attempt("fictional-wrong", "b".repeat(64))).toMatchObject({ result: { reason: "approval_invalid" } });
    expect(await attempt("fictional-approved")).toMatchObject({ result: { decision: "allow" } });
    expect(await attempt("fictional-reuse")).toMatchObject({ result: { reason: "approval_invalid" } });
  });
});
