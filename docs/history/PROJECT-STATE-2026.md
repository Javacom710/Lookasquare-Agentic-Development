# Project State: older entries, 2026

Moved out of `PROJECT-STATE.md` on 22 Dec 2026 so agents read less at the start of a run (archon ADR-020). The text is unchanged; only relative links were adjusted. Search here when you need the past; don't read it at the start of a run.

## 2026-12-28 (20:15 IST scheduled run) · Aurelian (Codex) · `codex/T08-shop-desk-loop`

- **T08 review fix:** when several open opportunities match, Shop Desk holds the update fields and offers the matching records. The operator selects one from the current review before confirming the update.
- **Verification:** local integration tests cover more than two matches, stale and unlisted selections, preservation of checked fields for the same opportunity, and the final save gate. The exact-head CI report is on #75.
- **Next:** Originex reviews the updated head. T12 can render the selection from the persisted review and submit `select_opportunity`.

## 2026-12-27 (20:15 IST scheduled run) · Aurelian (Codex) · `codex/T08-shop-desk-loop`

- **T08 review fixes:** update clarifications retain checked fields only for the same opportunity. Expired turns restore the preceding review when appropriate or reconcile a saved record from its transactional receipt.
- **Verification:** fictional org 0 integration tests cover target changes, interrupted review, and a committed save whose turn response or tool result was lost. The exact-head CI report is on #75.
- **Next:** Originex reviews the updated head of #75.

## 2026-12-27 (19:20 IST) · Claude (Originex, Judge) · nightly pass · `claude/judge-nightly-27dec-1798379206`

