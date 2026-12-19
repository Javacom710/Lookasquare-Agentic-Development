import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const phone = "+12025550123"; // FICTIONAL, reserved for examples
const coreTables = [
  "approvals", "tools", "agents", "agent_versions", "loop_runs",
  "feedback", "outcomes", "events", "usage", "caps",
];

async function signIn(email: string) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claims', $1, false)", [
    JSON.stringify({ email, sub: "00000000-0000-0000-0000-000000000001", role: "authenticated" }),
  ]);
}

// On error the role is left as is: fails() rolls back to its savepoint, which restores it.
async function asService<T>(fn: () => Promise<T>): Promise<T> {
  await db.exec("set role service_role");
  const result = await fn();
  await db.exec("reset role");
  return result;
}

// Runs a statement that must fail, inside a savepoint so the test transaction survives.
async function fails(run: () => Promise<unknown>, code: string | RegExp) {
  await db.exec("savepoint expected_failure");
  let error: unknown;
  try {
    await run();
  } catch (caught) {
    error = caught;
  }
  await db.exec("rollback to savepoint expected_failure");
  expect(error).toMatchObject({ code: typeof code === "string" ? code : expect.stringMatching(code) });
}

async function operator(orgId: number, email: string, role: "founder" | "operator") {
  return (await db.query<{ id: string }>(
    "insert into operators (org_id, email, role) values ($1, $2, $3) returning id", [orgId, email, role],
  )).rows[0].id;
}

async function approval(orgId: number, kind: string, payload: object, createdAt?: string) {
  const sql = createdAt
    ? "insert into approvals (org_id, kind, payload, requested_by, created_at) values ($1, $2, $3, 'FICTIONAL agent', $4) returning id"
    : "insert into approvals (org_id, kind, payload, requested_by) values ($1, $2, $3, 'FICTIONAL agent') returning id";
  const params = createdAt ? [orgId, kind, JSON.stringify(payload), createdAt] : [orgId, kind, JSON.stringify(payload)];
  return (await db.query<{ id: string }>(sql, params)).rows[0].id;
}

