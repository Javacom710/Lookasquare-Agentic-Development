import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();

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
  await db.exec(await readFile(new URL("../migrations/20261218000000_business_schema.sql", import.meta.url), "utf8"));
  const seed = await readFile(new URL("./demo_org0.sql", import.meta.url), "utf8");
  await db.exec(seed);
  await db.exec(seed); // idempotent
}, 30_000);

afterAll(async () => {
  await db.close();
});

describe("FICTIONAL demo seed (org 0)", () => {
  it("copies the four pick-lists to org 0", async () => {
    for (const table of ["customer_types", "opportunity_sources", "opportunity_categories", "lost_reasons"]) {
      const rows = (await db.query<{ org_id: number; values: string[] }>(
        `select org_id, array_agg(value order by value) as values from ${table} group by org_id order by org_id`,
      )).rows;
      expect(rows.map((r) => r.org_id)).toEqual([0, 1]);
      expect(rows[0].values).toEqual(rows[1].values);
    }
  });

  it("adds 10 contacts and 15 opportunities across every stage, all in org 0", async () => {
    expect((await db.query("select org_id, count(*)::int as n from contacts group by org_id")).rows)
      .toEqual([{ org_id: 0, n: 10 }]);
    expect((await db.query("select org_id, count(*)::int as n from opportunities group by org_id")).rows)
      .toEqual([{ org_id: 0, n: 15 }]);
    expect((await db.query<{ stage: string }>("select distinct stage from opportunities order by stage")).rows.map((r) => r.stage))
      .toEqual(["Contacted", "Lost", "New", "Parked", "Price given", "Sample/visit", "Won"]);
  });

  it("marks every name, note and need FICTIONAL and uses impossible phones", async () => {
    for (const row of (await db.query<{ name: string; notes: string; phone: string }>("select name, notes, phone from contacts")).rows) {
      expect(row.name).toMatch(/^FICTIONAL /);
      expect(row.notes).toMatch(/FICTIONAL/);
      expect(row.phone).toMatch(/^\+9100000000\d\d$/);
    }
    for (const row of (await db.query<{ need: string }>("select need from opportunities")).rows) {
      expect(row.need).toMatch(/^FICTIONAL /);
    }
  });
});
