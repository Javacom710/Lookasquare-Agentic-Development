# Workflow — Agentic Swarm

Same protocol as the Legends repos ([archon `docs/WORKFLOW.md`](https://github.com/Javacom710/archon/blob/main/docs/WORKFLOW.md)): issues → `@codex` dispatch → draft PR → `scripts/ci-local.sh` → cross-review → Originex merges at the reviewed head → dated `PROJECT-STATE.md` entry → closeout on archon #28. CI budget rules (archon ADR-017) apply: draft first, one push per round, local CI report when Actions can't run. Differences for this repo:

| Item | This repo |
|---|---|
| Builders | Aurelian (Codex) — core, database, gate, loop runner. Gemini lane (Antigravity, Google AI Pro Account 1) — Console UI, tests, seed data, docs, once Himmy has signed in on his PC |
| Judge | Originex scheduled run "Swarm build loop" (daily) — reviews 🔒 tasks, merges, dispatches, reports. Originex does not write feature code |
| Owner approvals | Himmy approves specs and each tested **release package** only (Business KB D1-031). Every agent runs on `docs/LOOP-TEMPLATE.md` |
| Owner gates | As archon WORKFLOW §3, plus: anything that sends a message to a customer, any real customer data on a free model tier |
| Spec source | `docs/specs/`. Business decisions live in the Business KB (OneDrive) — LookaSquare decisions D1-049 → D1-051 |
