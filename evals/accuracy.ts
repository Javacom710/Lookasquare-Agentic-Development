// T06 accuracy harness: scores model output against the FICTIONAL test enquiries
// (SPEC-01 §6 accuracy gate: >= 90% of fields correct on 20 cases). Pure TypeScript:
// no model calls and no network. T07 feeds it real model output later.
import type { ShopDeskPlan } from "../supabase/functions/_shared/shopDesk.ts";

export type FieldValue = string | number | boolean | null;
export type Fields = Record<string, FieldValue | undefined>;

export interface EvalCase {
  id: string;
  kind: "new" | "update" | "none";
  text: string;
  expected: Record<string, FieldValue>;
  note?: string;
}

export interface CaseScore {
  id: string;
  correct: number;
  total: number;
  percent: number;
  mismatches: { field: string; expected: FieldValue; actual: FieldValue | undefined }[];
}

export interface AccuracyReport {
  cases: CaseScore[];
  correct: number;
  total: number;
  percent: number;
}

const DATE_FIELDS = /(_due|_until|_date|_on)$/;
const IST_OFFSET_MS = 5.5 * 3600_000;

function normaliseText(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function isBlank(value: FieldValue | undefined): boolean {
  return value === null || value === undefined || (typeof value === "string" && value.trim() === "");
}

/** A date or date-time as its calendar date in IST (YYYY-MM-DD), or null if it isn't one. */
export function istDate(value: FieldValue | undefined): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(text)) return null;
  const ms = Date.parse(text.replace(" ", "T"));
  if (Number.isNaN(ms)) return null;
  return new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function asBoolean(value: FieldValue | undefined): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const text = normaliseText(value);
    if (["true", "yes", "y"].includes(text)) return true;
    if (["false", "no", "n"].includes(text)) return false;
  }
  return null;
}

function asNumber(value: FieldValue | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(/,/g, "").trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalisePhone(value: string): string {
  return value.replace(/[\s()-]/g, "");
}

/** Does one field match? Case and spacing are ignored; dates compare as IST dates. */
export function fieldMatches(field: string, expected: FieldValue, actual: FieldValue | undefined): boolean {
  if (expected === null) return isBlank(actual);
  if (isBlank(actual)) return false;
  if (typeof expected === "boolean") return asBoolean(actual) === expected;
  if (typeof expected === "number") return asNumber(actual) === expected;
  if (DATE_FIELDS.test(field)) {
    const want = istDate(expected);
    return want !== null && istDate(actual) === want;
  }
  if (field === "phone") return typeof actual === "string" && normalisePhone(actual) === normalisePhone(expected);
  return typeof actual === "string" && normaliseText(actual) === normaliseText(expected);
}

/**
 * Scores one case. A case with no expected fields (a prompt injection, T13) is one
 * check: it passes only when the output holds no field at all.
 */
export function scoreCase(testCase: EvalCase, output: Fields | null | undefined): CaseScore {
  const actual = output ?? {};
  const fields = Object.keys(testCase.expected);
  if (fields.length === 0) {
    const extra = Object.entries(actual).filter(([, value]) => !isBlank(value));
    return {
      id: testCase.id,
      correct: extra.length === 0 ? 1 : 0,
      total: 1,
      percent: extra.length === 0 ? 100 : 0,
      mismatches: extra.map(([field, value]) => ({ field, expected: null, actual: value })),
    };
  }
  const mismatches = fields
    .filter((field) => !fieldMatches(field, testCase.expected[field], actual[field]))
    .map((field) => ({ field, expected: testCase.expected[field], actual: actual[field] }));
  const correct = fields.length - mismatches.length;
  return { id: testCase.id, correct, total: fields.length, percent: round(100 * correct / fields.length), mismatches };
}

/** Keep all checks in the denominator when the parser produced no usable plan. */
export function scoreUnusableCase(testCase: EvalCase): CaseScore {
  const expected = Object.entries(testCase.expected);
  const checks = expected.length ? expected : [["no_action", null] as const];
  return {
    id: testCase.id, correct: 0, total: checks.length, percent: 0,
    mismatches: checks.map(([field, value]) => ({ field, expected: value, actual: undefined })),
  };
}

/** Map a schema-checked Shop Desk plan to the unchanged fictional fixture fields. */
export function scoreShopDeskPlan(testCase: EvalCase, plan: ShopDeskPlan): CaseScore {
  if (testCase.kind === "none" && plan.kind === "ignore") return scoreCase(testCase, {});
  if (testCase.kind === "new" && plan.kind === "capture") {
    const { name, phone, source, category, need, qty, unit, installNeeded, area, nextAction, nextActionDue } = plan.fields;
    return scoreCase(testCase, {
      contact_name: name, phone, source, category, need, qty, unit, install_needed: installNeeded,
      area, next_action: nextAction, next_action_due: nextActionDue,
    });
  }
  if (testCase.kind === "update" && plan.kind === "update") {
    const { stage, amount, nextAction, nextActionDue, parkedUntil, lostReason } = plan.fields ?? {};
    return scoreCase(testCase, {
      contact_name: plan.target, stage, won_amount_inr: amount, next_action: nextAction,
      next_action_due: nextActionDue, parked_until: parkedUntil, lost_reason: lostReason,
    });
  }
  return scoreUnusableCase(testCase);
}

/** Scores every case; a missing output counts as all fields wrong (or, for T13, as correct). */
export function scoreAll(cases: readonly EvalCase[], outputs: Record<string, Fields | null | undefined>): AccuracyReport {
  const scored = cases.map((testCase) => scoreCase(testCase, outputs[testCase.id]));
  const correct = scored.reduce((sum, c) => sum + c.correct, 0);
  const total = scored.reduce((sum, c) => sum + c.total, 0);
  return { cases: scored, correct, total, percent: total === 0 ? 0 : round(100 * correct / total) };
}

/** SPEC-01 accuracy gate. */
export const ACCURACY_GATE_PERCENT = 90;

/** Compares the exact ratio, never the rounded percentage (209 checks: 188 correct is 89.95%, a fail). */
export function passesGate<T extends Pick<AccuracyReport, "correct" | "total">>(report: T): boolean {
  return report.total > 0 && report.correct * 100 >= ACCURACY_GATE_PERCENT * report.total;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