async function event(orgId: number, key: string) {
  return db.query(
    `insert into events (org_id, actor_kind, actor, tool, result, idempotency_key)
     values ($1, 'human', 'FICTIONAL operator', 'save_opportunity', 'saved', $2)
     on conflict (org_id, idempotency_key) do nothing returning id`, [orgId, key],
  );
}

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    grant usage on schema auth to authenticated;
    create function auth.jwt() returns jsonb language sql stable as
      'select nullif(current_setting(''request.jwt.claims'', true), '''')::jsonb';
    create function auth.uid() returns uuid language sql stable as
      'select (auth.jwt() ->> ''sub'')::uuid';
  `);
  for (const file of ["20261218000000_business_schema.sql", "20261219000000_core_schema.sql"]) {
    await db.exec(await readFile(new URL(`./${file}`, import.meta.url), "utf8"));
  }
}, 30_000);

afterEach(async () => {
  // events refuses TRUNCATE by design, so each test runs inside its own transaction.
  await db.exec("reset role");
});

afterAll(async () => {
  await db.close();
});

async function inTransaction(fn: () => Promise<void>) {
  await db.exec("begin");
  try {
    await fn();
  } finally {
    await db.exec("rollback");
  }
}

describe("core schema", () => {
  it("turns on RLS for every core table and seeds the caps", () => inTransaction(async () => {
    const rls = (await db.query<{ relname: string }>(
      "select relname from pg_class where relnamespace = 'public'::regnamespace and relrowsecurity",
    )).rows.map(({ relname }) => relname);
    for (const table of coreTables) expect(rls).toContain(table);
    expect((await db.query("select org_id, daily_inr::text, monthly_inr::text, max_tool_calls_per_task, max_retries_per_task, max_seconds_per_task from caps order by org_id")).rows)
      .toEqual([
        { org_id: 0, daily_inr: "0.00", monthly_inr: "0.00", max_tool_calls_per_task: 8, max_retries_per_task: 2, max_seconds_per_task: 20 },
        { org_id: 1, daily_inr: "50.00", monthly_inr: "500.00", max_tool_calls_per_task: 8, max_retries_per_task: 2, max_seconds_per_task: 20 },
      ]);
    await fails(() => db.query("update caps set max_tool_calls_per_task = 9 where org_id = 1"), "23514");
  }));

  it("T6: the same idempotency key twice in one org gives one event row", () => inTransaction(async () => {
    await asService(async () => {
      expect((await event(1, "FICTIONAL-tap-1")).rows).toHaveLength(1);
      expect((await event(1, "FICTIONAL-tap-1")).rows).toHaveLength(0);
      expect((await event(0, "FICTIONAL-tap-1")).rows).toHaveLength(1);
    });
    expect((await db.query("select org_id from events order by org_id")).rows).toEqual([{ org_id: 0 }, { org_id: 1 }]);
  }));

  it("T14: no role can update, delete or truncate events", () => inTransaction(async () => {
    await asService(() => event(1, "FICTIONAL-1"));
    for (const role of ["service_role", "authenticated", "anon"]) {
      for (const sql of ["update events set result = 'changed'", "delete from events", "truncate events"]) {
                await db.exec(`set role ${role}`);
        await fails(() => db.query(sql), "42501");
                await db.exec("reset role");
      }
    }
    // Even the table owner is stopped by the append-only triggers.
    for (const sql of ["update events set result = 'changed'", "delete from events", "truncate events cascade"]) {
            await fails(() => db.query(sql), "42501");
          }
    expect((await db.query("select result from events")).rows).toEqual([{ result: "saved" }]);
    await signIn("nobody@example.test");
    await fails(() => event(1, "FICTIONAL-2"), "42501");
  }));

  it("lets only a founder of the same org decide an approval", () => inTransaction(async () => {
    const shopOperator = await operator(1, "op@example.test", "operator");
    const demoFounder = await operator(0, "demo-founder@example.test", "founder");
    const shopFounder = await operator(1, "founder@example.test", "founder");
    const id = await approval(1, "bulk_edit", { records: 6 });
    expect((await db.query<{ hours: number }>(
      "select extract(epoch from expires_at - created_at)::int / 3600 as hours from approvals where id = $1", [id],
    )).rows).toEqual([{ hours: 24 }]);

    // An approval can't be born decided, so inserts can't skip the decision checks.
    await fails(() => asService(() => db.query(
      `insert into approvals (org_id, kind, payload, requested_by, status, decided_by, decided_at)
       values (1, 'bulk_edit', '{}', 'FICTIONAL agent', 'approved', $1, now())`, [shopOperator],
    )), "42501");

    for (const decider of [shopOperator, demoFounder]) {
            await fails(() => asService(() => db.query(
        "update approvals set status = 'approved', decided_by = $2, decided_at = now() where id = $1", [id, decider],
      )), /^(42501|23503)$/);
          }

    await asService(() => db.query(
      "update approvals set status = 'approved', decided_by = $2, decided_at = now() where id = $1", [id, shopFounder],
    ));
    await fails(() => asService(() => db.query(
      "update approvals set status = 'rejected' where id = $1", [id],
    )), "42501");

    // Clients can read their org's approvals but can't decide them directly.
    await signIn("founder@example.test");
    expect((await db.query("select status from approvals")).rows).toEqual([{ status: "approved" }]);
    await fails(() => db.query("update approvals set status = 'rejected'"), "42501");
  }));

  it("never approves an approval past its 24 hour window", () => inTransaction(async () => {
    const founder = await operator(1, "founder@example.test", "founder");
    const old = await approval(1, "contact_merge", { keep: "a", merge: "b" }, new Date(Date.now() - 25 * 3600_000).toISOString());
        await fails(() => asService(() => db.query(
      "update approvals set status = 'approved', decided_by = $2, decided_at = now() where id = $1", [old, founder],
    )), "42501");
        await asService(() => db.query("update approvals set status = 'expired' where id = $1", [old]));

    const fresh = await approval(1, "contact_merge", { keep: "c", merge: "d" });
    await fails(() => asService(() => db.query("update approvals set status = 'expired' where id = $1", [fresh])), "42501");
  }));

  it("T14: soft delete only through an approved soft_delete approval for that row", () => inTransaction(async () => {
    const founder = await operator(1, "founder@example.test", "founder");
    const contact = (await db.query<{ id: string }>(
      "insert into contacts (org_id, phone, name) values (1, $1, 'FICTIONAL Ravi') returning id", [phone],
    )).rows[0].id;
    const other = (await db.query<{ id: string }>(
      "insert into contacts (org_id, phone) values (1, '+12025550124') returning id",
    )).rows[0].id;
    const softDelete = (approvalId: string | null) => asService(() => db.query(
      "update contacts set deleted_at = now(), deleted_by = $2, delete_approval_id = $3 where id = $1",
      [contact, founder, approvalId],
    ));

    // No client or server role can hard-delete.
    for (const role of ["service_role", "authenticated"]) {
            await db.exec(`set role ${role}`);
      await fails(() => db.query("delete from contacts"), "42501");
      await fails(() => db.query("truncate contacts cascade"), "42501");
            await db.exec("reset role");
    }

    // A row can't be born soft-deleted.
    await fails(() => asService(() => db.query(
      "insert into contacts (org_id, phone, deleted_at, deleted_by) values (1, '+12025550125', now(), $1)", [founder],
    )), "42501");

    // Operators can't reach the soft-delete columns at all.
    await operator(1, "op@example.test", "operator");
    await signIn("op@example.test");
    await fails(() => db.query("update contacts set deleted_at = now()"), "42501");
    await db.exec("reset role");

    const pending = await approval(1, "soft_delete", { table: "contacts", record_id: contact });
    const wrongRow = await approval(1, "soft_delete", { table: "contacts", record_id: other });
    await asService(() => db.query(
      "update approvals set status = 'approved', decided_by = $2, decided_at = now() where id = $1", [wrongRow, founder],
    ));
    for (const id of [null, pending, wrongRow]) {
            await fails(() => softDelete(id), /^(42501|23514)$/);
          }

    await asService(() => db.query(
      "update approvals set status = 'approved', decided_by = $2, decided_at = now() where id = $1", [pending, founder],
    ));
    await softDelete(pending);
    expect((await db.query("select count(*)::int as n from contacts where deleted_at is not null")).rows).toEqual([{ n: 1 }]);
    await fails(() => asService(() => db.query("update contacts set deleted_at = null, deleted_by = null, delete_approval_id = null where id = $1", [contact])), "42501");
  }));

  it("T10: a version leaves draft only with a Founder approval and is frozen after", () => inTransaction(async () => {
    const founder = await operator(1, "founder@example.test", "founder");
    // Server code does all of this as service_role, so the test does too.
    await db.exec("set role service_role");
    const agent = (await db.query<{ id: string }>("insert into agents (org_id, name) values (1, 'Shop Desk') returning id")).rows[0].id;
    const version = (await db.query<{ id: string }>(
      `insert into agent_versions (org_id, agent_id, version, mandate, model, prompt_version)
       values (1, $1, 1, 'FICTIONAL mandate', 'model-a', 'p1') returning id`, [agent],
    )).rows[0].id;
    await fails(() => db.query(
      `insert into agent_versions (org_id, agent_id, version, mandate, model, prompt_version, status)
       values (1, $1, 2, 'FICTIONAL', 'model-a', 'p1', 'active')`, [agent],
    ), "42501");

    const pending = await approval(1, "agent_activation", { agent_version_id: version });
    await fails(() => db.query("update agent_versions set status = 'approved', approval_id = $2 where id = $1", [version, pending]), "42501");

    // An agent approval must name a real draft version of the same org.
    await fails(() => approval(1, "agent_version", { agent_version_id: "00000000-0000-4000-8000-0000000000ff" }), "42501");

    // An approval for another version can't release this one.
    const other = (await db.query<{ id: string }>(
      `insert into agent_versions (org_id, agent_id, version, mandate, model, prompt_version)
       values (1, $1, 2, 'FICTIONAL other', 'model-a', 'p1') returning id`, [agent],
    )).rows[0].id;
    const otherApproval = await approval(1, "agent_version", { agent_version_id: other });
    const decide = (id: string) => db.query(
      "update approvals set status = 'approved', decided_by = $2, decided_at = now() where id = $1", [id, founder],
    );
    await decide(otherApproval);
    await fails(() => db.query("update agent_versions set status = 'approved', approval_id = $2 where id = $1", [version, otherApproval]), "42501");

    // Content edited after the Founder approved it voids that approval, even in the same update.
    await decide(pending);
    await fails(() => db.query("update agent_versions set prompt_version = 'p2', status = 'approved', approval_id = $2 where id = $1", [version, pending]), "42501");
    await db.query("update agent_versions set prompt_version = 'p2' where id = $1", [version]);
    await fails(() => db.query("update agent_versions set status = 'approved', approval_id = $2 where id = $1", [version, pending]), "42501");

    // A fresh approval of the edited draft releases it.
    const fresh = await approval(1, "agent_version", { agent_version_id: version });
    await decide(fresh);
    await db.query("update agent_versions set status = 'approved', approval_id = $2 where id = $1", [version, fresh]);
    await db.query("update agent_versions set status = 'active' where id = $1", [version]);
    await fails(() => db.query("update agent_versions set prompt_version = 'p3' where id = $1", [version]), "42501");
    await fails(() => db.query("update agent_versions set status = 'draft' where id = $1", [version]), "42501");
  }));

  it("T12: the demo operator sees zero org 1 rows in every core table", () => inTransaction(async () => {
    await operator(0, "demo@example.test", "operator");
    const founder = await operator(1, "founder@example.test", "founder");
    const agent = (await db.query<{ id: string }>("insert into agents (org_id, name) values (1, 'Shop Desk') returning id")).rows[0].id;
    const version = (await db.query<{ id: string }>(
      `insert into agent_versions (org_id, agent_id, version, mandate, model, prompt_version)
       values (1, $1, 1, 'FICTIONAL', 'model-a', 'p1') returning id`, [agent],
    )).rows[0].id;
    const run = (await db.query<{ id: string }>(
      "insert into loop_runs (org_id, agent_version_id) values (1, $1) returning id", [version],
    )).rows[0].id;
    await db.query("insert into tools (org_id, name, access, tables) values (1, 'save_opportunity', 'write', '{opportunities}')");
    await approval(1, "bulk_edit", { records: 6 });
    await db.query("insert into feedback (org_id, loop_run_id, stage, before, after, given_by) values (1, $1, 8, '{}', '{}', $2)", [run, founder]);
    await db.query("insert into outcomes (org_id, loop_run_id, metric, value, source, measured_on) values (1, $1, 'edit_rate', 0.2, 'FICTIONAL', current_date)", [run]);
    const ev = (await asService(() => event(1, "FICTIONAL-org1"))).rows[0] as { id: string };
    await db.query("insert into usage (org_id, event_id, loop_run_id, model, tokens_in) values (1, $1, $2, 'model-a', 10)", [ev.id, run]);

    for (const table of coreTables) {
      expect((await db.query(`select count(*)::int as n from ${table} where org_id = 1`)).rows[0]).not.toEqual({ n: 0 });
    }
    await signIn("demo@example.test");
    for (const table of coreTables) {
      expect((await db.query(`select * from ${table} where org_id = 1`)).rows).toHaveLength(0);
    }
    expect((await db.query("select org_id from caps")).rows).toEqual([{ org_id: 0 }]);
    for (const table of coreTables) {
            await fails(() => db.query(`insert into ${table} (org_id) values (0)`), "42501");
          }
    // A demo row can never point at an org 1 row.
    await db.exec("reset role");
    await fails(() => db.query("insert into loop_runs (org_id, agent_version_id) values (0, $1)", [version]), "23503");
  }));

  it("blocks anonymous access to every core table", () => inTransaction(async () => {
    await db.exec("set role anon");
    for (const table of coreTables) {
      await fails(() => db.query(`select * from ${table}`), "42501");
    }
  }));
});
