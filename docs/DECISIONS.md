# Owner decisions (OD) — Agentic Swarm

Himmy answers yes / no / "change this". Agents never self-approve these.

| ID | Question | Recommended default | Status |
|---|---|---|---|
| OD-01 | Create free Supabase (Mumbai region) and Cloudflare accounts for the swarm | Yes | **DONE 15 Dec** — Himmy created both accounts |
| OD-02 | Gemini API key (Google AI Pro Account 1) | Free tier | **DONE 15 Dec — owner rule: free tier only, no Cloud credit, no billing, fictional data only.** Himmy enters it in Supabase → Edge Functions → Secrets as `GEMINI_API_KEY`. Real customer data goes only to DeepInfra; enforced in `supabase/functions/_shared/modelRoute.ts` |
| OD-03 | Connect ChatGPT Codex to this repo so `@codex` comments start tasks | Done | **DONE 15 Dec** — Originex created and published the Codex cloud environment for `Javacom710/Lookasquare-Agentic-Development` with Himmy's permission (Codex's setup check: repo readable, clean, AGENTS.md = CLAUDE.md). T01 re-dispatched on #1 at 12:20 IST; no Codex response yet, likely Codex's limit (archon OD-13, ~16 Dec) |
| OD-04 | Which Gmail is Account 1–4; phone type | Tell Originex in chat | **PARTLY DONE** — phone is Android (owner-stated earlier). Gmail ↔ Account 1–4 map still open |
| OD-05 | Install Google Antigravity on the PC and sign in with Account 1 (Gemini lane) | Yes, before T11 | **INSTALLED 15 Dec** (Antigravity 2.41.1 on Himmy's PC). Himmy's plan (15 Dec): one Gemini account per project; the Gemini lane joins **after Google's 31 Dec Jules/Antigravity update**. Until then gemini-labelled tasks go to Codex |
| OD-06 | Approve the runtime model after T07's 20-case test | Decide when T07 reports | WAITING |
| OD-07 | Builder access to Supabase | — | **SUPERSEDED 15 Dec** — builders never touch Supabase. Migrations and functions deploy from GitHub Actions on merge to `main`, with secrets Himmy enters on GitHub (docs/SETUP.md #1–#3) |
| OD-08 | GitHub Actions on Himmy's account refuses to start jobs (billing / spending-limit message) | — | **DECIDED 15 Dec (Himmy): leave billing alone, wait for next month's reset (1 Jan).** Until then: no automatic deploys; PR checks via `scripts/ci-local.sh`. Agents never touch billing |
| OD-09 | January paid ads: a Meta (Facebook/Instagram) ad account for the shop, and the first ads budget | Originex proposes the budget with its numbers in SPEC-03 (C2); Himmy says yes/no. Account setup and payment stay with Himmy | OPEN — proposal due with SPEC-03 (20 Dec) |
| OD-10 | Build the CMO (content, marketing, ads) in January instead of April | Yes — in parallel with SPEC-01, build order otherwise kept | **DECIDED 16 Dec (Himmy, 01:12 IST call):** "I need that with January… I'm unable to market, I need cash flow." Roadmap CMO track C0–C3 |
| OD-11 | Spend approvals | — | **DECIDED 16 Dec (Himmy):** "I approve all the spends because they will be totally strategic… you will decide the budget… I will just discuss and confirm it yes or no." Originex proposes each budget; every spend waits for Himmy's yes/no |
| OD-12 | Give the swarm first call on Codex until 14 Jan, ahead of Archon, Munshi, Kosh and Planwright | Yes | **DECIDED 16 Dec (Himmy: "yeah, definitely")** — swarm tasks (core + CMO) go first on Codex until 14 Jan; the other repos use Codex after them |
| OD-13 | Supabase region: the first project was created in Tokyo; SPEC-01 says Mumbai. Recreate in Mumbai while empty | Owner | **DONE 16 Dec** — Himmy (with Claude Duet) created `ldvtgyfhyoktqjniguyz` in Mumbai (ap-south-1) and deleted the Tokyo project; Originex verified it |
| OD-14 | CMO model route: may org 1 content drafts with no customer data use the Gemini free tier? (SPEC-03 §5) | **No** — keep the owner rule: Gemini free tier for fictional org 0 data only; org 1 goes to DeepInfra | OPEN — raised 17 Dec with SPEC-03 |
| OD-15 | Connect the shop's Instagram professional account and Facebook page to a Meta app so the CMO can publish approved posts and read their numbers (SPEC-03 rev 2) | Yes, by about 2 Jan. Himmy does the logins and types the tokens into Supabase secrets from Originex's step list; app review need is unknown until checked | OPEN — raised 18 Dec |
