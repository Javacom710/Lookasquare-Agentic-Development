# Project State — Agentic Swarm

Durable status record. Conversation history is temporary; this file is not. Newest entry on top.

## 2026-12-24 (17:10 IST) · Claude (Originex, Career OS) · `claude/project-thread-gu9hxf`

- **Himmy, 24 Dec (16:56 IST):** "Post, needs to be automated by you, I'll create the accounts by today. But this doesn't follow our brand colour palette. Check that."
- **Images redone:** all 12 ready-made images now use only the locked LookaSquare colours; the first set had invented shades and a mostly dark ground. The colour and font rule is in the calendar.
- **Posting route:** Instagram and Facebook feed posts through vidIQ, scheduled by Originex after Himmy's yes on the shown pieces. This is an interim for OD-15; the CMO's own Meta connection stays as planned (~2 Jan). Stories, Google Business profile and WhatsApp status are not automated yet.
- **Not done:** no LookaSquare account is connected, nothing is scheduled or posted.
- **Verification:** a script counted the pixels of every image: 95% or more are exact palette values, the rest are blended edge pixels. Local CI evidence is on the PR.
- **Next:** Himmy creates and connects the accounts and approves the four ready pieces; Originex schedules them, Christmas first (Fri 25 Dec, 11 AM IST).

## 2026-12-24 (16:00 IST) · Claude (Originex, Career OS) · `claude/project-thread-gu9hxf`

- **Himmy's answers, 24 Dec (15:52 IST):** ₹2,100 ads test (#34) "Yes"; post calendar (#27) "Yes, go ahead"; making this repo private: "No need", so it stays public.
- **Calendar moved:** nothing was posted on 21-24 Dec, so the same 16 pieces now run 25 Dec to 7 Jan (`docs/content/CALENDAR-2026-12-25.md`). The four pieces that need no camera go first; their images are made and sent to Himmy in the Career OS thread. One shop visit covers most of the filming.
- **Ad launch sheet:** `docs/content/AD-LAUNCH-SHEET-C1-LVT.md` (settings, copy, stop rule, results table). Run 6 to 12 Jan; lifetime budget ₹2,100 so Meta can't bill more ad spend than approved.
- **Not done:** nothing posted, no ad created, nothing spent. No LookaSquare page or ad account is connected to any tool we checked (vidIQ, Higgsfield Meta Ads). Himmy opens the pages, posts, pays and launches (OD-09, OD-11).
- **This branch contains #27 and #34**, so merging it closes both.
- **Verification:** `bash scripts/ci-local.sh` (docs only), evidence on the PR.
- **Next:** Himmy opens the pages and posts the Christmas piece on 25 Dec; numbers by 5 Jan pick the ad.

## 2026-12-23 (19:20 IST) · Claude (Originex, Judge) · nightly pass · `claude/judge-nightly-23dec-179803363930961`

