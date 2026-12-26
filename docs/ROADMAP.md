# Roadmap — Agentic Swarm

## What Himmy gets, by when (estimates, set 13 Dec 2026)

| # | What you get | Target | Depends on | Status |
|---|---|---|---|---|
| W1 | The Swarm Console on your phone, running on fictional demo data | ~~27 Dec~~ **5 Jan** | Himmy's secrets (docs/SETUP.md); Actions back (1 Jan); Codex back (19 Dec) | **moved 15 Dec:** Himmy chose to wait for GitHub Actions' monthly reset (OD-08), so nothing can deploy before 1 Jan. T01 done 15 Dec. **On track (18 Dec):** T02 business database live in Mumbai, T11 sign-in shell merged. **19 Dec:** T03 core database and T06 demo data live (built by Originex on Himmy's word); T22 part A (Founder Inbox "+" and phone share) and T04 tool layer merged and live the same evening; left: T16 release checks on his phone. **26 Dec:** automatic deploys work again (#64, Deploy green on `dac3b1b`), so W1 no longer waits on 1 Jan; still on track |
| W2 | Shop Desk live on real shop enquiries: type what came in, tap ✅, get the 9 am digest | 10 Jan | W1, DeepInfra key, OD-06 (needs OD-21 first, 26 Dec) | **at risk** (15 Dec): only 5 days after W1, and Himmy leaves for Delhi on 14 Jan. If it can't land by 13 Jan it moves to 29 Jan, with W3 after it |
| W3 | SPEC-01 exit test passed — 14 days of real use, numbers ready for the case study | ~~24 Jan~~ **11 Feb** | W2 | moved 15 Dec: Himmy is in Delhi 14–28 Jan (university immersion), so the 14-day real-use window runs 29 Jan–11 Feb |
| W4 | SPEC-02 RAIIA starts | after W3 | W3 | — |

### CMO track — in parallel with SPEC-01 (owner, 16 Dec 2026)

Himmy, 16 Dec 01:12 IST: April is too late for content and ads; he needs marketing in January for cash flow. The build order stays; SPEC-03 (CMO: content, marketing, ads) is now built **alongside** SPEC-01 instead of after RAIIA. Estimates, set 16 Dec.

| # | What you get | Target | Depends on | Status |
|---|---|---|---|---|
| C0 | SPEC-03 CMO v0 written for your yes, with the shop's content brief and a first 2-week post calendar you can post by hand straight away | 20 Dec | Originex only (docs, no Codex) | on track (18 Dec): SPEC-03 approved and merged (#26); content brief, first 2-week calendar and page setup pack in draft #27 for your yes; **19 Dec:** first ads budget proposal (OD-09) in draft #34 for your yes, so all C0 pieces are with you. **20 Dec: delivered** on time; done once you say yes to #27 and #34 (three #27 answers still owed); **24 Dec:** Himmy said yes to both; calendar moved to 25 Dec to 7 Jan |
| C1 | CMO on your phone: it drafts the shop's posts from the calendar, you approve each one and post it yourself | 9 Jan | C0 approved; core T03–T05, T08, T09 (schema, tools, model adapter, loop runner, approval queue); Codex | **at risk** (16 Dec): Codex is the only builder until ~1 Jan and now carries both tracks — see "Codex risk" below. **19 Dec:** Originex is building the queued jobs on Himmy's word; T03 and T04 done, T05, T08, T09 left. **20 Dec:** Aurelian's run book merged (#43); T05 starts once Himmy creates the Codex scheduled task, T09 is dispatched on #9. **21 Dec:** still no Codex run here (OD-18 waits on Himmy); if T05 hasn't started by about 26 Dec, Originex writes the 4–17 Jan calendar by hand so posting never waits on C1. **23 Dec:** T05 (model adapter) and T09 (approval queue) merged and live in Mumbai, so that fallback won't trigger; still at risk because T08 (loop runner) and T13 (Console wiring) are left with about two weeks to go. **26 Dec:** T07's comparison runner merged (#66); T08 is ready but not claimed yet, and Codex's weekly limit resets about 27 Dec, so T08 and T13 have two weeks. The post calendar ends 7 Jan; the next one is written by hand once Himmy settles the January content plan |
| C2 | First paid ads: the CMO drafts the ad, audience and a budget; nothing is spent until you say yes, then you launch it | ~~12 Jan~~ on hold, no date | C1; OD-09 (Meta ad account + budget yes/no) | budget approved 24 Dec; **on hold since 25 Dec (Himmy):** more video on the pages, his references and ad research come first. When he sets a date, the first ad is launched by hand from the launch sheet, so it doesn't wait on C1. Needs the Facebook page, WhatsApp Business number and ad account open |
| C3 | CMO keeps drafting through the Delhi trip; you approve from the phone | 14–31 Jan | C1 | — |

**Codex risk (16 Dec):** Codex is back on Sat 19 Dec and is the only builder until the Gemini lane joins (~1 Jan). SPEC-01 needs ~9 Codex tasks (T02–T10) and the CMO adds ~4, so at about one merged task a day both tracks land around 1–6 Jan with almost no slack before 9 Jan. Codex's weekly limit is shared with Archon, Munshi, Kosh and Planwright and ran out last week; one more run-out costs about a week, which pushes C1/C2 and W1/W2 past the 14 Jan Delhi departure. The swarm has first call on Codex until 14 Jan (OD-12). Order inside Codex's queue: shared core first (the CMO needs it), with T22 part A (Founder Inbox capture) right after T03, then the CMO tasks, then T22 part B (reference summaries) once T05 and T08 land, then T23 (Control room) once T09 and T10 land, then the Console polish screens (OD-17, 18 Dec). T22 A and B add about two Codex tasks before C1 and T23 adds one after it, so C1 stays at risk. Fallback: if C1 can't land by 9 Jan, Originex keeps writing the post calendar by hand (C0 format) so marketing never waits on code.

**Spend rule (owner, 16 Dec):** Originex proposes every budget (ads included) with the numbers behind it; each spend waits for Himmy's yes or no. Agents never spend or buy credit themselves.

If a target slips, change it only with the reason written next to it.

## Build order (Business KB D1-049)
01 Core + Shop Desk + Console → 02 RAIIA → 03 CMO (draft-only) → 04 CEO → 05 Company Secretary → 06 CSIO. One spec in build at a time, **except SPEC-03 CMO, which is built in parallel with SPEC-01 from 16 Dec** (owner decision, see CMO track above). RAIIA still starts after W3.
