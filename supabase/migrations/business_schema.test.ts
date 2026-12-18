import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const operatorId = "00000000-0000-0000-0000-000000000001";
const phone = "+12025550123"; // FICTIONAL, reserved for examples
const relations = [
  "orgs", "operators", "customer_types", "opportunity_sources",
  "opportunity_categories", "lost_reasons", "contacts", "opportunities",
];

async function signIn(email: string) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claims', $1, false)", [
    JSON.stringify({ email, sub: operatorId, role: "authenticated" }),
  ]);
}

beforeAll(async () => {
  // Minimal Supabase Auth contract. Postgres executes the production RLS and constraints.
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
  const sql = await readFile(new URL("./20261218000000_business_schema.sql", import.meta.url), "utf8");
  await db.exec(sql);
}, 30_000);

afterEach(async () => {
  await db.exec("reset role; truncate opportunities, contacts, operators");
});

afterAll(async () => {
  await db.close();
});

describe("business schema", () => {
  it("seeds only the two orgs and the shop pick-lists", async () => {
    expect((await db.query(
      "select relname from pg_class where relnamespace = 'public'::regnamespace and relrowsecurity",
    )).rows.map(({ relname }) => relname).sort()).toEqual([...relations].sort());
    expect((await db.query("select org_id from orgs order by org_id")).rows).toEqual([
      { org_id: 0 }, { org_id: 1 },
    ]);
    for (const [table, count] of [
      ["customer_types", 5], ["opportunity_sources", 10],
      ["opportunity_categories", 7], ["lost_reasons", 7],
    ] as const) {
      expect((await db.query(`select org_id, count(*)::int as count from ${table} group by org_id`)).rows)
        .toEqual([{ org_id: 1, count }]);
    }
    for (const table of ["operators", "contacts", "opportunities"]) {
      expect((await db.query(`select * from ${table}`)).rows).toHaveLength(0);
    }
  });

  it("T2 reuses a contact by organisation and phone for a second opportunity", async () => {
    await db.exec("begin");
    try {
      await db.exec("insert into operators (org_id, email, role) values (1, 'shop@example.test', 'operator')");
      await signIn("SHOP@example.test");
      const insertContact = () => db.query<{ id: string }>(`
        insert into contacts (org_id, phone) values (1, $1)
        on conflict (org_id, phone) do nothing returning id
      `, [phone]);

      const first = (await insertContact()).rows[0];
      await db.query("insert into opportunities (org_id, contact_id, need) values (1, $1, 'FICTIONAL flooring')", [first.id]);
      expect((await insertContact()).rows).toHaveLength(0);
      const existing = (await db.query<{ id: string }>(
        "select id from contacts where org_id = 1 and phone = $1", [phone],
      )).rows[0];
      await db.query("insert into opportunities (org_id, contact_id, need) values (1, $1, 'FICTIONAL laminate')", [existing.id]);

      expect((await db.query("select id, created_by from contacts")).rows)
        .toEqual([{ id: first.id, created_by: operatorId }]);
      expect((await db.query("select contact_id from opportunities")).rows)
        .toEqual([{ contact_id: first.id }, { contact_id: first.id }]);
    } finally {
      await db.exec("rollback");
    }
  });

  it("T12 isolates the demo and shop for reads and writes", async () => {
    await db.exec(`
      insert into operators (org_id, email, role)
      values (0, 'demo@example.test', 'operator'), (1, 'shop@example.test', 'operator');
    `);
    const { id: shopContact } = (await db.query<{ id: string }>(
      "insert into contacts (org_id, phone) values (1, $1) returning id", [phone],
    )).rows[0];
    await db.query("insert into opportunities (org_id, contact_id, need) values (1, $1, 'FICTIONAL panels')", [shopContact]);

    await signIn("demo@example.test");
    for (const table of relations) {
      expect((await db.query(`select * from ${table} where org_id = 1`)).rows).toHaveLength(0);
    }
    expect((await db.query("select org_id from orgs")).rows).toEqual([{ org_id: 0 }]);
    const demoContact = (await db.query<{ id: string }>(
      "insert into contacts (org_id, phone) values (0, $1) returning id", [phone],
    )).rows[0].id;
    expect(demoContact).not.toBe(shopContact);
    expect((await db.query("update contacts set name = 'FICTIONAL' where org_id = 0 returning id")).rows)
      .toEqual([{ id: demoContact }]);
    expect((await db.query("update opportunities set need = 'FICTIONAL' where org_id = 1 returning id")).rows)
      .toHaveLength(0);
    await expect(db.query("insert into contacts (org_id, phone) values (1, '+12025550124')"))
      .rejects.toMatchObject({ code: "42501" });
    await expect(db.query("update operators set role = 'founder' where org_id = 0"))
      .rejects.toMatchObject({ code: "42501" });
    await expect(db.query("insert into opportunity_categories (org_id, value) values (1, 'FICTIONAL')"))
      .rejects.toMatchObject({ code: "42501" });
    await expect(db.query("insert into opportunities (org_id, contact_id, need) values (0, $1, 'FICTIONAL')", [shopContact]))
      .rejects.toMatchObject({ code: "23503" });
    await expect(db.query(
      "insert into opportunities (org_id, contact_id, need, category) values (0, $1, 'FICTIONAL', 'hardware')",
      [demoContact],
    )).rejects.toMatchObject({ code: "23503" });
    await expect(db.query(
      "insert into opportunities (org_id, contact_id, need, stage) values (0, $1, 'FICTIONAL', 'Parked')",
      [demoContact],
    )).rejects.toMatchObject({ code: "23514" });
    await expect(db.query("insert into contacts (org_id, phone) values (0, '2025550124')"))
      .rejects.toMatchObject({ code: "23514" });
  });

  it("blocks unlisted and anonymous accounts", async () => {
    await signIn("unlisted@example.test");
    for (const table of relations) {
      expect((await db.query(`select * from ${table}`)).rows).toHaveLength(0);
    }
    await expect(db.query("insert into contacts (org_id, phone) values (0, $1)", [phone]))
      .rejects.toMatchObject({ code: "42501" });

    await db.exec("set role anon");
    for (const table of relations) {
      await expect(db.query(`select * from ${table}`)).rejects.toMatchObject({ code: "42501" });
    }
  });
});
