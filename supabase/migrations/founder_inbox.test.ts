import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const operatorId = "00000000-0000-4000-8000-0000000000a1"; // FICTIONAL

async function signIn(email: string) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claims', $1, false)", [
    JSON.stringify({ email, sub: operatorId, role: "authenticated" }),
  ]);
}

async function fails(run: () => Promise<unknown>, code: string) {
  await db.exec("savepoint expected_failure");
  let error: unknown;
  try {
    await run();
  } catch (caught) {
    error = caught;
  }
  await db.exec("rollback to savepoint expected_failure");
  expect(error).toMatchObject({ code });
}

async function inTransaction(fn: () => Promise<void>) {
  await db.exec("begin");
  try {
    await fn();
  } finally {
    await db.exec("rollback");
    await db.exec("reset role");
  }
}

const save = (orgId: number, key: string, kind = "link", url: string | null = "https://example.test/FICTIONAL-reel") =>
  db.query<{ id: string }>(
    `insert into reference_items (org_id, kind, url, note, use_for, idempotency_key)
     values ($1, $2, $3, 'FICTIONAL note', '{style}', $4)
     on conflict (org_id, idempotency_key) do nothing returning id`, [orgId, kind, url, key],
  );

beforeAll(async () => {
  // Minimal Supabase Auth and Storage contract; Postgres runs the real policies.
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
    create schema storage;
    grant usage on schema storage to authenticated;
    create table storage.buckets (
      id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (
      id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
    alter table storage.objects enable row level security;
    grant select, insert on storage.objects to authenticated;
    create function storage.foldername(name text) returns text[] language sql immutable as
      'select (string_to_array(name, ''/''))[1:array_length(string_to_array(name, ''/''), 1) - 1]';
  `);
  for (const file of [
    "20261218000000_business_schema.sql", "20261219000000_core_schema.sql", "20261219100000_founder_inbox.sql",
  ]) {
    await db.exec(await readFile(new URL(`./${file}`, import.meta.url), "utf8"));
  }
  await db.exec(`
    insert into operators (id, org_id, email, role) values
      ('${operatorId}', 1, 'founder@example.test', 'founder'),
      ('00000000-0000-4000-8000-0000000000a0', 0, 'demo@example.test', 'operator');
  `);
}, 30_000);

afterAll(async () => {
  await db.close();
});

describe("Founder Inbox capture (T22 part A)", () => {
  it("saves once on a double tap and logs one event", () => inTransaction(async () => {
    await signIn("founder@example.test");
    expect((await save(1, "FICTIONAL-tap-1")).rows).toHaveLength(1);
    expect((await save(1, "FICTIONAL-tap-1")).rows).toHaveLength(0);
    expect((await db.query("select status, created_by from reference_items")).rows)
      .toEqual([{ status: "new", created_by: operatorId }]);
    expect((await db.query("select tool, idempotency_key from events")).rows)
      .toEqual([{ tool: "save_reference", idempotency_key: "reference:save:FICTIONAL-tap-1" }]);
  }));

  it("lets the operator archive (logged) but not edit, process or delete a reference", () => inTransaction(async () => {
    await signIn("founder@example.test");
    const { id } = (await save(1, "FICTIONAL-2")).rows[0];
    await fails(() => db.query("update reference_items set note = 'changed' where id = $1", [id]), "42501");
    await fails(() => db.query("update reference_items set status = 'processed' where id = $1", [id]), "42501");
    await fails(() => db.query("delete from reference_items where id = $1", [id]), "42501");
    await fails(() => db.query(
      "insert into reference_items (org_id, kind, url, status, idempotency_key) values (1, 'link', 'https://example.test/x', 'processed', 'k')",
    ), "42501");
    await db.query("update reference_items set status = 'archived' where id = $1", [id]);
    expect((await db.query("select tool from events order by occurred_at, tool")).rows.map((r: any) => r.tool).sort())
      .toEqual(["archive_reference", "save_reference"]);
    await fails(() => db.query("update reference_items set status = 'new' where id = $1", [id]), "42501");
  }));

  it("checks each kind carries what it needs", () => inTransaction(async () => {
    await signIn("founder@example.test");
    await fails(() => save(1, "a", "link", null), "23514");
    await fails(() => save(1, "b", "image", null), "23514");
    await fails(() => save(1, "c", "link", "javascript:alert(1)"), "23514");
    await fails(() => db.query(
      "insert into reference_items (org_id, kind, storage_path, idempotency_key) values (1, 'image', '0/FICTIONAL.jpg', 'd')",
    ), "23514");
    await db.query(
      "insert into reference_items (org_id, kind, storage_path, idempotency_key) values (1, 'image', '1/FICTIONAL.jpg', 'e')",
    );
    await db.query("insert into reference_items (org_id, kind, note, idempotency_key) values (1, 'idea', 'FICTIONAL idea', 'f')");
  }));

  it("T12: the demo operator sees and writes nothing of org 1", () => inTransaction(async () => {
    await signIn("founder@example.test");
    await save(1, "FICTIONAL-org1");
    await db.query("insert into storage.objects (bucket_id, name) values ('references', '1/FICTIONAL.jpg')");
    await signIn("demo@example.test");
    expect((await db.query("select * from reference_items")).rows).toHaveLength(0);
    expect((await db.query("select * from storage.objects")).rows).toHaveLength(0);
    await fails(() => save(1, "FICTIONAL-cross"), "42501");
    await fails(() => db.query("insert into storage.objects (bucket_id, name) values ('references', '1/x.jpg')"), "42501");
    expect((await save(0, "FICTIONAL-demo")).rows).toHaveLength(1);
    await db.query("insert into storage.objects (bucket_id, name) values ('references', '0/FICTIONAL.jpg')");
    await db.exec("set role anon");
    await fails(() => db.query("select * from reference_items"), "42501");
  }));

  it("makes the references bucket private, 20 MB per file, images and videos only", async () => {
    expect((await db.query("select public, file_size_limit::int as limit, allowed_mime_types from storage.buckets where id = 'references'")).rows)
      .toEqual([{ public: false, limit: 20 * 1024 * 1024, allowed_mime_types: ["image/*", "video/*"] }]);
  });
});