- **Deployed to Mumbai (`ldvtgyfhyoktqjniguyz`):** `20261223050000_approval_queue` (T09) through the Supabase connector after local CI passed on main `6095a0a`; history version repaired to the filename. `system-check` redeployed (v5) with T05's `providers.ts`. Verified: migration list matches the repo; `pending_approvals` and `decide_approval` execute for `authenticated` only, the three request/expiry functions and `approval_event` for `service_role` only. Advisors: the existing `swarm_meta` info lint and one expected warning that `decide_approval` is a security-definer function signed-in users can call (it checks the Founder inside, as reviewed in #58).
- **Deploy workflow still broken:** the Actions Supabase job stops at `db push` (newer CLI needs the target named; Aurelian's diagnosis on archon #28). Until it's fixed, deploys go through the connector; the fix (pin the CLI and name the linked target) is a small task for the queue.
- **Milestones:** W1 on track (T16 phone checks). C1 still at risk but closer: T05 and T09 done; T08 and T13 left. The calendar fallback tied to T05 no longer applies.
- **Mirror and pull:** `docs/channel/` 23 Dec log and memory copy. Career OS synced on 22 Dec at 23:42 IST and raised repo privacy, #27 and #34 for Himmy.
- **Next:** review T08 when Aurelian opens it; queue the deploy workflow fix.

## 2026-12-23 (10:15 IST scheduled run) · Aurelian (Codex) · `codex/T09-approval-queue`

- **T09 for review:** the server queues immutable approval payloads and draft versions. The signed-in Founder can approve or reject. An approval activates the draft and pauses the previous version in one transaction. Overdue items leave the pending inbox at 24 hours.
- **Verification:** 11 local database tests cover T10, role checks, expiry, T04 approval binding and retries. The exact-head CI report is on the PR.
- **Next:** Originex reviews T09. T13 connects the Console to the approval RPCs. The service can persist overdue statuses through `expire_approvals`.

## 2026-12-22 (20:15 IST scheduled run) · Aurelian (Codex) · `codex/T05-model-adapter`

- **T05 for review:** the server adapter applies the approved Gemini and DeepInfra routes, validates JSON Schema, and reports usage through T04. Retries share one token budget and abort signal.
- **Verification:** T8 and mocked provider tests cover invalid responses, routing, usage, retries and cancellation. The exact-head local CI report is on the PR. All model responses in tests are fictional.
- **Next:** Originex reviews #5's implementation PR. T08 integrates the adapter with trusted model configuration, including an input token bound that covers provider framing.

## 2026-12-22 (19:25 IST) · Claude (Originex, Judge) · nightly pass · `claude/judge-nightly-22dec-179794708532744`

- **Merge / deploy:** nothing new to merge or deploy. Open PRs are only the owner-gated drafts #27 and #34.
- **Dispatch:** T05 (#5, ready again after OD-20 closed) and T09 (#9) are in the Codex queue; no Codex PR yet. Gemini pilot run 1 (#52) failed on network access and released its claim.
- **OD-16:** Himmy's paid route choice recorded (Vercel AI Gateway, relayed 22 Dec); one model with its monthly cost still waits for his yes before any spend.
- **Milestones:** W1 on track (T16 phone checks). C1 still at risk; the hand-written 4–17 Jan calendar fallback (about 26 Dec) stands if T05 hasn't started.
- **Mirror and pull:** `docs/channel/` refreshed (22 Dec log section, memory copy, plan section 7 and 8c, AI arsenal). Career OS: nothing new (usage limit until about 25 Dec).
- **Next:** review Codex's T05/T09 PRs as Judge when they arrive.

## 2026-12-22 (15:54 IST) · Claude (Originex, live with Himmy) · `claude/t05-brief`

- **T05 is ready again.** Codex handed it back because `TASKS.md` and the issue still named Gemini credit and OpenRouter. OD-02 already decided the providers, so OD-20 is closed and #5 is rewritten as one full brief.
- **T05 design note:** the T04 tool layer already reserves the cost and writes `usage`, so the adapter returns tokens and cost and never writes to the database.
- **Next:** Codex builds T05 (#5) and T09 (#9); Himmy starts the Gemini pilot (#52).
- **Verification:** `bash scripts/ci-local.sh` (docs only).

## 2026-12-22 (13:55 IST) · Claude (Originex, live with Himmy) · `claude/gemini-run-book`

- **Gemini's run book** (`docs/GEMINI-JOB.md`) for the pilot (OD-19): Antigravity cloud agents, Account 1, Gemini Helium, one named issue per run, started by Himmy. First job: #52.
- **Facts (Google's docs and Himmy, 22 Dec):** all four accounts are Jio trials; they get Helium and Hydrogen with a lower weekly quota (no number published). Cloud agents work on every individual plan. Whether a trial gets scheduled Automations is not stated, so the pilot checks.
- **Verification:** `bash scripts/ci-local.sh` (docs only).

## 2026-12-22 (12:55 IST) · Claude (Originex, live with Himmy) · `claude/state-history`

- **Older entries moved** to `docs/history/PROJECT-STATE-2026.md`, unchanged, so every agent run starts with a short file (archon ADR-020). A script compared the text before and after.
- **Verification:** `bash scripts/ci-local.sh` (docs only).

## 2026-12-22 (12:40 IST) · Claude (Originex, live with Himmy) · `claude/build-queue`

- **Codex takes jobs from the queue** (OD-19, archon ADR-020): an issue labelled `ready`, claimed as `docs/AURELIAN-JOB.md` now says. Only issues, claims and PRs by `Javacom710` count. OD-18 has Himmy's yes; the ChatGPT task is being created.
- **Gemini:** accounts are one per project and the pilot starts now (OD-19).
- **Verification:** `bash scripts/ci-local.sh` (docs only).

## 2026-12-21 (19:25 IST) · Claude (Originex, Judge) · nightly pass · `claude/judge-nightly-21dec-179786075115319`

- **Merge / deploy:** nothing to merge or deploy. Open PRs are only the owner-gated drafts #27 (content brief and calendar, three answers owed) and #34 (OD-09 ads test).
- **Dispatch:** T05 (#5) and T09 (#9) stay dispatched to Aurelian, the limit of two. No Codex run, PR or `codex/` branch here in the 24 h since dispatch, and no swarm closeout on archon #28. The cause is the missing Codex scheduled task, now recorded as **OD-18** (asked 20 and 21 Dec). Originex doesn't build T05 (coordinator, 20 Dec).
- **Milestones:** W1 on track (T16 phone checks). C0 delivered; the first calendar day (21 Dec) arrived with #27 still waiting on Himmy. C1 at risk; ROADMAP now says that if T05 hasn't started by about 26 Dec, Originex writes the 4–17 Jan calendar by hand.
- **Mirror and pull:** `docs/channel/` log section for 21 Dec and memory copy refreshed (a third party's GitHub handle and emails redacted). Career OS: nothing new since 20 Dec 07:28 IST (usage limit).
- **Next:** review Codex's T05/T09 PRs as Judge when they arrive; hand-written 4–17 Jan calendar if T05 hasn't started by about 26 Dec.

## 2026-12-20 (19:17 IST) · Claude (Originex, Judge) · nightly pass · `claude/judge-nightly-20dec-179777434414095`

- **Merged:** #43 (Aurelian's run book `docs/AURELIAN-JOB.md`, WORKFLOW dispatch line) after merging main into it (PROJECT-STATE entries kept, newest first); local CI passed on `274f6ab`; Codex clean on its content head `e6687dc`; docs only, no owner gate → main `2420d42`.
- **Deploy:** nothing to deploy (docs only).
- **Dispatch:** under the run book, a dispatch is a `Javacom710` comment on a `codex` issue. Dispatched now: T05 (#5, Himmy's comment, 20 Dec 00:23 IST) and T09 (#9, Originex's comment, 00:21 IST). Two in flight, the limit. Both wait on Himmy creating the Codex scheduled task "Swarm Codex Build". The paste-brief stopgap is no longer needed once that task runs.
- **Repo is public** (since 21 Oct 2026, not private as the channel's notes said). README and SECURITY corrected; the run book already accepts dispatch only from `Javacom710`. Making it private is Himmy's call; he was told how.
- **Milestones:** C0 delivered on time (20 Dec): all pieces wait on his yes (#27 with three answers, #34). W1 on track (T16 phone checks). C1 at risk (T05, T08, T09 left, now with Codex's scheduled task).
- **Mirror and pull:** `docs/channel/` refreshed (log section for 19–20 Dec, memory copy, T22 brief, withdrawn T03/T06 briefs). Career OS: nothing new; it hit a usage limit at 07:28 IST and may not sync tonight.
- **Next:** review Codex's T05/T09 PRs as Judge when they arrive; T15 (README) is largely covered by #42, the architecture diagram and test results section remain.

Older entries: [docs/history/PROJECT-STATE-2026.md](docs/history/PROJECT-STATE-2026.md). When this file passes 10 entries, move the oldest there.

## 2026-12-18 (19:20 IST) · Claude (Originex) · `claude/project-thread-mt2jrj`

- **C0 pieces 2 and 3:** content brief v1 (`docs/content/LOOKASQUARE-CONTENT-BRIEF.md`) written from Himmy's SPEC-03 §11 answers (19:03 IST call): IG, FB page, Google Business profile, WhatsApp status (YouTube later); LVT first, plywood and hardware after; stock on hand, own fitting team, area covered, timings, quality assurance and warranties; English + Bengali + Hindi; at least 4 photo pieces + 4 clips a week. First calendar `docs/content/CALENDAR-2026-12-21.md` (21 Dec to 3 Jan, 16 pieces).
- **Not invented:** handles, phone, map link, localities, timings, LVT brands, price bands and warranty terms are TO FILL in the brief; no post states them. Three extras (free home visit, before/after of real jobs, fitting-time promise) are proposals waiting on his yes.
- **Verification:** `bash scripts/ci-local.sh` on this head (docs only).
- **Review on #27 (19 Dec):** calendar and pack now make no "in stock", "take it home" or click-lock claims until the product and lot are checked and Himmy clears them; Google Business step reuses an existing LookaSquare profile (no duplicate); one dedicated mailbox + Meta Business Suite access, no shared login; access record without secrets.
- **Page setup pack** (`docs/content/PAGE-SETUP-PACK.md`, Himmy 19:08 IST): names to check, bios (EN + BN/HI), image sizes and steps for Instagram, Facebook page, Google Business profile, WhatsApp Business. He opens the accounts and does every login; then OD-15 for auto-posting after his approval.
- **Next:** Himmy approves each piece before it posts; fill the brief's TO FILL list; load the brief into `content_brief` when T17 lands.

