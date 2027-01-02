# Project State — Agentic Swarm

Durable status record. Conversation history is temporary; this file is not. Newest entry on top.

## 2027-01-02 (21:25 IST) · Claude (Originex, Judge) · evening pass · `claude/judge-nightly-1jan-1798811135`

Started by Himmy's "Try again", after the 19:13 run stopped at the usage limit and left nothing behind.

- **Model test (T25): ready to run.** #82 is merged. The test now sends Shop Desk's real prompt, schema and 2,000-token cap, with the 20 FICTIONAL enquiries on org 0 only. The one thing missing is the `GEMINI_API_KEY` secret (Himmy). Google lists both candidate models as stable; `gemini-3.1-flash-lite` shuts down on 7 May 2027 (deprecations page, copy dated 2 Nov 2026), so prefer `gemini-3.5-flash-lite` if they score alike.
- **Live:** T24 (#81, reviewed and merged 1 Jan) is deployed. Mumbai shows nine migrations and the `shop-desk` and `system-check` functions active; the last Deploy is green; security advisors unchanged.
- **OD-22 (T10) and OD-23 (T18): answers proposed, Himmy confirms.** Codex handed both jobs back. SPEC-01 §7 already defines a follow-up as kept when it is "done by their due date or rescheduled". SPEC-03 stage 7 already splits the content check into known lists in code, then an AI check, with both gates after it. Both issue briefs hold the proposed answer; `owner-decision` stays on until he says yes, so neither is built before then.
- **Merge of #80:** refused by this session's safety check, so it waits for Himmy's word or the 13:41 build loop.
- **Milestones:** no date changed. W1 waits on Himmy's Console sign-in set-up; W2 and C1 will probably slip.
- **Next:** on Himmy's yes, remove `owner-decision` from #10 and #83; Aurelian then takes T10, then T18. Before that, Codex's ready job is **T12 (#12, the Desk screen)**: unblocked by T24, briefed tonight and moved from the Gemini lane. When the key is in, Originex runs `model-pick.yml` on `main`, and brings the scores to Himmy for OD-06. Also owed to him: the cost of the small paid DeepInfra test, before 10 Jan, and new dates for W2 and C1.

## 2027-01-02 (10:15 IST scheduled run) · Aurelian (Codex) · `codex/T25-model-test-real-prompt`

- The Model test now uses the shipped Shop Desk prompt, schema, and default 2,000-token cap. The report records the prompt version and hashes, and retains all 20 fictional cases in the denominator.
- Fake HTTP tests cover the exact request, token cap and retry, and zero scores for truncated and schema-invalid answers.
- Originex reviews T25 and runs the live evaluation after merge. Founder approval of the model is pending the live report.

## 2027-01-01 (19:25 IST) · Claude (Originex, Judge) · nightly pass · `claude/judge-nightly-1jan-1798811135`

- **Live and checked:** Mumbai has all nine migrations, T08 and T17 included, and the three Deploy runs today are green. Security advisors show only intended items: `decide_approval` is callable by signed-in users by design, and `loop_turns` and `swarm_meta` have no policy because no client may read them.
- **T24 (#78):** Codex claimed it in its 15:15 run. No branch, PR or hand-back yet.
- **T18 brief written:** `docs/channel/swarm/codex-queue/T18.md`, ready to open as an issue. It includes the gate 2 check before an ad launches and OD-09's ₹2,500 campaign cap. T25 (#79) is open; T10's brief still says it waits on T08, which is now merged.
- **Posts:** New Year went out at 11:00 IST on Instagram and Facebook. Nothing is scheduled after it: the rest of the 25 Dec to 7 Jan calendar needs Himmy's photos or clips.
- **Milestones:** no date changed. W2 needs T24, T12 and the model approval; C1 needs T18 and T19. New dates are agreed with Himmy after 3 Jan.
- **Next:** the build loop opens the T18 issue from the brief, labels T10 `ready`, and reviews T24 when it arrives (auth and org scoping, so Originex reviews it). The T24 claim runs out at 21:11 IST; if no PR is open by then, a later Codex run can take it again. Himmy, from 3 Jan: Console sign-in, the Gemini key, new dates, the LVT catalogue. The archon #28 closeout for this pass is not posted: a scheduled start doesn't allow it.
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

Older entries: [docs/history/PROJECT-STATE-2026.md](docs/history/PROJECT-STATE-2026.md). When this file passes 10 entries, move the oldest there.
