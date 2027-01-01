// T17 uses the real migrations in local Postgres. Every value is FICTIONAL.
// The CM14 test places copies of synthetic fixtures under a second tenant ID.
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const db = new PGlite();
const founder = "00000000-0000-4000-8000-000000000001";
const demoOperator = "00000000-0000-4000-8000-000000000002";
const publishAt = "2027-01-05T09:00:00Z";
const recordedAt = new Date(Date.now() + 60 * 60_000).toISOString();
const tables = ["content_brief", "content_items", "platform_connections", "post_metrics", "ad_proposals"] as const;
const budgetExpected = { metric: "FICTIONAL reach", value: 12, basis: "estimate" };

async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  return (await db.query<T>(sql, params)).rows[0];
}

async function asRole<T>(role: "anon" | "authenticated" | "service_role", run: () => Promise<T>) {
  await db.exec(`set local role ${role}`);
  try {
    return await run();
  } finally {
    await db.exec("reset role").catch(() => {});
  }
}

async function signedIn<T>(email: string, sub: string, run: () => Promise<T>) {
  await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ email, sub })]);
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
    await db.exec("rollback to savepoint denial; release savepoint denial");
  }
  expect(error).toMatchObject({ code });
}

interface Item {
  id: string;
  status: string;
  content_revision: number;
  approval_id: string | null;
  approved_by: string | null;
  approved_at: Date | null;
}
interface Approval {
  id: string;
  status: string;
  payload: { content_item_id?: string; ad_proposal_id?: string; gate?: number; content_revision?: number;
    content_hash: string; snapshot: Record<string, unknown> };
}
const content = (org = 0, request = crypto.randomUUID()) => one<Item>(
  `insert into content_items (org_id, request_id, calendar_date, platform, format, topic, caption,
      hashtags, alt_text, media_refs, publish_at)
    values ($1, $2, '2027-01-05', 'instagram', 'single image', 'FICTIONAL demo topic', 'FICTIONAL draft',
      '{fictional}', 'FICTIONAL image', '{fictional.jpg}', $3)
    on conflict (org_id, request_id) do nothing returning *`, [org, request, publishAt],
);
const item = (id: string) => one<Item>("select * from content_items where id = $1", [id]);

async function reviewed(org = 0) {
  const row = await content(org);
  await db.query("update content_items set status = 'drafted' where id = $1", [row.id]);
  return one<Item>("update content_items set status = 'reviewed' where id = $1 returning *", [row.id]);
}

const ask = (kind: "content_publish" | "ad_launch", id: string, request = crypto.randomUUID(), org = 0) =>
  asRole("service_role", () => one<Approval>(
    "select * from public.request_action_approval($1, $2, $3, $4, 'FICTIONAL CMO')",
    [org, request, kind, JSON.stringify({ [kind === "content_publish" ? "content_item_id" : "ad_proposal_id"]: id })],
  ));

const decide = (id: string, email = "fictional-founder@example.test", sub = founder) =>
  signedIn(email, sub, () => one<Approval>("select * from public.decide_approval($1, 'approved')", [id]));

const record = (id: string, request: string, link = "https://example.test/fictional-post", org = 0, time = recordedAt) =>
  asRole("service_role", () => one<{ result: { status: string; reason?: string } }>(
    "select public.record_content_publication($1, $2, $3, $4, $5, 'fictional-post') as result",
    [org, id, request, time, link],
  ));

const events = (key: string, org = 0) => db.query<{ result: string; input_ref: string }>(
  "select result, input_ref from events where org_id = $1 and idempotency_key = $2", [org, key],
);

const brief = (org = 0, request = crypto.randomUUID(), version = 1) => one<{ id: string }>(
  `insert into content_brief (org_id, request_id, version, shop_name, products)
    values ($1, $2, $3, 'FICTIONAL shop', '["FICTIONAL boards"]')
    on conflict (org_id, request_id) do nothing returning id`, [org, request, version],
);
const connection = (org: number, request: string, secret = "FICTIONAL_META_TOKEN") => one<{ id: string }>(
  `insert into platform_connections (org_id, request_id, platform, account_name, secret_name, status)
    values ($1, $2, 'instagram', 'FICTIONAL account', $3, 'disconnected')
    on conflict (org_id, request_id) do nothing returning id`, [org, request, secret],
);
const metrics = (org: number, id: string, request: string, source = "typed") => one<{ id: string }>(
  `insert into post_metrics (org_id, request_id, content_item_id, source, measured_at, reach)
    values ($1, $2, $3, $4, '2027-01-06T09:00:00Z', 20)
    on conflict (org_id, request_id) do nothing returning id`, [org, request, id, source],
);
const ad = (org: number, contentId: string, request = crypto.randomUUID(), budget = "12.34", days = 3) =>
  one<{ id: string; status: string; total_inr: string }>(
    `insert into ad_proposals (org_id, request_id, content_item_id, objective, audience, daily_budget_inr, days, expected)
      values ($1, $2, $3, 'FICTIONAL demo objective', 'FICTIONAL audience', $4, $5, $6)
      on conflict (org_id, request_id) do nothing returning id, status, total_inr::text`,
    [org, request, contentId, budget, days, JSON.stringify(budgetExpected)],
  );

