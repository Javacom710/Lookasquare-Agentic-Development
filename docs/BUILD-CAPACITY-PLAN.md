# BUILD CAPACITY PLAN — more AI build power at ₹0 extra

**STATUS: `APPROVED` 2026-12-13 — Founder approved C1–C6** · Drafted 2026-12-13 by Originex (Claude)

---

## 1. The problem, honestly

- Founder wants more AI build power: the swarm is now on top of Munshi, Kosh, Archon and Planwright.
- **More AI is only half the problem.** Every extra builder produces more pull requests, and those need review. The scarcest resources are **Claude's limit** (Originex) and **Founder attention**, not code generation. So this plan adds builders *and* moves review work away from the scarce parts.

## 2. What the 4 Google AI Pro accounts actually give (checked 13 Dec 2026)

| Benefit | What it means for us | Source status |
|---|---|---|
| **Google Antigravity** (desktop app + `agy` command line) | Agentic coding with Gemini models; quota refreshes every 5 hours up to a weekly cap. Each account has its own quota | Verified (Google). Users report Pro-model quota running out fast; Flash-class models last longer |
| **Jules** | Being folded into Antigravity — tasks now draw from the Antigravity quota; Jules is going read-only. **Do not build on Jules** | Verified (Google staff reply, 2 Nov 2026) |
| **Gemini CLI** | Shut down for AI Pro on 18 Jun 2026. Still works **only with a paid Gemini API key** | Verified |
| **$10/month Google Cloud credit per account** | **Not used (owner, 15 Dec):** the Gemini key stays on the free tier with no credit and no billing | Verified (Google, Nov 2026). Billing-account setup needed; payment method acceptance in India to verify on setup |
| Cost to Himmy | ₹0 extra — Jio offer, free for 18 months **while each SIM stays on a Jio unlimited 5G plan ≥ ₹349** | Verified (Jio). ₹1,950/month is the list value, not what he pays |

**Risk:** this free capacity ends 18 months after each activation. Nothing in the swarm may *depend* on it — the model adapter can run on DeepInfra alone (OD-02).

## 3. Decision — one account per lane, not account-rotation

**Originex call:** each Google account works **one lane** and stays there.
Reason: rotating several accounts on the same work to get round limits risks breaching Google's terms and losing the accounts; one lane per account also keeps each Antigravity workspace's context clean.

| Account | Lane | Antigravity (build) | Gemini API (free tier) |
|---|---|---|---|
| **1** | **Agentic Swarm** | Console screens, tests, seed data, docs | **Swarm runtime** — Shop Desk's model calls on real data (paid tier). Fixes the go-live gate in SPEC-01 §4 without the international card |
| 2 | Munshi | Bounded Munshi tasks | Overflow: Gemini CLI with API key when Antigravity quota is out |
| 3 | Kosh + Archon | Bounded tasks | Overflow, same |
| 4 | Planwright + R&D experiments | Bounded tasks, model tests | R&D model comparisons (the SPEC-01 20-case test) |

Founder fills in which Gmail is Account 1–4 (§8).

## 4. The build team for the swarm

| Member | Tool / plan | Owns | Never does |
|---|---|---|---|
| **Originex** (Claude Pro) | Chat + review; **drives Aurelian on Himmy's PC through the Codex CLI** (`codex exec`), and the Gemini lane through `agy` once installed | Specs, task split, **dispatching tasks to the builders and collecting results**, review of security-critical diffs, acceptance tests, final judge | Writing the code itself (limit is scarce) |
| **Aurelian** (Codex, ChatGPT Plus) | Codex | Core: database, RLS, approval gate, event log, caps, Edge Functions | UI polish |
| **Gemini lane** (Antigravity, Account 1) | Antigravity / `agy` | Console screens, test files, fictional seed data, README, docs | Auth, RLS, approvals, caps, secrets |

The Gemini lane can take a name in the Legends roster whenever Himmy wants; nothing depends on it.

## 5. How work flows (keeps Claude and Himmy out of the routine)

1. Originex splits each approved spec into **numbered tasks** (one task = one pull request), each with lane, files, acceptance checks.
2. Builder works on its own branch: `aurelian/T01-...` or `gemini/T07-...`. **One writer per branch** (D1-033).
3. **Cross-review:** Aurelian reviews Gemini PRs; Gemini reviews Aurelian PRs. Cheap, and catches most errors.
4. **Originex reviews only** PRs touching auth, RLS, approvals, caps, event log, secrets or money — plus the final acceptance run.
5. **Himmy approves only** the spec and the tested release package (D1-031). No PR reviews for him.
6. Quota out on one builder → its tasks wait or move to the other builder by Originex's call. No account switching.

## 6. Not recommended now (and when to revisit)

| Option | Why not now | Revisit when |
|---|---|---|
| Claude Max / ChatGPT Pro upgrades | ~10× the cost; international payment still blocked | Data shows Claude review is the bottleneck after 4 weeks |
| Google AI Ultra | Large monthly cost for quota we haven't proven we need | Same |
| Open-source agent (e.g. Aider/OpenCode) on cheap OpenRouter models | Card blocked; another tool to maintain | Card works and Antigravity quota proves short |

**Measure before spending:** PRs merged per week per builder · hours lost waiting on quota · Originex review count per week. Review after SPEC-01 ships.

## 7. Decisions to approve

| # | Decision |
|---|---|
| C1 | Add the Gemini lane (Antigravity, Account 1) to the swarm build team with the ownership in §4 |
| C2 | One Google account per lane (§3); no account rotation on the same work. **Changed 22 Dec (Himmy, OD-19):** 1 Swarm, 2 Munshi, 3 Kosh, 4 Planwright; Archon has none; the pilot starts now. This replaces the account split in §3 |
| C3 | ~~Gemini paid tier on Account 1's credit~~ **Revised 15 Dec (owner):** Gemini API free tier, no credit, no billing, fictional data only; real data → DeepInfra |
| C4 | Cross-review between Aurelian and Gemini; Originex reviews only security/money diffs + acceptance |
| C5 | No Jules, no Gemini CLI without an API key |
| C6 | No new paid subscriptions until the §6 measures say so |

## 8. Setup — Himmy, about 30 min, once

1. Note which Gmail is Account 1–4 (tell Originex in chat).
2. Account 1: install Google Antigravity on the laptop, sign in, open the swarm repo folder.
3. Account 1: Google AI Studio → create an API key on the free tier (no credit, no billing) → Himmy enters it in Supabase → Edge Functions → Secrets as `GEMINI_API_KEY` (docs/SETUP.md). **Done 15 Dec.**
4. Accounts 2–4: sign in to Antigravity per lane when that project next needs it — not today.
5. Copy `AGENTS.md` (draft in this folder) into the repo root when the repo is set up.
