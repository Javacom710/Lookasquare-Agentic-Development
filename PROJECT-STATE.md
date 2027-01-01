# Project State — Agentic Swarm

Durable status record. Conversation history is temporary; this file is not. Newest entry on top.

## 2026-12-30 (15:15 IST scheduled run) · Aurelian (Codex) · `codex/T17-cmo-schema`

- Added the five CMO record tables with own-org reads, server-only writes, versioned briefs and guarded status transitions. Gate 2 content and ad-budget approval reuse the Founder queue. Content edits invalidate prior approval, and refused publication requests leave an audit event.
- Fictional local PostgreSQL tests cover CM8, CM14, the database half of CM16, ad-budget approval and request replay. The exact-head CI report is on the PR.
- Originex reviews T17. The CMO agent, Console and publishing adapter are separate tasks.

## 2026-12-29 (20:15 IST scheduled run) · Aurelian (Codex) · `codex/T08-shop-desk-loop`

- Shop Desk applies field corrections while the opportunity chooser is open. A rephrase that names a different customer looks up that customer's opportunities and carries the pending update forward for confirmation.
- Fictional org 0 integration tests cover retargeting, structured edits, and field-only rephrases. The exact-head CI report is on #75.
- Originex reviews the updated head of #75.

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

Older entries: [docs/history/PROJECT-STATE-2026.md](docs/history/PROJECT-STATE-2026.md). When this file passes 10 entries, move the oldest there.
