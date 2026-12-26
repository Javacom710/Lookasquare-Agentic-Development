# Workflow — Agentic Swarm

Same protocol as the Legends repos ([archon `docs/WORKFLOW.md`](https://github.com/Javacom710/archon/blob/main/docs/WORKFLOW.md)): issues → a complete brief plus the label `ready` → Aurelian's scheduled run claims it ([`AURELIAN-JOB.md`](AURELIAN-JOB.md)) → draft PR → `scripts/ci-local.sh` → cross-review → Originex merges at the reviewed head → dated `PROJECT-STATE.md` entry → closeout on archon #28. CI budget rules (archon ADR-017) apply: draft first, one push per round, local CI report when Actions can't run. Differences for this repo:

| Item | This repo |
|---|---|
| Builders | Aurelian (Codex) — core, database, gate, loop runner. Runs as Himmy's ChatGPT scheduled task "Swarm Codex Build" at 10:15, 15:15 and 20:15 IST, following [`AURELIAN-JOB.md`](AURELIAN-JOB.md); `@codex` task mentions are unreliable here since 15 Dec 2026 (automatic PR reviews still work). Gemini lane (Antigravity, Google AI Pro Account 1) — Console UI, tests, seed data, docs, following [`GEMINI-JOB.md`](GEMINI-JOB.md); in a pilot from 22 Dec 2026, started by Himmy |
| Judge | Originex scheduled run "Swarm build loop" (daily) — reviews 🔒 tasks, merges, dispatches, reports. Originex does not write feature code |
| Owner approvals | Himmy approves specs and each tested **release package** only (Business KB D1-031). Every agent runs on `docs/LOOP-TEMPLATE.md` |
| Owner gates | As archon WORKFLOW §3, plus: anything that sends a message to a customer, any real customer data on a free model tier |
| Spec source | `docs/specs/`. Business decisions live in the Business KB (OneDrive) — LookaSquare decisions D1-049 → D1-051 |

## Merge and deploy gates (OD-08 ended)

Actions runs here again: the repo is public, so its minutes are free. **26 Dec 2026:** the first automatic deploy after the Supabase CLI v3 fix (#64) passed on `dac3b1b` (link, `db push --remote`, `functions deploy`), so the by-hand deploy steps that OD-08 needed are retired.

- **Merge gate:** the green `ci` check on the PR's head (it runs `bash scripts/ci-local.sh`), plus cross-review or Originex review (AGENTS.md rule 11), owner gates, no push to `main`.
- **Deploy:** every merge to `main` runs `deploy.yml` (migrations and Edge Functions to Supabase Mumbai, `ldvtgyfhyoktqjniguyz`); Cloudflare Pages builds the Swarm Console through its Git integration. Creating any new Cloudflare project or Worker needs Himmy's yes first.
- **After a merge,** the Judge checks that the Deploy run on the merged head is green and records it in `PROJECT-STATE.md`. If it fails, the Judge fixes the workflow in a PR; deploying by hand through the Supabase connector is the fallback only while that PR waits, verified with the migration list, the function version and the security advisors.
