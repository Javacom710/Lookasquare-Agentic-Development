# Workflow — Agentic Swarm

Same protocol as the Legends repos ([archon `docs/WORKFLOW.md`](https://github.com/Javacom710/archon/blob/main/docs/WORKFLOW.md)): issues → a complete brief plus the label `ready` → Aurelian's scheduled run claims it ([`AURELIAN-JOB.md`](AURELIAN-JOB.md)) → draft PR → `scripts/ci-local.sh` → cross-review → Originex merges at the reviewed head → dated `PROJECT-STATE.md` entry → closeout on archon #28. CI budget rules (archon ADR-017) apply: draft first, one push per round, local CI report when Actions can't run. Differences for this repo:

| Item | This repo |
|---|---|
| Builders | Aurelian (Codex) — core, database, gate, loop runner. Runs as Himmy's ChatGPT scheduled task "Swarm Codex Build" at 10:15, 15:15 and 20:15 IST, following [`AURELIAN-JOB.md`](AURELIAN-JOB.md); `@codex` task mentions are unreliable here since 15 Dec 2026 (automatic PR reviews still work). Gemini lane (Antigravity, Google AI Pro Account 1) — Console UI, tests, seed data, docs, following [`GEMINI-JOB.md`](GEMINI-JOB.md); in a pilot from 22 Dec 2026, started by Himmy |
| Judge | Originex scheduled run "Swarm build loop" (daily) — reviews 🔒 tasks, merges, dispatches, reports. Originex does not write feature code |
| Owner approvals | Himmy approves specs and each tested **release package** only (Business KB D1-031). Every agent runs on `docs/LOOP-TEMPLATE.md` |
| Owner gates | As archon WORKFLOW §3, plus: anything that sends a message to a customer, any real customer data on a free model tier |
| Spec source | `docs/specs/`. Business decisions live in the Business KB (OneDrive) — LookaSquare decisions D1-049 → D1-051 |

## While GitHub Actions is blocked (OD-08, until the 1 Jan reset)

Owner decision, Himmy, 16 Dec 2026. **22 Dec 2026: the `ci` check runs here again** (the repo is public), so it is the merge gate; the direct-deploy steps below stay until `deploy.yml` succeeds. These rules apply only while Actions can't start jobs on the account. They end the day Actions runs `ci.yml` again; from then the green Actions check is the gate.

**Local CI is the PR check.** `ci.yml` runs nothing but `bash scripts/ci-local.sh`, so the same script on a clean checkout is the same gate.

**Judge merge rule.** Originex (the Judge) may accept posted local CI output as the CI evidence for a merge when all of these hold:
1. A PR comment holds the output of `bash scripts/ci-local.sh`, run on a clean checkout of the PR's head.
2. The `Head:` line in that output equals the PR's current head SHA. Any later push needs new evidence.
3. The output ends with `Result: passed.` Anything else, or a missing line, is a fail.
4. Every other merge rule still holds: cross-review or Originex review (AGENTS.md rule 11), owner gates, no push to `main`.

Budget: the fast suite only, run once per head. No repeat runs of a passing head.

**Direct deploy.** `deploy.yml` can't run, so after a merge to `main` Originex deploys by hand, only after local CI passed on the merged head:
- Supabase (Mumbai, `ldvtgyfhyoktqjniguyz`): apply pending migrations through the Supabase connector with history versions equal to the repo filenames, and deploy changed Edge Functions. Verify with the migration list, the function source and version, and the security advisors.
- Swarm Console: Cloudflare Pages builds `main` through its Git integration (no Actions). Creating any new Cloudflare project or Worker needs Himmy's yes first.
- Record what was deployed and how it was verified in `PROJECT-STATE.md`.
