# Project State — Agentic Swarm

Durable status record. Conversation history is temporary; this file is not. Newest entry on top.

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

## 2026-12-20 (18:51 IST) · Claude (Originex, Judge) · repo standards · `claude/repo-standards-179770621330880`

- **Merged:** #42 at `f574a91` → main `e4dffa9`, on Himmy's ask (20 Dec, 00:19 IST: "Also set the readme.md in the repository… update the repository according to standard repositories alike"). Codex was clean on the final head after 2 findings (README's mock-Console line; automatic deploys need all five GitHub secrets), both fixed. Local CI passed on each head. Docs and config only.
- **What changed:** `README.md` rewritten (purpose, architecture, repo map, getting started, local CI, deploy, secret names, doc links). New `CONTRIBUTING.md`, `SECURITY.md`, `.editorconfig`, `.nvmrc` (22), `.github/CODEOWNERS`, issue templates (task, bug). `.gitignore` extended. `docs/TESTING.md` and `docs/SETUP.md` brought up to date.
- **Left for Himmy:** a `LICENSE`. None was added; the README says no license has been chosen.
- **Codex check (20 Dec, 00:21 IST):** one `@codex` task mention on #9 (T09) got no reply, and neither did the ones on #5. Codex PR reviews work; task mentions still don't. The stopgap stays. T05 is left to the planned Codex scheduled task "Swarm Codex Build" (run book in #43); Originex reviews its PR as Judge.
- **Next:** T09 or T08 groundwork waits on that choice; nightly pass as usual.
## 2026-12-20 (00:30 IST) · Claude (Originex) · why Aurelian doesn't build here, and the fix · `claude/project-thread-iqb51k`

- **Cause:** Aurelian builds in the Legends repos from Himmy's ChatGPT scheduled tasks (Archon 11:15/16:15/21:15, Munshi 12:15/17:15/22:15, Kosh 13:15/18:15/23:15, Planwright 14:15 IST; their closeouts on archon #28 run all through 19 Dec). This repo never got one: on 15 Dec the plan was to add it once the Codex environment existed, and that step was missed. The swarm relied on `@codex` task comments instead, which get no answer here since 15 Dec (last bot reply 12 Dec, "create an environment"); Himmy's own mention on #5 at 00:23 IST 20 Dec got none either. Automatic PR reviews work. Not a repo-file problem: archon has no special Codex files either.
- **Fix on our side:** `docs/AURELIAN-JOB.md` (the run book the scheduled task follows: finish own PR findings, else take one dispatched `codex` issue whose dispatch comes from `Javacom710`, claim, build, local CI, draft PR, closeout on archon #28; never merge, deploy or touch secrets). `docs/WORKFLOW.md` points dispatch at it.
- **Himmy's step:** create "Swarm Codex Build" in the Codex app (copy of "Munshi Codex Build"), this repo's environment, 10:15/15:15/20:15 IST, 6.2 Sol High, prompt in the PR. Under OD-15 the swarm gets Codex first, and the other four jobs already defer new builds.
- **Also found:** this repo is **public** (since it was created on 21 Oct), not private as the channel notes say. A stranger posted an `@codex` comment on #5 tonight. Raised with Himmy; no change made.
- **Dispatched now:** #5 (T05, Himmy's comment) and #9 (T09, Originex). The first scheduled run takes T05.

## 2026-12-19 (20:15 IST) · Claude (Originex, Judge) · merge and deploy T22 A + T04 · `claude/records-t22a-t04-179769128318093`

- **Merged:** #39 (T22 part A, 🔒) at `2aa8e09` → main `57c4f16`, after 3 Codex review rounds (4 findings, all fixed with tests: share survives sign-in, StrictMode replays and a blocked account; an oversized shared file shows the 20 MB message). #40 (T04, 🔒) at `e0e1202` → main `e7a8d32`, after 4 rounds (6 findings, all fixed with tests: approvals bound to the input hash, finish takes the per-org lock, write-back failures kept apart, failed calls keep their reserved ₹ unless they never started, reservations count across IST day/month). Codex was clean on both final heads; local CI passed on each pushed head. Built by Originex on Himmy's word.
- **Deployed to Mumbai (`ldvtgyfhyoktqjniguyz`):** `20261219100000_founder_inbox` and `20261219200000_tool_layer`, history versions repaired to the repo filenames. Verified: bucket `references` private, 20 MB, image/video only; 3 own-org policies on `reference_items` and read/upload policies on its Storage folder; `anon` can't read references; clients can update only `status`; `tool_calls` RLS on with an own-org read, no direct writes for any client role or `service_role`; the three tool-call functions execute for `service_role` only. Security advisors show only the existing `swarm_meta` info lint.
- **Codex queue:** T22 brief marked part A done (part B still waits for T05 and T08).
- **Milestones:** W1 on track (only the T16 phone checks left). C1 still at risk but closer: T03 and T04 done; T05 (model adapter), T08 (loop runner) and T09 (approval queue) left.
- **Next:** T05 is now unblocked. The Inbox runs on the mock API until T08 wires real data; the "+" and share target ship with the next Console deploy.

Older entries: [docs/history/PROJECT-STATE-2026.md](docs/history/PROJECT-STATE-2026.md). When this file passes 10 entries, move the oldest there.