beforeAll(async () => {
  const auth = `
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
  `;
  const files = ["20261218000000_business_schema.sql", "20261219000000_core_schema.sql",
    "20261219100000_founder_inbox.sql", "20261219200000_tool_layer.sql",
    "20261223050000_approval_queue.sql", "20261230100000_cmo_schema.sql"];
  const sql = await Promise.all(files.map(file => readFile(new URL(`./${file}`, import.meta.url), "utf8")));
  await db.exec([auth, ...sql].join("\n"));
  await db.query(`insert into operators (id, org_id, email, role) values
    ($1, 0, 'fictional-founder@example.test', 'founder'),
    ($2, 0, 'fictional-operator@example.test', 'operator')`, [founder, demoOperator]);
}, 30_000);

beforeEach(async () => { await db.exec("begin"); });
afterEach(async () => { await db.exec("rollback"); });
afterAll(async () => { await db.close(); });

describe("T17 CMO records", () => {
  it("CM8: blocks publication by the client, service and a direct write before gate 2", async () => {
    const row = await reviewed();
    const pending = await ask("content_publish", row.id);
    const publish = () => db.query("update content_items set status = 'published' where id = $1", [row.id]);

    await fails(() => signedIn("fictional-founder@example.test", founder, publish), "42501");
    await fails(() => asRole("service_role", publish), "42501");
    await fails(publish, "42501");
    await fails(() => asRole("service_role", () => db.query(
      "update content_items set status = 'approved', approval_id = $2 where id = $1", [row.id, pending.id],
    )), "42501");
    await fails(() => asRole("service_role", () => db.query(
      "update approvals set status = 'approved', decided_by = $2, decided_at = now() where id = $1", [pending.id, founder],
    )), "42501");
    await fails(() => asRole("service_role", () => db.query(
      `insert into content_items (org_id, calendar_date, platform, format, topic, status, published_at, publish_request_id)
      values (0, current_date, 'instagram', 'single image', 'FICTIONAL bypass attempt', 'published', now(), gen_random_uuid())`,
    )), "42501");
    expect(await item(row.id)).toMatchObject({ status: "reviewed", approval_id: null });
  });

  it("CM8: commits one refusal event for a replayed server publication request", async () => {
    const row = await reviewed();
    const request = crypto.randomUUID();
    const decision = { result: { status: "refused", reason: "approval_required" } };
    expect(await record(row.id, request)).toEqual(decision);
    expect(await record(row.id, request)).toEqual(decision);
    expect((await events("cmo:publish:" + request)).rows).toEqual([{
      result: "refused:approval_required", input_ref: expect.stringContaining(row.id),
    }]);
    expect(await item(row.id)).toMatchObject({ status: "reviewed" });
    await fails(() => record(row.id, request, "https://example.test/fictional-different"), "22023");
  });

  it("reuses T09 Founder decisions and records publication once", async () => {
    const row = await reviewed();
    const pending = await ask("content_publish", row.id);
    expect(pending).toMatchObject({ status: "pending", payload: { content_item_id: row.id, gate: 2,
      content_revision: row.content_revision, content_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
      snapshot: { caption: "FICTIONAL draft", hashtags: ["fictional"], alt_text: "FICTIONAL image",
        media_refs: ["fictional.jpg"], platform: "instagram" } } });
    await fails(() => decide(pending.id, "fictional-operator@example.test", demoOperator), "42501");
    await db.exec("set local timezone to 'Asia/Kolkata'");
    expect(await decide(pending.id)).toMatchObject({ status: "approved" });
    expect(await item(row.id)).toMatchObject({ status: "approved", approval_id: pending.id, approved_by: founder });
    expect(await ask("content_publish", row.id, pending.id)).toMatchObject({ status: "approved", payload: pending.payload });
    expect((await events("approval:" + pending.id + ":requested")).rows).toHaveLength(1);

    const earlier = new Date(Date.now() - 60 * 60_000).toISOString();
    expect(await record(row.id, crypto.randomUUID(), undefined, 0, earlier))
      .toEqual({ result: { status: "refused", reason: "publication_before_approval" } });
    await fails(() => db.query(
      "update content_items set status = 'published', published_at = $2, publish_request_id = gen_random_uuid() where id = $1",
      [row.id, earlier],
    ), "42501");

    const request = crypto.randomUUID();
    expect(await record(row.id, request)).toEqual({ result: { status: "published" } });
    expect(await record(row.id, request)).toEqual({ result: { status: "published" } });
    expect((await events("cmo:publish:" + request)).rows).toEqual([{
      result: "published", input_ref: expect.stringContaining(row.id),
    }]);
    expect(await item(row.id)).toMatchObject({
      status: "published", post_link: "https://example.test/fictional-post",
      platform_post_id: "fictional-post", publish_request_id: request,
    });
    await fails(() => db.query("update content_items set caption = 'FICTIONAL rewritten history' where id = $1", [row.id]), "42501");
    await db.query("update content_items set status = 'measured' where id = $1", [row.id]);
    await fails(() => db.query("update content_items set status = 'approved' where id = $1", [row.id]), "42501");
  });

  it("requires the approved item and refuses a wrong approval kind", async () => {
    const first = await reviewed();
    const other = await reviewed();
    const approval = await ask("content_publish", first.id);
    await decide(approval.id);
    const bind = (approvalId: string) => db.query("update content_items set status = 'approved', approval_id = $2 where id = $1",
      [other.id, approvalId]);
    await fails(() => asRole("service_role", () => bind(approval.id)), "42501");

    const generic = await asRole("service_role", () => one<Approval>(
      "select * from public.request_action_approval(0, gen_random_uuid(), 'bulk_edit', $1, 'FICTIONAL')",
      [JSON.stringify({ content_item_id: other.id, content_hash: approval.payload.content_hash })],
    ));
    await decide(generic.id);
    await fails(() => bind(generic.id), "42501");
    await fails(() => asRole("service_role", () => db.query(
      "insert into approvals (org_id, kind, payload, requested_by) values (0, 'content_publish', $1, 'FICTIONAL')",
      [JSON.stringify({ content_item_id: other.id, tool: "unrelated" })],
    )), "42501");
  });

  it.each([
    ["caption", "FICTIONAL new caption", "FICTIONAL draft"],
    ["hashtags", ["changed"], ["fictional"]],
    ["alt_text", "FICTIONAL new alt text", "FICTIONAL image"],
    ["media_refs", ["changed.jpg"], ["fictional.jpg"]],
    ["platform", "facebook", "instagram"],
    ["publish_at", "2027-01-05T10:00:00Z", publishAt],
  ])("CM16: editing %s invalidates approval even if the change is reverted", async (column, changed, original) => {
    const row = await reviewed();
    const stale = await ask("content_publish", row.id);
    await decide(stale.id);

    const edit = (value: string | string[]) => asRole("service_role", () => db.query(
      `update content_items set ${column} = $2 where id = $1`, [row.id, value],
    ));
    await edit(changed);
    expect(await item(row.id)).toMatchObject({ status: "reviewed", approval_id: null, approved_by: null,
      approved_at: null, content_revision: row.content_revision + 1 });
    expect(await record(row.id, crypto.randomUUID()))
      .toEqual({ result: { status: "refused", reason: "approval_required" } });
    await edit(original);
    await fails(() => asRole("service_role", () => db.query(
      "update content_items set status = 'approved', approval_id = $2 where id = $1", [row.id, stale.id],
    )), "42501");

    const fresh = await ask("content_publish", row.id);
    expect(fresh.payload.content_hash).toBe(stale.payload.content_hash);
    expect(fresh.payload.content_revision).toBe(row.content_revision + 2);
    await decide(fresh.id);
    expect(await record(row.id, crypto.randomUUID())).toEqual({ result: { status: "published" } });
  });

  it("rejects a stale pending snapshot in the Founder decision transaction", async () => {
    const row = await reviewed();
    const pending = await ask("content_publish", row.id);
    await db.query("update content_items set caption = 'FICTIONAL newer draft' where id = $1", [row.id]);
    await fails(() => decide(pending.id), "42501");
    expect(await one("select status from approvals where id = $1", [pending.id])).toEqual({ status: "pending" });
    expect(await item(row.id)).toMatchObject({ status: "reviewed", approval_id: null });
  });

  it("CM14: RLS isolates all five tables and clients cannot write them", async () => {
    const foreign = await reviewed(1);
    const local = await reviewed(0);
    await brief(1);
    await brief(0);
    await connection(1, crypto.randomUUID());
    await connection(0, crypto.randomUUID());
    await metrics(1, foreign.id, crypto.randomUUID());
    await metrics(0, local.id, crypto.randomUUID());
    await ad(1, foreign.id);
    await ad(0, local.id);

    for (const table of tables) {
      expect(await one(`select count(*)::int as count from ${table} where org_id = 1`)).toEqual({ count: 1 });
      await signedIn("fictional-operator@example.test", demoOperator, async () => {
        expect((await db.query(`select org_id from ${table}`)).rows).toEqual([{ org_id: 0 }]);
      });
      for (const org of [0, 1]) {
        await fails(() => signedIn("fictional-operator@example.test", demoOperator,
          () => db.query(`update ${table} set org_id = org_id where org_id = $1`, [org])), "42501");
      }
    }
    await fails(() => ask("content_publish", foreign.id, crypto.randomUUID(), 0), "42501");
    const localApproval = await ask("content_publish", local.id);
    await decide(localApproval.id);
    await fails(() => asRole("service_role", () => db.query(
      "update content_items set status = 'approved', approval_id = $2 where id = $1", [foreign.id, localApproval.id],
    )), "42501");
    expect(await record(foreign.id, crypto.randomUUID(), undefined, 0))
      .toEqual({ result: { status: "refused", reason: "item_unavailable" } });
  });

  it("creates and logs one row per request ID across the CMO records", async () => {
    const request = crypto.randomUUID();
    const created = await content(0, request);
    expect(await content(0, request)).toBeUndefined();
    await brief(0, request);
    expect(await brief(0, request)).toBeUndefined();
    await connection(0, request);
    expect(await connection(0, request)).toBeUndefined();
    await metrics(0, created.id, request);
    expect(await metrics(0, created.id, request)).toBeUndefined();
    await ad(0, created.id, request);
    expect(await ad(0, created.id, request)).toBeUndefined();

    for (const table of tables) {
      expect(await one(`select count(*)::int as count from ${table} where org_id = 0`)).toEqual({ count: 1 });
      expect((await events(`cmo:create:${table}:${request}`)).rows).toHaveLength(1);
    }
    await fails(() => metrics(0, created.id, crypto.randomUUID()), "23505");
    expect(await metrics(0, created.id, crypto.randomUUID(), "platform")).toBeDefined();
  });

  it("freezes published brief versions and requires plain secret names", async () => {
    const first = await brief();
    await asRole("service_role", () => db.query("update content_brief set status = 'published' where id = $1", [first.id]));
    await fails(() => asRole("service_role", () => db.query("update content_brief set tone = 'FICTIONAL changed' where id = $1",
      [first.id])), "42501");
    const second = await brief(0, crypto.randomUUID(), 2);
    expect(await one("select version, status from content_brief where id = $1", [second.id]))
      .toEqual({ version: 2, status: "draft" });
    await asRole("service_role", () => db.query("update content_brief set status = 'published' where id = $1", [second.id]));
    expect((await db.query("select version from content_brief where status = 'published' order by version desc")).rows)
      .toEqual([{ version: 2 }, { version: 1 }]);
    await fails(() => connection(0, crypto.randomUUID(), "fictional-token-with-spaces "), "23514");
  });

  it("requires exact Founder-approved rupees before an ad can launch", async () => {
    const row = await content();
    await fails(() => ad(0, row.id, crypto.randomUUID(), "-0.01"), "23514");
    await fails(() => ad(0, row.id, crypto.randomUUID(), "NaN"), "23514");
    await fails(() => ad(0, row.id, crypto.randomUUID(), "12.34", 0), "23514");
    const proposal = await ad(0, row.id);
    expect(proposal.total_inr).toBe("37.02");

    const status = (value: string) => asRole("service_role", () => db.query(
      "update ad_proposals set status = $2 where id = $1", [proposal.id, value],
    ));
    await fails(() => status("launched"), "42501");
    await status("proposed");
    const approved = await ask("ad_launch", proposal.id);
    expect(approved.payload).toMatchObject({ ad_proposal_id: proposal.id, snapshot: { total_inr: 37.02 } });
    await fails(() => status("approved_to_launch"), "42501");
    await fails(() => decide(approved.id, "fictional-operator@example.test", demoOperator), "42501");
    await decide(approved.id);
    expect(await one("select status, approval_id, total_inr::text from ad_proposals where id = $1", [proposal.id]))
      .toEqual({ status: "approved_to_launch", approval_id: approved.id, total_inr: "37.02" });
    await fails(() => db.query("update ad_proposals set daily_budget_inr = 20 where id = $1", [proposal.id]), "42501");
    await fails(() => db.query("update ad_proposals set actual_spend_inr = -1 where id = $1", [proposal.id]), "23514");
    await status("launched");
    await status("ended");
    await fails(() => status("proposed"), "42501");
  });

  it("allows only prescribed status steps and requires a reason for skipped or failed content", async () => {
    const row = await content();
    const status = (value: string) => asRole("service_role", () => db.query(
      "update content_items set status = $2 where id = $1", [row.id, value],
    ));
    await fails(() => status("reviewed"), "42501");
    await status("drafted");
    await fails(() => status("planned"), "42501");
    await fails(() => status("skipped"), "23514");
    await db.query("update content_items set status = 'failed', failure_reason = 'FICTIONAL failure' where id = $1", [row.id]);
    await fails(() => status("reviewed"), "42501");
  });
});
