# TASKS — SPEC-01 (Swarm Core + Shop Desk + Swarm Console)

**STATUS: `READY`** · Split 2026-12-13 by Originex · One task = one branch = one pull request ([AGENTS.md](../AGENTS.md))

Lanes: **A** = Aurelian (Codex) · **G** = Gemini lane (Antigravity, Account 1) · **O** = Originex (Claude)
Review: A↔G cross-review · **O reviews every task marked 🔒**
**Dispatch:** each task is a GitHub issue. Originex adds the label `ready` once the brief is complete, and the next scheduled Codex run claims it (`docs/AURELIAN-JOB.md`; [archon BUILD-QUEUE](https://github.com/Javacom710/archon/blob/main/docs/BUILD-QUEUE.md)). Fallback when the GitHub integration fails: Codex CLI on Himmy's PC. Himmy does not relay prompts. · Founder approves only the release package (T16).

| # | Lane | Task | Depends on | Covers tests | 🔒 |
|---|---|---|---|---|---|
| T01 | **O** ✅ | **Done 15 Dec by Originex** (PR "T01 setup and wiring"): workspace, Console shell, Supabase baseline + `system-check`, model policy, CI + deploy workflows, docs/SETUP.md. **Nightly database dump moved to T10** (needs Actions). Original scope — Repo setup: confirm `Javacom710/Lookasquare-Agentic-Development` (report anything already in it first), clone outside OneDrive, add `AGENTS.md`, `CLAUDE.md` (`@AGENTS.md`), `docs/specs/SPEC-01.md`, `docs/LOOP-TEMPLATE.md`, `docs/TASKS.md`, `PROJECT-STATE.md`; lint + test runner in CI; Supabase project linked (Mumbai region); nightly database dump to private storage; Cloudflare Pages connected to the repo; step list for Founder's Supabase/Cloudflare setup | Founder creates Supabase + Cloudflare accounts | — | |
| T02 | A | Business schema: `orgs, operators, contacts, opportunities`, per-org pick-lists with LookaSquare defaults (SPEC-01 §3); RLS on every table; RLS tests | T01 | T2, T12 | 🔒 |
| T03 | A | Core schema: `agents, agent_versions, tools, approvals, events` (append-only by DB permission), `usage, caps, loop_runs, feedback, outcomes` | T02 | T14 | 🔒 |
| T04 | A | Tool layer: registry, permission check in code before every call, idempotency keys, caps (tokens, calls, retries, ₹ per day/month) with manual-mode fallback | T03 | T6, T9, T13 | 🔒 |
| T05 | A | Model adapter: Gemini API free tier for org 0 (fictional data), DeepInfra for every other org (OD-02, `modelRoute.ts`); JSON-schema validation of every output; tokens, cost and latency reach `usage` through the T04 tool layer. Brief: #5 | T03 | T8 | 🔒 |
| T06 | G | Fictional data: demo org 0 seed + **20 FICTIONAL test enquiries** (English, Banglish, Hinglish, edge cases) with expected fields; accuracy harness that scores field-level accuracy | T02 | accuracy gate | |
| T07 | A | Model pick: run the 20 cases on 2–3 models through T05; report accuracy and ₹ per call; **Founder approves the model** | T05, T06 | ≥ 90% gate | |
| T08 | A | Loop runner (LOOP-TEMPLATE stages, per-agent config, revision cap 3, gates by risk) + Shop Desk v0 config and versioned prompts: capture, update, follow-up rule, look-ups | T04, T05 | T1, T3, T4, T5, T13, T20 | 🔒 |
| T09 | A | Approval queue + agent version flow: draft → approved → active → paused; Founder-only approval; 24 h expiry | T04 | T10 | 🔒 |
| T10 | A | Nightly database dump to private storage (from T01); digests and numbers: 09:00 IST morning digest, Monday 09:00 numbers (pg_cron), fixed query tools, CSV export (daily + on demand) | T08 | T11, T15 | |
| T11 | G | Console shell: installable web app (React + Vite + TS), Google sign-in via Supabase Auth, blocked-account screen, 4-tab navigation, 360 px phone-first layout; works against mocked API until T08 lands | T01 | T7, T17 | |
| T12 | A (from G, 2 Jan) | Desk screen: chat to Shop Desk, record cards ✅ / ✏️ / ❌, edits send before/after + comment to `feedback`, offline "not saved — retry" | T08, T11, T24 | T18, T19 | |
| T13 | G | Records, Approvals and Today screens (search/edit through the same checks; approve/reject; digest, numbers card, spend vs cap) | T09, T10, T11 | — | |
| T14 | G | Web Push for digest and approvals; Android first, iPhone after home-screen install | T10, T11 | T16 | |
| T15 | G | README: architecture diagram, loop template, approval gate, test results (demo data only) | T13 | — | |
| T22 | A | Founder Inbox (OD-17, added 18 Dec). **Part A, capture:** `reference_items` table (link, image, video, idea, social page, post; note; tags; status; idempotency key; own-org RLS; archive, no client delete), private Storage bucket `references` (own org only, 20 MB per file, set 19 Dec: Supabase Free allows 50 MB per file, 1 GB total), Console Inbox "+" on every tab and PWA share target. **Part B, processing:** read-only `reference_reader` agent summarizes and tags each reference (page text is data; org 1 goes to DeepInfra); CMO Gather reads processed references and the draft card shows which it used | A: T03 · B: T05, T08 | RLS (T12 pattern), idempotent save, size limit, share target; B: injection case (T13) | 🔒 |
| T23 | A | Control room (OD-17, added 18 Dec), Founder-only, opened from a "Control" header entry (the 4 tabs stay): **Health** (runs, scheduled jobs, errors, ₹ vs caps, pending approvals, last backup; green/amber/red), **Agents** (pause/resume each, stop-everything switch; manual commands keep working; resume after a stop goes through approval), **Settings** (allow-list, caps, content brief; every change is a pending approval), **Activity** (read-only event-log view). Edge Functions with a Founder check; the client never writes agents, caps or operators | T03, T09, T10, after T22 A | Founder-only, kill switch (T9 pattern), every change logged and approved, no client writes | 🔒 |
| T24 | A | Shop Desk endpoint (found in the T08 review, 27 Dec): one Edge Function that checks the signed-in operator against the allow-list, takes the org from that record and never from the request, builds the service client and calls `createRpcShopDesk`. Model and prices come from server configuration. T12 calls this. Also: when the revision cap stops a run, return the last checked fields, so the manual form can start from them (30 Dec) | T08 | T7, T12, T18 (server half) | 🔒 |
| T25 | A | Point the T07 model test at Shop Desk's real prompt, schema and per-call token cap, so its accuracy result holds for what ships (found 27 Dec). Originex reviews it and runs the live test | T07, T08 | ≥ 90% gate | |
| T16 | O | Security review of 🔒 tasks, full acceptance run T1–T20 on org 0, release package for Founder approval | all | all | |

## SPEC-03 tasks (CMO v0)

Approved 18 Dec (SPEC-03 §9, decision M9) and queued after the shared core tasks. Full scope and tests: [SPEC-03](specs/SPEC-03.md) §9 and §6. An issue is opened when a task's turn comes near.

| # | Lane | Task | Depends on | Covers tests | 🔒 |
|---|---|---|---|---|---|
| T17 | A | CMO schema: content brief, content items, connections, metrics, ad proposals; status transitions enforced in the database. Brief: #72 | T03 | CM8, CM14, CM16 (database half) | 🔒 |
| T18 | A | CMO loop config, versioned templates, content rules in code, ad cap check; refuse an ad launch while its post has not passed gate 2 (30 Dec) | T08, T09, T17 | CM1–CM7, CM10, CM11, CM13 | 🔒 |
| T19 | A | Content tab, draft and final cards, media upload, one-tap share, Approvals and Today additions | T11, T18 | CM15, CM16 | |
| T20 | A | Monday campaign numbers and fictional demo content data | T10, T17 | CM12 | |
| T21 | A | Publishing adapter: Instagram and Facebook publishing and metrics behind the channel interface | T17, T18, OD-15 | CM9, CM17, CM18 | 🔒 |

**Start now (no blockers):** T01 (A). T11 can start in parallel once T01 exists (G).
**Founder actions before T01/T05:** create Supabase + Cloudflare accounts (T01 step list) · Account 1 API key on the free tier (OD-02, done 15 Dec) · tell Originex which Gmail is Account 1–4 · Android or iPhone.