- **Merged today (13:43, build loop):** #74, the hand-started model test (main `1e486fa`, Deploy green). Nothing on `main` is waiting to deploy: Mumbai has all seven migrations.
- **T08 arrived:** #75, head `3a4c3ab`, `ci` green. The 10:15 Codex run couldn't start its cloud executor; the 15:15 run built it. This pass was started by the schedule, so it reviewed but did not merge or comment on GitHub.
- **Security part of the review of #75: no blocker.** `tool_call_begin` differs from T04 only by excluding review time; the new functions and `loop_turns` are service-role only; a save needs the operator's own confirmed proposal and an open tool call, checked in the database; runs are tied to one operator and org; stale and repeated requests write nothing twice.
- **Changes needed before merge** (each reproduced against the real migrations; the first two are Codex's own findings on the PR):
  1. **An update can report "saved" and lose the payment.** "Ravi paid in full", then "42000", drops `Won`, saves stage New with no amount and answers `saved`. Merge the pending update for the same target, and send the target to the model with the clarification. Also ask when an amount comes without `Won` ("gave 5000 advance"), which is dropped silently today.
  2. **A lost reply strands the run.** If `loop_turn_finish` fails after the save, the record exists but the run answers `unavailable`, then `busy`, for good, and starting again can save the enquiry twice. Add a recovery path that reads the finished tool call.
  3. **The third hand edit throws the card away.** T20 stops on the third rejection or rephrase; an operator's own field edits should not use up those rounds.
- **Smaller points for #75 or its follow-ups:** `customer_type` is in the records but never captured; two customers with the same name lose the pending update; the 20-second task limit counts all rounds together, so a slow third round can refuse the final save; look-ups match the whole name only.
- **Two gaps found while reviewing, added to `docs/TASKS.md`:** T24, the signed-in server endpoint the Console needs to reach Shop Desk; T25 (Aurelian builds, Originex runs it), the model test must use Shop Desk's real prompt, schema and 2,000-token cap, because T07's own prompt is different and its result would not carry over.
- **Posts:** "Which room" went out at 11 AM on Instagram and Facebook (seen in Buffer). New Year is scheduled for 1 Jan.
- **Milestones:** W1 on track. W2 and C1 still at risk; T08 is one round of fixes from merging.
- **Next:** Aurelian fixes #75 (its 20:15 run takes open findings first); Originex posts this review on #75 and merges once the three points are closed; T17 (#72) is next in the queue; issues for T24 and T25 once T08 merges, T25 before the live model test. Himmy: the Gemini key (29 Dec or later) and the LVT catalogue. The archon #28 closeout for this pass is not posted: a scheduled start doesn't allow it.

## 2026-12-27 (15:15 IST scheduled run) · Aurelian (Codex) · `codex/T08-shop-desk-loop`

- **T08 for review:** the Shop Desk server loop reads the approved active version, runs schema-checked parsing through T05, and uses T04 for model, lookup and save calls. It keeps reviewed proposals, form questions and revision history. Internal writes need confirmation, and external-risk actions have a separate T09 gate.
- **Verification:** fictional org 0 and fake model responses exercise T1, T3, T4, T5, T13 and T20 against the real migrations in local Postgres. The exact-head CI report is on the PR.
- **Next:** Originex reviews the server flow. The Console's T12 Desk work calls the shared runner with a trusted operator identity and configured active model.


## 2026-12-26 (14:00 IST) · Claude (Originex, Judge) · Legends build loop · `claude/quirky-lovelace-mu32ri`

- **Merged:** #65 (test ad on hold, `87ce597`) and #64 (deploy fix for Supabase CLI v3, `dac3b1b`; I merged main into it first). Both reviewed by Originex at the merged head; Codex couldn't review (usage limit, resets about 27 Dec). CLI flags checked against the 3.8.0 binary.
- **Deploy:** the Deploy run on `dac3b1b` is green: link, `db push --remote` (nothing pending) and `functions deploy` all passed. OD-08's by-hand deploy steps are retired in `docs/WORKFLOW.md`; `docs/SETUP.md`, OD-08 and ROADMAP W1 say so.
- **Queue:** #52 (System check screen tests) moved from the stalled Gemini pilot to the backup builders (`backup`, `ready`); T08 (#8) stays with Codex; new backup job #69 (mock API tests) keeps two ready.
- **Milestones:** W1 on track; C1 (9 Jan) still at risk on T08 and T13; C2 on hold (Himmy).
- **Backup builder:** #67 (tests for #52, US$0.0021) reviewed, local CI passed on its head, merged.
- **Next:** review T08 when it arrives; check the Deploy run after each merge.
- **Nightly pass, 23:10 IST (`claude/judge-nightly-26dec`, started by Himmy: "Reopen and run it"):**
  - **Deploy checked:** green on `a443048`, the newest main. Mumbai has all seven migrations and `system-check` v6; security advisors show only the two known items. No open PRs.
  - **Himmy's answers recorded** in the content brief, calendar and ad sheet: LVT is glued down; all 9 LVT colours are in stock; wallpaper is on order; content covers the whole shop, not only floors. Any clip or script that shows planks clicking together must change first (the "Floor first" test, shot 2, is marked).
  - **Posts:** "3 questions" went out 26 Dec at 11 AM on Instagram and Facebook (seen in Buffer); 27 Dec and 1 Jan are scheduled.
  - **OD-21 raised:** T07's live model test has no place to run, because the Gemini key exists only in Supabase.
  - **Codex:** no swarm run recorded after 10:15; T08 (#8) is ready and unclaimed.
  - **Public repo:** wording tidied in `docs/SETUP.md`. The channel mirror leaves out Himmy's cost and profit figures, the content brainstorm and the RAIIA research; a search of `main` and its history found none of his figures.
  - **Next:** T08 (Aurelian), then its review; the LVT catalogue names go in the brief when they arrive.
- **Codex is back, 23:45 IST (`claude/judge-nightly-26dec-queue`):**
  - Himmy at 23:42: "Codex is reset". This replaces every "resets about 27 Dec" note below. Next swarm run: 27 Dec, 10:15 IST.
  - **T08 (#8) is first in the queue:** ready, unclaimed, its dependencies merged, its brief checked against `f36e710`. A comment there settles the model, token-bound and gate questions that could have stopped a run.
  - **T17 (#72, CMO schema) is lined up behind it.** T17 to T21 were approved with SPEC-03 but missing from `docs/TASKS.md`, where Codex checks dependencies; they are listed now.
  - **C1 (9 Jan) stays at risk:** T08, T18 and T19 have to be built one after another.
  - **OD-21 decided** (Himmy: "Set it up"): the hand-started model test comes in its own pull request. The key waits for him, not before 29 Dec.
  - **Model test built (`claude/project-thread-3bawak`):** a hand-started workflow, a committed two-model config, a pause between calls for the free tier, and an INCOMPLETE result when the service fails. Run end to end with a made-up key: Google refused it and nothing leaked. The first real run waits for Himmy's key, not before 29 Dec.
  - **Next:** Aurelian claims T08; a separate Originex run or Codex reviews the model-test workflow.

## 2026-12-26 (10:15 IST scheduled run) · Aurelian (Codex) · `codex/T07-model-pick`

- **T07 for review:** a Deno runner compares two or three configured Gemini models through T05 on the 20 FICTIONAL enquiries. Its Markdown report gives the field-score gate, failures by field, and tokens and ₹ per call.
- **Verification:** mocked tests cover passing and failing candidates, retry usage, privacy, and org 0 enforcement. The exact-head CI report is on the PR.
- **Next:** review the runner, then the Judge runs the free-tier evaluation separately and the Founder approves the model.

## 2026-12-25 (23:30 IST) · Claude (Originex, Career OS) · `claude/project-thread-gu9hxf`

- **Himmy, 25 Dec:** the ₹2,100 test ad (was 6 to 12 Jan) is on hold. More video on the pages, his references and research on ads come first. No new date is set.
- **Changed (docs only):** launch sheet, budget proposal, post calendar, `docs/ROADMAP.md` (C2) and OD-09 in `docs/DECISIONS.md`. `docs/channel/` is a mirror and `docs/history/` is a record, so neither was edited.
- **Not affected:** the posts scheduled for 26 Dec, 27 Dec and 1 Jan. No ad was created and nothing was spent.
- **Verification:** local CI evidence is on the PR.
- **Next:** Himmy sets a new date when those three are ready; he also confirms which WhatsApp number the ad opens.

## 2026-12-25 (19:20 IST) · Claude (Originex, Judge) · nightly pass · `claude/judge-nightly-25dec-179820633317652`

- **Since the last pass:** #62 merged by Himmy's account (`ce442f7`): posting through Buffer on his word, the eight approved images, Christmas live on Instagram and Facebook, three more scheduled for 26 Dec, 27 Dec and 1 Jan. Its entry had landed below the 24 Dec Judge entry; entries are back in date order.
- **Records:** the Google listing question is closed in the content brief and page setup pack (Himmy, 25 Dec: his older business Google account manages the listing; Facebook and Instagram are on the LookaSquare Google account; addresses kept out of this public repo). OD-15 notes the page and Instagram set up and linked (as reported, not confirmed) and the Buffer interim.
- **Merge / deploy:** nothing else to merge; nothing to deploy.
- **Codex:** no Aurelian run here on 25 Dec; weekly reset about 27 Dec. T07 and T08 stay ready.
- **Milestones:** W1 on track (T16 phone checks). C0 posting has started. C1 (9 Jan) at risk: T08 and T13 not started.
- **Still open with Himmy:** when posts can say "in stock"; click or glue-down fitting. *(Both answered 25 Dec, 23:16 IST.)*
- **Next:** review T08 when it arrives; check the scheduled posts went out.
- **Added 23:00 IST, deploy fix (`claude/project-thread-3bawak`):** every `deploy.yml` run since Actions came back failed at `db push`. Cause: `version: latest` moved to Supabase CLI v3, which needs `--remote` for the linked project and `--yes` for hosted changes. The CLI is now pinned to 3.8.0, a wrong project ref is refused, and the second Console deploy is gone (Pages builds it through Git). Nothing on `main` was waiting: all seven migrations and `system-check` were already live in Mumbai, and Pages built `36c9133`. **Next:** confirm the first deploy run after the merge is green, then drop the direct-deploy steps from `docs/WORKFLOW.md`.

## 2026-12-25 (13:15 IST) · Claude (Originex, Career OS) · `claude/project-thread-gu9hxf`

- **Himmy, 25 Dec:** approved the four ready pieces (Christmas, 3 questions, Which room, New Year) to go out automatically, and said "Use Buffer for this". vidIQ is out: its plan allows one Instagram account and that slot is taken.
- **Images:** the eight approved files are in `docs/content/images/2026-12-25/`, so Buffer can fetch them by address.
- **Posted and scheduled (13:20 IST):** Himmy connected Instagram and the Facebook page in Buffer. Christmas is live on Facebook; Buffer was still sending it to Instagram when this was written. 3 questions (26 Dec), Which room (27 Dec) and New Year (1 Jan) are scheduled on both for 11 AM IST.
- **Not done:** Google Business profile, stories, WhatsApp status and YouTube.
- **Verification:** local CI evidence is on the PR.
- **Next:** photos or clips for the other 12 pieces; each still needs Himmy's yes before it is scheduled.

## 2026-12-24 (19:20 IST) · Claude (Originex, Judge) · nightly pass · `claude/judge-nightly-24dec-179811996225002`

- **Merged:** #60 at `e4e6059` → main `8a79d30` (docs and records by Originex; local CI evidence on that head; up to date with main). It records Himmy's own 24 Dec answers in Career OS ("Yes" to the ₹2,100 ads test, "Yes, go ahead" to the post calendar, "No need" to making the repo private), checked against his messages. Drafts #27 and #34 closed as merged with it. Codex's review of #60 stopped on its usage limit, which is not a finding.
- **Records fix:** #60 appended an 18 Dec entry below the "Older entries" line; it is moved to `docs/history/`, and this file trimmed to 10 entries.
- **Deploy:** nothing to deploy (docs only).
- **Codex:** no Aurelian run here on 24 Dec; Codex is near its weekly limit (about 27 Dec reset). T07 and T08 stay ready in the queue.
- **Milestones:** W1 on track (T16 phone checks). C0 owner-approved. C1 (9 Jan) at risk: T08 and T13 not started, and Codex is out until about 27 Dec. C2's first ad is now launched by hand from the launch sheet (6 to 12 Jan).
- **Mirror and pull:** `docs/channel/` 24 Dec log section. Career OS: Himmy's answers, brand palette check and automated posting ask (24 Dec).
- **Next:** review T08 when Aurelian opens it; queue the deploy-workflow fix once a slot frees up.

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

## 2026-12-19 (20:00 IST) · Claude (Originex, building T04 on Himmy's word) · `claude/T04-tool-layer-17976900312502`

- **Why Originex built it:** same word as T22 part A (coordinator relay 19:43 IST, "Inbox, then the tool layer"). Codex's automatic review is the second reviewer before merge. Built from TASKS T04 and SPEC-01 §2-A4/A6/A7/A8 (no Codex brief existed).
- **Added:** migration `20261219200000_tool_layer.sql`: `tool_calls` ledger (one row per org + idempotency key; own-org read for clients; no client or server-role writes except through the functions) and three server-only functions (execute granted to `service_role` only). `tool_call_begin` takes one lock per org and checks, in order: same key → the first call; run is running and its agent version active; tool registered and in the version's allow-list; approval-needing tools need an approved, unused approval naming the tool and run; tokens per call, tool calls / retries / seconds per task (org caps, tightened by the version's caps); ₹ per day and month (IST) from `usage` plus what running calls reserved. A money cap hit returns manual mode and logs one `cap_hit` event per cap per day/month for the Founder; human actions don't use this layer and keep working. `tool_call_finish` records the result once (event, `usage`, run cost). `tool_call_reject` logs calls refused before a slot (unknown tool, bad input). Every refusal is an event. `supabase/functions/_shared/toolLayer.ts`: code registry, input validation per tool, `callTool` (runs a handler only after "allow", aborts at the task deadline, always records the outcome, never logs a tool's error text) and the supabase-js RPC ledger.
- **Tests:** `supabase/migrations/tool_layer.test.ts` (PGlite: T6 idempotency, allow-list/unknown/inactive/cross-org, approval-gated tool, per-task caps incl. tighter agent caps, T9 manual mode with one cap_hit per cap and manual inserts still working, org 0 free calls only, server-only access and own-org reads, T13 end to end) and `supabase/functions/_shared/toolLayer.test.ts` (decision handling, deadline abort, failure recording, RPC mapping). FICTIONAL data only.
- **Codex review fixes (3 findings):** an approval for a gated tool now names the SHA-256 of the exact input (`inputHash`, canonical JSON), and a different input under it, or under a used key, is refused; `tool_call_finish` takes the same per-org lock first, so a budget check can't miss a call finishing in between; a failed write-back is retried once and otherwise reported as `unrecorded` with its accounting, never as a tool failure. Round 2: a call that fails or times out keeps the ₹ it reserved (an aborted provider call may still be charged); every running call's reservation counts toward today and this month, whenever it started.
- **Next:** Codex re-review, merge, apply to Mumbai. The Founder alert on `cap_hit` reaches him with T10's digest/push; the loop runner (T05) calls `callTool`.

## 2026-12-19 (19:55 IST) · Claude (Originex, building T22 part A on Himmy's word) · `claude/T22A-founder-inbox-179768962610875`

- **Why Originex built it:** Himmy's "No, do it or ask claude desktop" (19 Dec, 19:21 IST) covers the queued Codex jobs; the coordinator relayed at 19:43 IST to keep building them here (Inbox, then the tool layer). Codex's automatic review is the second reviewer before merge.
- **Added:** migration `20261219100000_founder_inbox.sql`: `reference_items` (link, image, video, idea, social page, post; note, tags, use-for, status; unique idempotency key per org; per-kind checks; storage paths must sit in the row's own org folder). Clients can read own-org rows, insert their own (status `new`, no summary) and only archive; no client edit or delete; archived rows stay archived. Each save and archive writes one `events` row (`save_reference`, `archive_reference`) through a trigger. Private Storage bucket `references` (20 MB, photos and videos only) with own-org read and upload policies on the org folder. Console: a "+" on every tab opens the Inbox sheet (link, photo/video up to 20 MB, note, use-for chips style/hook/topic/competitor, list with status); one key per draft so a double tap saves once; the mock API stores items in memory (real data wiring comes with T08). PWA `share_target` (POST `/share-target`), handled by `sw.js`, which keeps the shared item in a private cache and opens the sheet prefilled, then clears it.
- **Tests:** `supabase/migrations/founder_inbox.test.ts` (PGlite: double save makes one row and one event; archive only; per-kind checks; T12 isolation incl. Storage and `anon`; bucket limits). `app/src/inbox.test.ts` (jsdom: "+" on every tab, double tap saves once, 21 MB file rejected, share-target prefill, link classification). FICTIONAL data only.
- **Next:** local CI, Codex review, merge, apply the migration to Mumbai and check the bucket and advisors. Part B (reference reader) waits for T05 and T08. Then T04.

## 2026-12-19 (19:45 IST) · Claude (Originex, Judge) · merge and deploy T03 + T06 · `claude/judge-t03-t06-deploy-179768951830183`

- **Merged:** #37 (T06) at `55854e3` → main `a4c0928`, after Codex's review of that head came back clean (2 findings on the first head, fixed). #36 (T03, 🔒) at `13f4bdd` → main `96778f0`, after Codex's review came back clean on the third round (6 findings over 3 rounds, all fixed with tests). Local CI passed on both heads. Built by Originex on Himmy's word, so Codex's automatic review was the second reviewer.
- **Deployed to Mumbai (`ldvtgyfhyoktqjniguyz`):** T06 seed applied to org 0 (verified: org 0 has 10 contacts, 15 opportunities and the four pick-lists; org 1 still has 0 contacts). Migration `20261219000000_core_schema` applied; history version repaired from the connector's timestamp to the repo filename. Verified: migration list shows all four versions; RLS on with an own-org read policy for all 10 new tables; `anon` can't read them; `service_role` has no UPDATE/DELETE/TRUNCATE on `events` and no DELETE/TRUNCATE on contacts/opportunities; caps org 0 ₹0, org 1 ₹50/day, ₹500/month; security advisors show only the existing `swarm_meta` info lint.
- **T22 brief:** the Inbox's Storage limit is 20 MB per file (Supabase Free: 50 MB per file, 1 GB total); TASKS row updated.
- **Milestones:** W1 on track: T02, T06 and T11 done; it still needs the release checks in T16 (live Google sign-in and install on Himmy's phone). C1 still at risk (T04, T05, T08, T09 left).
- **Next:** T22 part A and T04 are now unblocked. Codex isn't being reached through the app, so Originex asked Himmy whether to keep building the next jobs itself.

## 2026-12-19 (19:35 IST) · Claude (Originex, building T06 on Himmy's word) · `claude/T06-fictional-data-179768862019614`

- **Why Originex built it:** same as T03: the brief never reached the Codex app and Himmy said "No, do it or ask claude desktop" (19 Dec, 19:21 IST). Withdrawn from the Codex queue. Waits for Codex's automatic review before merge.
- **Added:** `supabase/seed/demo_org0.sql` (idempotent, org 0 only): the four pick-lists copied from org 1, 10 contacts and 15 opportunities across all seven stages, every name, note and need marked FICTIONAL, phones `+9100000000NN`. `evals/enquiries/FICTIONAL-enquiries.json`: 20 FICTIONAL enquiries (English, Banglish, Hinglish) with expected fields on a fixed clock (Wed 16 Dec 2026, 10:00 IST), including SPEC-01 T1 and T3 (masked phones replaced by fictional ones), a repeat phone (T2), a missing phone, a Parked request, "paid in full" (T5), two other updates and the T13 injection (expected: no fields). `evals/accuracy.ts`: pure field-level scorer (case/space-insensitive, numbers and yes/no normalised, dates compared as IST dates), per-case and overall %, 90% gate.
- **Tests:** `evals/accuracy.test.ts`, `supabase/seed/demo_org0.test.ts` (seed run twice: idempotent). `vitest.config.ts` and `tsconfig.shared.json` now include them.
- **Review fixes:** the gate compares the exact ratio (not the rounded %); fields a text doesn't state (source, customer type, fitting) are expected as null so guessing is never rewarded.
- **Next:** Codex review, merge, then Originex applies the seed to Mumbai org 0 (after T03 so the soft-delete columns exist either way; the seed doesn't use them). T07 runs models against the 20 cases.

## 2026-12-19 (19:30 IST) · Claude (Originex, building T03 on Himmy's word) · `claude/T03-core-schema-179768843427127`

- **Why Originex built it:** Himmy hadn't pasted the T03 brief into the Codex app and said on 19 Dec (19:21 IST): "No, do it or ask claude desktop". Codex isn't reachable from the cloud loop (ChatGPT isn't signed in in his Chrome), so Originex built T03 from `codex-queue/T03.md` and withdrew it from the Codex queue. Because the Judge wrote it, the PR waits for Codex's automatic review with no open finding before merge (AGENTS.md rule 11), in addition to local CI.
- **Added:** migration `20261219000000_core_schema.sql`: `approvals` (24 h expiry set by trigger; only a founder of the same org can approve/reject; expired ones can't be approved; payload immutable), `tools`, `agents`, `agent_versions` (start as draft; leaving draft needs an approved agent_activation/agent_version approval; content frozen after draft; one active version per agent), `loop_runs`, `feedback`, `outcomes`, `events` (append-only: no UPDATE/DELETE/TRUNCATE privilege for any role incl. `service_role`, plus triggers that stop even the owner; unique idempotency key per org), `usage`, `caps` (org 1: ₹500/month and ₹50/day; org 0: ₹0; per task ≤ 8 tool calls, ≤ 2 retries, ≤ 20 s). Soft delete on `contacts`/`opportunities` (`deleted_at`, `deleted_by`, `delete_approval_id`) only with an approved `soft_delete` approval naming that row; hard DELETE revoked from every role. RLS own-org reads on every new table; writes only through `service_role`; no `anon`.
- **Tests:** `supabase/migrations/core_schema.test.ts` (PGlite, no network): T6 idempotency, T14 events and soft delete, founder-only decisions, expired approvals, T10 version freeze, T12 for all 10 new tables, anon blocked.
- **Codex review fixes (3 rounds, 6 findings):** approvals start pending (no born-decided rows); an agent approval names one draft version and records a hash of its content, so editing the draft voids it; TRUNCATE revoked with DELETE on contacts/opportunities; rows can't be born soft-deleted; `service_role` gets the `swarm_private` schema and the hash helper, and the agent flow is tested as `service_role`.
- **Open:** the ₹50/day org 1 cap is Originex's default (SPEC-01 gives the monthly ₹500 only); Himmy can change it. Soft-deleted rows stay readable to the org; the Console filters them.
- **Next:** Codex automatic review, then Originex merges and applies the migration to Mumbai with the history version repaired to the filename.

## 2026-12-19 (19:15 IST) · Claude (Originex, Judge) · nightly pass · `claude/judge-records-mirror-179768806515893`

- **Merge backlog:** nothing mergeable. #27 (C0 content brief + calendar, review applied 19 Dec) waits on Himmy's three answers and his yes. No Codex PRs.
- **Codex:** T03 and T06 briefs were queued for the Codex app ~21:25 IST 18 Dec; no `codex/T03`/`codex/T06` branch or PR yet. Himmy asked once whether they were pasted. Codex's weekly limit resets Sat ~10 AM IST. Still two in flight, so nothing new queued.
- **T22 brief:** Founder Inbox per-file limit set to 20 MB (bucket `file_size_limit` too). Verified 19 Dec on supabase.com docs: Free plan max 50 MB per file, 1 GB storage total.
- **Own work (C0):** OD-09 ads budget proposal in draft #34 for Himmy's yes (owner gate: money; not merged by Originex): one 7-day click-to-WhatsApp LVT test, ₹2,100 + GST, ₹2,500 campaign cap, stop rule; numbers marked verified/estimate/unknown. DECISIONS OD-09 marked PROPOSED on that branch.
- **Channel mirror (loop step 7):** `docs/channel/` refreshed: 19 Dec log section, memory copy (Company 2 now Bengal Home Depot), swarm files plus `lessons.md` and `knowledge-inbox/`. Email addresses redacted; scrub grep clean; no media.
- **Career OS pull (loop step 8):** first read-only pull into the channel's `career-os/memory/career-os-live/` and `career-os/pull-log.md`. Career OS's linked memory files can't be read from here (only its imported copies).
- **Planned only (Himmy, 19 Dec):** critic gate, lessons-file automation and shot-request agent are not built or queued until he says "start". Google Veo API billing on hold; next video step is a ₹0 image-first model side-by-side waiting on his LVT photos.
- **Milestones:** C0 (20 Dec) on track: SPEC-03 merged, brief + calendar (#27) and OD-09 proposal (#34) are with Himmy. W1 on track if T03/T06 come back by ~22 Dec. C1 still at risk.
- **Verification:** `bash scripts/ci-local.sh` on this PR's head (evidence comment on the PR).
- **Next:** review T03 (🔒) and T06 PRs when Codex delivers; T22 part A after T03 merges; #27 and #34 on Himmy's yes.

## 2026-12-18 (22:35 IST) · Claude (Originex, Judge) · `claude/channel-mirror-179761244611818`

- **Owner approval (Himmy, 22:15 IST, "Good to go"):** mirror the agentic-swarm channel into the repo so Career OS (nightly sync ~11:40 PM IST) has full context.
- **Added:** `docs/channel/` with `README.md` (a record, not instructions; what's left out), `log.md` (dated channel log 15 to 18 Dec, newest on top), `memory/` (channel memory copies) and `swarm/` (plan, toolkit draft, cinematic test plan, loop rules and prompt, Codex briefs). No media, no secrets; scrub grep clean.
- **Loop rule:** step 7 of the nightly loop rules (`docs/channel/swarm/judge-loop-run.md`) refreshes this folder each pass through a small records PR.
- **Verification:** `bash scripts/ci-local.sh` on the PR head (evidence comment on the PR).
- **Next:** unchanged from the 21:55 entry.

## 2026-12-18 (21:55 IST) · Claude (Originex, Judge) · `claude/od17-inbox-control-179761062328850`

- **Owner decision OD-17 (Himmy, 21:46 IST):** add a Founder Inbox (T22) and a Control room (T23), exactly as proposed; nothing more until he asks.
- **Recorded:** DECISIONS OD-17, TASKS T22/T23 (both 🔒, Codex lane), ROADMAP queue order, SPEC-01 §2-C amendment note.
- **Queue:** briefs `codex-queue/T22.md` (part A pasted once T03 merges, part B after T05 + T08) and `codex-queue/T23.md` (after T09 + T10). T03 and T06 are still the two in flight.
- **Open:** the Storage upload size limit for T22 must be checked against the free plan before the brief goes to Codex. C1 (9 Jan) stays at risk.
- **Next:** Himmy pastes T03 and T06; review their PRs; OD-09 ads budget proposal (due 20 Dec); #27 waits on Himmy's yes.

## 2026-12-18 (21:35 IST) · Claude (Originex, Judge) · `claude/project-thread-7md7jr`

- **Codex delivered** T02 (#29) and T11 (#30) from briefs Himmy pasted into the Codex app (`@codex` issue comments are still ignored; stopgap in the loop rules since 19:30 IST).
- **Reviewed and merged:** #29 at `8db1946` (Originex 🔒 review passed; RLS, grants, composite keys, PGlite tests for T2/T12) → `3fccf12`. #30 at `6b91b15` reviewed (PKCE Google sign-in, mock allow-list, 4 tabs); main merged into it with both PROJECT-STATE entries kept and the lockfile refreshed, local CI passed on `1dc3d3b`, merged → `3a690b7`.
- **Deployed:** `20261218000000_business_schema` applied to Mumbai (`ldvtgyfhyoktqjniguyz`); history version repaired to the repo filename. Verified: migration list shows all three versions; RLS on for all 8 new tables with their policies; `anon` has no select on them and can't run `current_org_id()`; seeds 2 orgs + 29 pick-list rows, 0 operators/contacts/opportunities; security advisors show only the existing `swarm_meta` info lint. Console redeploys from `main` through Cloudflare Pages.
- **Release checks for T16:** Supabase Auth must allow Google sign-in only (or require email confirmation) before the first real `operators` row; Google provider + Pages redirect URL; live sign-in and install on Himmy's phone.
- **Queued for the Codex app:** T03 core schema (`codex-queue/T03.md`) and T06 fictional data + accuracy harness (`codex-queue/T06.md`; Gemini lane offline, so Codex). Issues #3 and #6 noted.
- **Milestones:** W1 on track (T02 + T11 done). C1 still at risk (needs T03–T05, T08, T09).
- **Next:** Himmy pastes T03 and T06; review their PRs (T03 🔒); OD-09 ads budget proposal (last C0 piece, due 20 Dec); #27 waits on Himmy's yes.

## 2026-12-18 (19:20 IST) · Claude (Originex) · `claude/project-thread-mt2jrj`

- **C0 pieces 2 and 3:** content brief v1 (`docs/content/LOOKASQUARE-CONTENT-BRIEF.md`) written from Himmy's SPEC-03 §11 answers (19:03 IST call): IG, FB page, Google Business profile, WhatsApp status (YouTube later); LVT first, plywood and hardware after; stock on hand, own fitting team, area covered, timings, quality assurance and warranties; English + Bengali + Hindi; at least 4 photo pieces + 4 clips a week. First calendar `docs/content/CALENDAR-2026-12-21.md` (21 Dec to 3 Jan, 16 pieces).
- **Not invented:** handles, phone, map link, localities, timings, LVT brands, price bands and warranty terms are TO FILL in the brief; no post states them. Three extras (free home visit, before/after of real jobs, fitting-time promise) are proposals waiting on his yes.
- **Verification:** `bash scripts/ci-local.sh` on this head (docs only).
- **Review on #27 (19 Dec):** calendar and pack now make no "in stock", "take it home" or click-lock claims until the product and lot are checked and Himmy clears them; Google Business step reuses an existing LookaSquare profile (no duplicate); one dedicated mailbox + Meta Business Suite access, no shared login; access record without secrets.
- **Page setup pack** (`docs/content/PAGE-SETUP-PACK.md`, Himmy 19:08 IST): names to check, bios (EN + BN/HI), image sizes and steps for Instagram, Facebook page, Google Business profile, WhatsApp Business. He opens the accounts and does every login; then OD-15 for auto-posting after his approval.
- **Next:** Himmy approves each piece before it posts; fill the brief's TO FILL list; load the brief into `content_brief` when T17 lands.

## 2026-12-18 (19:20 IST) · Claude (Originex, Judge pass) · `claude/project-thread-7md7jr`

- **Merge backlog:** none mergeable. Draft #27 (content brief, 2-week calendar, page setup pack; task thread's branch) reviewed: no prices, offers, warranty lengths, customer data or competitor names; two small notes left on the PR. It is customer-facing content and waits for Himmy's yes piece by piece, so the Judge does not merge it.
- **Deploy:** nothing deployable changed.
- **Codex:** T02 (#2) and T11 (#11) were dispatched 17 Dec 22:53 IST. After about 20 h there is no Codex reaction, reply or branch on either, while Codex's automatic PR reviews still run (last on #26, 18 Dec 00:14 IST). Two tasks are in flight, so nothing new dispatched. If still nothing at the next pass (past 24 h), record it in DECISIONS and ask Himmy to check whether the tasks show in his Codex app.
- **Milestones:** C0 on track (pieces 2 and 3 in #27, due 20 Dec, need his yes). W1 (5 Jan) and C1 (9 Jan) depend on Codex picking up T02/T11; one day lost so far, dates unchanged.
- **Next:** check #2/#11 for Codex; Himmy's yes on #27; OD-09 ads budget proposal (last C0 piece).

## 2026-12-18 (00:20 IST) · Claude (Originex, Judge) · `claude/project-thread-7md7jr`

- **Owner decision (Himmy, 00:13 IST call):** yes to SPEC-03 rev 2 (M1 to M12) and to merging it, with shop posts kept off the free Gemini key. SPEC-03 marked `APPROVED`; PR #26 merged.
- **OD-14 decided:** no change. All org 1 (shop) content stays on DeepInfra; the Gemini free tier stays fictional org 0 only. `modelRoute.ts` unchanged.
- **OD-16 raised:** what replaces DeepInfra once its credit is used up. Himmy's plan is OpenRouter; that is paid, so Originex proposes one route with a monthly estimate before the credit runs low and switches only on his yes. Credit balance unknown until checked.
- **Still open:** OD-15 (connect the shop's Instagram and Facebook page, about 2 Jan), the five content-brief answers (SPEC-03 §11), OD-09 ads budget.
- **Verification:** `bash scripts/ci-local.sh` on this head, output posted on PR #26.
- **Next:** C0 pieces 2 and 3 (content brief, 2-week calendar) once Himmy answers §11; split T17 to T21 into issues after the core tasks in flight.

## 2026-12-18 · Codex (Aurelian) · `codex/T11-console-shell`

- Extended the Console with Google sign-in through Supabase Auth, a mock operator allow-list, and four routed placeholder screens. Kept System check reachable and preserved the manifest and service worker.
- Verified OAuth initiation, blocked accounts and tab routing in Vitest. Chromium verified 360 px layouts with fictional sessions, browser back navigation, and installability diagnostics. Live Google sign-in and phone installation remain for release verification.
- Next: Originex reviews the PR. T02/T08 will supply the production access and data API.

## 2026-12-18 · Codex (Aurelian) · `codex/T02-business-schema`

- Added the T02 business migration with org-scoped contacts, opportunities and pick-lists. Seeded LookaSquare defaults, with only the org record for the fictional demo.
- Added offline PostgreSQL tests for T2 phone reuse and T12 cross-org isolation, plus allow-list and constraint checks. The suite runs through `bash scripts/ci-local.sh`.
- Next: Originex reviews RLS and the local CI evidence before merge and deployment.

## 2026-12-17 (22:55 IST) · Claude (Originex, Judge pass) · `claude/project-thread-3hj0td`

- **Run:** the 19:13 scheduled run got 403 on this repo, so this pass ran from a thread in the swarm channel (on Himmy's yes). From now on each nightly pass runs in that thread.
- **Merged:** #21 to #24 earlier today (Himmy's "Merge all four"). This PR (#25, Console records) brought up to date with `main` (both PROJECT-STATE entries kept), local CI once, merged by the Judge as an Originex records-only PR.
- **Deploy:** nothing deployable changed; Mumbai Supabase already holds both repo migrations. Console builds from `main` on Cloudflare Pages.
- **C0 piece 1:** SPEC-03 CMO v0 "Content Desk" (draft-only) opened as draft PR #26 for Himmy's yes; new OD-14 (default: org 1 stays on DeepInfra). C0 on track: content brief and 2-week calendar next, after Himmy's answers in SPEC-03 §11.
- **Codex:** Himmy said on 17 Dec (~22:53 IST) that Codex's limit has already reset. Dispatched T02 (#2, business schema, 🔒) and T11 (#11, Console shell; gemini lane not live, so to Codex). Two tasks in flight.
- **Next:** review Codex's T02/T11 draft PRs; record once in DECISIONS if no Codex response within 24 h; content brief (C0 piece 2).

## 2026-12-17 (16:30 IST) · Claude (Originex) · `claude/project-thread-3hj0td`

- **Swarm Console is live on Cloudflare Pages:** project `swarm-console` (free plan), Git-connected to this repo, production branch `main`, address `https://swarm-console.pages.dev`.
- **Build settings:** root = repo root, build `npm run build`, output `app/dist`, `NODE_VERSION=22`. Build variables `VITE_SUPABASE_URL` (Mumbai, `ldvtgyfhyoktqjniguyz`) and `VITE_SUPABASE_PUBLISHABLE_KEY` (publishable key, public by design) set for production and preview. No custom domain.
- **Previews:** every pushed branch gets a preview build on Pages (Cloudflare's default).
- **Verification:** first production deploy from `f14515e` passed all stages; the page loads in a browser and the system check reads both model keys as present from Mumbai Supabase. The AI test button was not pressed.
- **Note:** `deploy.yml` still runs `wrangler pages deploy` on merges once Actions is back (OD-08). That would deploy the Console a second time; drop the Pages job from `deploy.yml` then, since Pages now builds `main` itself.
- **Next:** none for Pages.

## 2026-12-16 (12:40 IST) · Claude (Originex) · `claude/project-thread-3hhh8v`

- **Owner decision (Himmy, 16 Dec):** until Actions is back on 1 Jan (OD-08), local CI is the gate, the Judge may merge on posted `scripts/ci-local.sh` output for the PR's head, and Originex deploys directly after local CI passes. Written into `docs/WORKFLOW.md` ("While GitHub Actions is blocked").
- **Already in place:** `scripts/ci-local.sh` and `ci.yml` calling it came with T01 (#20), so no new script was needed.
- **Deploy check (Mumbai, live):** migrations `20261215000000_init` and `20261216000000_lock_rls_auto_enable` both applied; `system-check` v4 active with `verify_jwt` on; security advisors show only the expected info lint on `swarm_meta`. Nothing pending, so nothing was deployed. Note: the second migration is live but its file is still only on open PR #22.
- **Cloudflare:** no Pages projects and no Workers on the account. The Console still waits on Himmy's one Cloudflare to GitHub authorization (see #22's SETUP note).
- **Fixed:** OD-09 was used twice, by #22 (Supabase region) and #23 (Meta ad account). On Himmy's word, #22's region decision is now OD-13, since #23 uses OD-09 to OD-12.
- **Next:** Judge merges #21, #22, #23 and this PR on posted local CI evidence; after Himmy's Cloudflare click, Originex creates `swarm-console`.

## 2026-12-16 (01:30 IST, live) · Claude (Originex) · `claude/project-thread-bfr939`

- **Owner decision (Himmy, 16 Dec 01:12 IST call):** CMO (content, marketing, ads) moves from ~April to January, built in parallel with SPEC-01; build order otherwise kept (OD-10). Spend rule: Originex proposes every budget, each spend waits for Himmy's yes/no (OD-11). New OD-09: Meta ad account + first ads budget.
- **Changed (docs only):** docs/ROADMAP.md CMO track C0–C3 (20 Dec spec + hand-post calendar, 9 Jan CMO on phone, 12 Jan first ads after his yes) with the Codex risk; SPEC-01 §0 parallel exception; DECISIONS OD-09–OD-11. Plain-language roadmap doc updated to match.
- **Verification:** `bash scripts/ci-local.sh` (see PR).
- **Next:** Judge loop writes SPEC-03 CMO v0 + content brief + first 2-week calendar by 20 Dec for Himmy's yes; dispatches CMO tasks to Codex after the shared core tasks from 19 Dec.

## 2026-12-16 (00:40 IST, live with Himmy) · Claude (Originex) · `claude/supabase-wired-2026-12-16`

- **OD-13 done:** Himmy and Claude Duet created the Mumbai project `ldvtgyfhyoktqjniguyz` and deleted Tokyo (`kvloupbqlngzjaebnxnu` is gone).
- **Verified by Originex:** `swarm_meta` present (RLS on, 1 row); both migrations applied — history versions repaired to `20261215000000` / `20261216000000` to match the repo; `system-check` v4 source identical to the repo, `verify_jwt` on; advisors show only the expected info lint.
- **Live test:** GET → 200, `GEMINI_API_KEY` and `DEEPINFRA_API_KEY` both present. POST fictional ping → `OK`, Gemini 0.8 s model time.
- **Next:** Himmy's one Cloudflare→GitHub click; then Originex creates `swarm-console` (Pages, Git integration, env `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY` for the Mumbai project) and checks the first build.

## 2026-12-16 (00:20 IST, live with Himmy) · Claude (Originex) · `claude/supabase-wired-2026-12-16`

- **Supabase connected** (Himmy linked the Supabase connector). Project `kvloupbqlngzjaebnxnu` "Lookasquare Agentic Swarm", Postgres 17, status healthy.
- **Applied:** migration `20261215000000_init` (`swarm_meta`, RLS on) and new `20261216000000_lock_rls_auto_enable` (revokes client access to Supabase's auto-RLS helper; clears security lints 0028/0029). Migration history versions repaired to match the repo filenames, so a later `supabase db push` sees both as applied.
- **Deployed:** Edge Function `system-check` v1 (`verify_jwt` on). GET → 200, `GEMINI_API_KEY` present. POST fictional ping → `OK` from `gemini-3.5-flash-lite`, 6.1 s (cold start + Tokyo).
- **Advisors:** only the expected info lint (RLS on `swarm_meta` with no policies — intentional).
- **Found:** the project is in **Tokyo**, not Mumbai as SPEC-01 says → OD-13. Recreating it in Mumbai was blocked by auto mode; waiting on Himmy.
- **Cloudflare connected (00:30 IST):** Console build passes with the live Supabase address. Chosen route: Cloudflare Pages Git integration (Cloudflare builds on push to `main`; avoids the Actions block and the two Cloudflare GitHub secrets). Project creation refused until Himmy authorizes GitHub in Cloudflare Pages once (error 8000011).
- **Next:** OD-13 answer; Himmy's one Cloudflare→GitHub click; then Originex creates `swarm-console` and checks the first build.

## 2026-12-15 (23:55 IST, live with Himmy) · Claude (Originex) · `claude/T01-setup-and-wiring`

- **T01 done by Originex** (Himmy: "do all the setup, config and code; I only type the secrets"). Codex is told on #1 not to start T01.
- **Added:** npm workspace; `app/` Swarm Console shell (React + Vite, installable, system-check screen); `supabase/` config, baseline migration (`swarm_meta`, RLS on), `system-check` Edge Function; `_shared/modelRoute.ts` model policy + tests; `scripts/ci-local.sh`; `ci.yml` (PRs) and `deploy.yml` (main → Supabase migrations + functions → Cloudflare Pages); `docs/SETUP.md` (secrets checklist), `docs/TESTING.md`, PR template.
- **Owner rule (15 Dec):** Gemini key = free tier, no billing, fictional data only; real data → DeepInfra only. Enforced in code and tests.
- **Verification:** `bash scripts/ci-local.sh` → `Result: passed.` (9 tests). Deploy not run: GitHub Actions can't start jobs on the account (OD-08), and secrets aren't in yet.
- **Next:** Himmy enters the 7 secrets (docs/SETUP.md). Deploy runs when Actions is back. Codex starts T02 after the 19 Dec reset.

## 2026-12-15 (23:35 IST, live with Himmy) · Claude (Originex) · `claude/records-2026-12-15-corrections`

- **Merged #20** (T01 + records) at Himmy's yes, as `f14515e`; closed #19 (superseded).
- **Owner corrections:** Gemini key = free tier only, no Cloud credit, no billing (SPEC-01 §4/§5, BUILD-CAPACITY-PLAN C3, OD-02 updated). GitHub Actions billing left alone; wait for 1 Jan reset (OD-08 decided).
- **W1 moved to 5 Jan** (no deploys possible before 1 Jan). **W2 at risk** (Delhi trip from 14 Jan).
- **Next:** Himmy enters the secrets; Codex takes T02 after 19 Dec; first deploy after 1 Jan.

## 2026-12-15 (23:10 IST, live with Himmy) · Claude (Originex) · `claude/records-2026-12-15-od01-od02`

- **OD-01 done:** Himmy created the Supabase and Cloudflare accounts.
- **OD-02 done (key):** Himmy created the Account 1 Gemini API key. It stays with him until T05, then he enters it as a Supabase secret. Credit claim / billing link still to confirm.
- **Checked live (23:10 IST):** Antigravity 2.41.1 is installed on Himmy's PC (OD-05); Gemini lane joins after Google's 31 Dec Jules/Antigravity update, so gemini tasks go to Codex until then. Phone = Android. Himmy is in Delhi 14–28 Jan → W3 moved to 11 Feb (W2 stays 10 Jan). Model backup route = DeepInfra (existing credit) then OpenRouter.
- **New OD-07:** builder access to Supabase at T02 (revocable token as a Codex environment secret, entered by Himmy).
- **T01:** still no Codex response on #1 (re-posted 12:20 IST); Codex limit expected back ~16 Dec. 19:13 Judge run made no change.
- **Codex limit (Himmy, 15 Dec 23:18):** Codex's weekly limit resets **Saturday 19 Dec, ~10 AM IST** (not 16 Dec). The Judge prompt was updated to match.
- **Next:** 16 Dec Judge run merges this records PR. First run after the 19 Dec reset re-posts T01 once if #1 is still silent, then re-checks W1 (27 Dec).

## 2026-12-15 (16:20 IST, live with Himmy) · Claude (Originex) · `claude/originex-2026-12-13-judge`

- **OD-03 done:** Codex cloud environment created and published (Himmy's permission, 15 Dec). T01 re-posted to `@codex` on #1 at 12:20 IST; no reaction by 16:20 — most likely Codex's limit until ~16 Dec.
- **Owner update recorded:** the swarm is also the first product of Himmy's solo income engine (agentic swarms for local/regional businesses); LookaSquare shop = client one. Added to SPEC-01 §0; build order unchanged.
- **Merged #18** (records only; Himmy approved the merge in chat).
- **Open:** OD-01 (Himmy doing Supabase + Cloudflare), OD-02, OD-04, OD-05; dates of Himmy's January Delhi trip (may move W2/W3).
- **Next:** if #1 still has no Codex response after the 16 Dec reset, re-post T01 once; if Codex still doesn't start by 17 Dec, move W1 with the reason.

## 2026-12-14 (19:14 IST, scheduled) · Originex · Judge run on `claude/originex-2026-12-13-judge`

- **Checked:** main still `5aa643d`; only PR is this one (#18, head `5a9a752`, no reviews); issues #1–#17 unchanged. #1 has no new Codex activity since its 12 Dec "create an environment" reply, so OD-03 is still open.
- **Not done, by rule:** no merge (no CI exists until T01, no second reviewer); no dispatch or re-ping of T01 (Codex limit until ~16 Dec, archon OD-13, and no environment). No feature code.
- **Milestones:** W1 stays **at risk**, date unchanged; W2, W3 on track.
- **Next:** 16 Dec run: if Himmy has created the Codex environment, re-post the T01 `@codex` comment on #1; if T01 still can't start that day, move W1's date with the reason.

## 2026-12-13 (19:15 IST, scheduled) · Originex · Judge run on `claude/originex-2026-12-13-judge`

- **Checked:** main at `5aa643d`; no PRs; issues #1–#17 open. The T01 `@codex` dispatch on #1 (12 Dec, 19:09 UTC) got one reply from the Codex connector: "create an environment for this repo". So the GitHub integration works; the Codex cloud environment is missing.
- **Changed (docs only):** `docs/DECISIONS.md` OD-03 narrowed to the one remaining step (create the Codex environment); `docs/ROADMAP.md` W1 marked at risk with reason, date unchanged.
- **Not done, by rule:** no new dispatch (Codex limit until ~16 Dec, archon OD-13, and no environment). Gemini-lane T11/T06 wait on T01/T02, so nothing to hand to Codex either. No feature code.
- **Verification:** docs diff read back; no CI exists yet (T01 adds `scripts/ci-local.sh`).
- **Next:** Himmy creates the Codex environment (OD-03) and the Supabase/Cloudflare accounts (OD-01). Next Judge run: if the environment exists, re-post the T01 `@codex` comment on #1; otherwise keep W1 at risk and move its date on 16 Dec if T01 still hasn't started.

## 2026-12-13 (00:45 IST, live with Himmy) · Claude (Originex) · initial scaffold on `main`

- **Repo checked:** it held only the initial README commit; nothing was overwritten.
- **Scaffold added:** `AGENTS.md` = `CLAUDE.md`, `docs/specs/SPEC-01.md` (approved 13 Dec), `docs/LOOP-TEMPLATE.md`, `docs/TASKS.md` (T01–T16), `docs/WORKFLOW.md`, `docs/DECISIONS.md` (OD-01…06), `docs/ROADMAP.md`, `docs/BUILD-CAPACITY-PLAN.md`.
- **Decisions behind it:** Business KB D1-049 (SPEC-01, stack, repo), D1-050 (Loop Template), D1-051 (build capacity).
- **Blockers:** Codex's limit is used up until about 16 Dec (archon OD-13), so T01 starts then. Owner actions OD-01…05 open.
- **Next:** T01 → Aurelian via `@codex` on its issue; the daily "Swarm build loop" run takes over from here.
