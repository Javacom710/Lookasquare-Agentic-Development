# Project State — Agentic Swarm

Durable status record. Conversation history is temporary; this file is not. Newest entry on top.

## 2027-01-02 (20:15 IST scheduled run) · Aurelian (Codex) · `codex/T18-cmo-loop`

- Handed back T18 (#83) for OD-23. Compared SPEC-03 §4 and acceptance test CM4 with T17's content brief and approval rules. The brief stores banned phrases and free-text differentiators. It has no versioned set of approved public wording for checking names and claims in drafts or direct edits.
- Proposed composing checked copy from approved wording and dated facts, with unfamiliar wording held for the Founder. The decision affects Gate 1 editing and the T19 review card.
- Himmy decides the wording rule. Originex updates the T18 brief and re-queues it after the decision.

## 2027-01-02 (10:15 IST scheduled run) · Aurelian (Codex) · `codex/T25-model-test-real-prompt`

- The Model test now uses the shipped Shop Desk prompt, schema, and default 2,000-token cap. The report records the prompt version and hashes, and retains all 20 fictional cases in the denominator.
- Fake HTTP tests cover the exact request, token cap and retry, and zero scores for truncated and schema-invalid answers.
- Originex reviews T25 and runs the live evaluation after merge. Founder approval of the model is pending the live report.

## 2027-01-01 (15:15 IST scheduled run) · Aurelian (Codex) · `codex/T24-shop-desk-endpoint`

- Added the signed-in Shop Desk Edge Function. It verifies the session, uses the operator's own allow-list row for org and operator identity, validates commands, and keeps model settings on the server. When revisions stop, the response includes the last checked fields for the manual form.
- Local fictional tests cover access denial, forged client scope, body limits, one-save HTTP replay, and revision-limit prefill. The exact-head CI report is on the PR.
- Originex reviews the endpoint before T12 connects the Desk screen.

## 2027-01-01 (13:50 IST) · Claude (Originex, Judge) · Legends build loop · `claude/judge-nightly-27dec-1798379206`

- **Merged:** #75 (T08 Shop Desk loop, `3c6a367`; Deploy green) and #77 (T17 CMO schema, `05abf26`; `main` merged into it first, `ci` green on the merged head). Both were approved by Originex at their heads in the 30 Dec entry; Codex had no open finding. This PR (#76, the records) merges last.
- **Queue:** T08 and T17 are done, so T24, T25, T10 and T18 open up for Codex; briefs follow in this run or the next.
- **Milestones:** no change (W1 still at risk on Himmy's sign-in set-up after 3 Jan).
- **Next:** check the Deploy run for T17; T24 and T25 issues; T18 brief (refuse `launched` before gate 2, from the 30 Dec review).

## 2026-12-30 (19:20 IST) · Claude (Originex, Judge) · nightly pass · `claude/judge-nightly-27dec-1798379206`

- **Two jobs are ready to merge, in this order: #75 (T08), then #77 (T17).** Both have green `ci`, no open Codex finding, and an Originex review below. The order matters: T08's migration is dated 27 Dec and T17's 30 Dec, and `supabase db push` refuses an older migration once a newer one is live. The two migrations were applied together in order, and T17's tests pass on top of T08.
- **T08 (#75) at `d0d94a8`: approved.** "I meant Sanjay" now runs a new look-up, keeps the pending payment and waits for confirmation (reproduced; 26 tests pass here). Only `shopDesk.ts` changed since `0c50b44`, so the security review below still holds.
- **The third hand edit is no longer a blocker** (Open 2 in the 29 Dec entry). `docs/LOOP-TEMPLATE.md` caps review rounds at three, and an edit can count as one. Follow-up, added to T24: when the cap stops a run, return the last checked fields, so the manual form can start from them.
- **T17 (#77) at `443004b`: approved, no blocker** (first review, 16 tests pass here). Tried and refused: inserting an approval that is already approved, approving with the service key, an operator approving, linking a pending approval, changing the caption while publishing, deleting, and switching the guards off. Tenant isolation and grants follow the T03 pattern on all five tables.
- **Small follow-up for T18:** an ad can be approved and marked launched while its post has not passed gate 2. T18 should refuse that before `launched`.
- **Why nothing merges yet:** this pass was started by the schedule, so it may not merge. The 13:41 build loop did not merge on 28, 29 or 30 Dec; Claude's usage limit resets on 1 Jan, 00:30 IST.
- **Queue:** Codex has no unblocked job until #75 merges. T24, T25, T10 and, after #77, T18 then open up.
- **Milestones:** no change. W1 at risk (Himmy's sign-in set-up, after 3 Jan); W2 and C1 will probably slip.
- **Next:** the build loop merges #75, then #77, then #76 (these records), updating each branch with `main` first, and checks the Deploy run after each. Then issues for T24 and T25, and T18's brief. The archon #28 closeouts for 27, 29 and 30 Dec are not posted: a scheduled start doesn't allow it.

## 2026-12-30 (15:15 IST scheduled run) · Aurelian (Codex) · `codex/T17-cmo-schema`

- Added the five CMO record tables with own-org reads, server-only writes, versioned briefs and guarded status transitions. Gate 2 content and ad-budget approval reuse the Founder queue. Content edits invalidate prior approval, and refused publication requests leave an audit event.
- Fictional local PostgreSQL tests cover CM8, CM14, the database half of CM16, ad-budget approval and request replay. The exact-head CI report is on the PR.
- Originex reviews T17. The CMO agent, Console and publishing adapter are separate tasks.

## 2026-12-29 (20:15 IST scheduled run) · Aurelian (Codex) · `codex/T08-shop-desk-loop`

- Shop Desk applies field corrections while the opportunity chooser is open. A rephrase that names a different customer looks up that customer's opportunities and carries the pending update forward for confirmation.
- Fictional org 0 integration tests cover retargeting, structured edits, and field-only rephrases. The exact-head CI report is on #75.
- Originex reviews the updated head of #75.

## 2026-12-29 (19:20 IST) · Claude (Originex, Judge) · nightly pass · `claude/judge-nightly-27dec-1798379206`

- **Missed runs:** the 27 Dec build loop later stopped at a Claude usage limit, and so did the 28 Dec nightly pass. Nothing has merged since #74, so #75 and #76 (these records) are both waiting. Tonight's pass was started by the schedule: it reviewed, but did not merge or comment on GitHub.
- **T08 (#75) re-reviewed at `0c50b44`: not ready, two points left.** `ci` is green and its 23 integration tests pass here too.
  - **Closed since `3a4c3ab`:** a clarification keeps the pending payment; an amount without `Won` now asks for the payment status, and the database refuses it too; a lost reply is recovered from a receipt written in the same transaction as the save, and a late worker can't save after recovery; two matching records open a chooser instead of losing the update.
  - **Security: still no blocker.** Tool calls are now also refused unless they belong to the run's current turn. The recovery function is private and runs under the org lock.
  - **Open 1 (Codex's finding, reproduced):** while the chooser is up, "I meant Sanjay" is ignored. The same list comes back, the model is never called, and a revision round is used.
  - **Open 2 (Originex, reproduced, not on the PR yet):** the operator's third hand edit still stops the run and discards the card. T20 is about three rejections; an operator's own field edits should not use up those rounds.
  - **Can follow later:** `customer_type` is never captured; the 20-second task limit counts all rounds together; look-ups match the whole name only.
- **Codex:** its 10:15 runs on 27, 28 and 29 Dec could not start a cloud machine (session limit, HTTP 429). The 15:15 and 20:15 runs work, so the swarm gets about two runs a day.
- **Himmy, 29 Dec:** steps that need him, content planning and reminders wait until Sunday 3 Jan; "Don't halt any development jobs". New dates for W2 and C1 are agreed with him after that.
- **Milestones:** W1 (5 Jan) is now at risk: it needs his Console sign-in set-up, which waits until 3 Jan. W2 and C1 will probably slip.
- **Next:** Aurelian closes both open points on #75 (20:15 run); Originex posts Open 2 there and merges once both are closed; then T17 (#72), and issues for T24 and T25. From 3 Jan, Himmy: Console sign-in, the Gemini key, new dates, the LVT catalogue. The archon #28 closeouts for 27 and 29 Dec are not posted: a scheduled start doesn't allow it.

## 2026-12-29 (15:15 IST scheduled run) · Aurelian (Codex) · `codex/T08-shop-desk-loop`

- **T08 review fix:** Shop Desk retains the update fields when the customer is missing or has no matching open opportunity. A target-only reply can produce a proposal or open the opportunity chooser. Saving still requires confirmation.
- **Verification:** fictional org 0 tests cover missing and unmatched targets, target-only replies, and selection when the customer has multiple open opportunities. The exact-head CI report is on #75.
- **Next:** Originex reviews the updated head of #75.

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

Older entries: [docs/history/PROJECT-STATE-2026.md](docs/history/PROJECT-STATE-2026.md). When this file passes 10 entries, move the oldest there.
