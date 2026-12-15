# Owner decisions (OD) — Agentic Swarm

Himmy answers yes / no / "change this". Agents never self-approve these.

| ID | Question | Recommended default | Status |
|---|---|---|---|
| OD-01 | Create free Supabase (Mumbai region) and Cloudflare accounts for the swarm | Yes | **DONE 15 Dec** — Himmy created both accounts |
| OD-02 | Gemini API key (Google AI Pro Account 1) | Free tier | **DONE 15 Dec — owner rule: free tier, no billing, fictional data only.** Key goes into Supabase → Edge Functions → Secrets as `GEMINI_API_KEY` (docs/SETUP.md #6). Real customer data goes only to DeepInfra (#7); enforced in `supabase/functions/_shared/modelRoute.ts` |
| OD-03 | Connect ChatGPT Codex to this repo so `@codex` comments start tasks | Done | **DONE 15 Dec** — Originex created and published the Codex cloud environment for `Javacom710/Lookasquare-Agentic-Development` with Himmy's permission (Codex's setup check: repo readable, clean, AGENTS.md = CLAUDE.md). T01 re-dispatched on #1 at 12:20 IST; no Codex response yet, likely Codex's limit (archon OD-13, ~16 Dec) |
| OD-04 | Which Gmail is Account 1–4; phone type | Tell Originex in chat | **PARTLY DONE** — phone is Android (owner-stated earlier). Gmail ↔ Account 1–4 map still open |
| OD-05 | Install Google Antigravity on the PC and sign in with Account 1 (Gemini lane) | Yes, before T11 | **INSTALLED 15 Dec** (Antigravity 2.41.1 on Himmy's PC). Himmy's plan (15 Dec): one Gemini account per project; the Gemini lane joins **after Google's 31 Dec Jules/Antigravity update**. Until then gemini-labelled tasks go to Codex |
| OD-06 | Approve the runtime model after T07's 20-case test | Decide when T07 reports | WAITING |
| OD-07 | Builder access to Supabase | — | **SUPERSEDED 15 Dec** — builders never touch Supabase. Migrations and functions deploy from GitHub Actions on merge to `main`, with secrets Himmy enters on GitHub (docs/SETUP.md #1–#3) |
| OD-08 | GitHub Actions on Himmy's account refuses to start jobs ("recent account payments have failed or your spending limit needs to be increased"). Fix billing / spending limit, or wait for the monthly reset | Himmy's call (money). Until then: no automatic deploys; PR checks via `scripts/ci-local.sh` | OPEN |
| OD-09 | Supabase region: the project was created in **Tokyo (ap-northeast-1)**; SPEC-01 says Mumbai. Recommended: recreate it in Mumbai now while it is empty (free, ~10 min; Originex redoes the setup), then delete the Tokyo project | Owner | **OPEN 16 Dec** — creating the new project needs Himmy's yes (auto mode blocked it) |
