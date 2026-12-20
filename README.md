# Agentic Swarm (LookaSquare)

A multi-agent business system ("the swarm") for LookaSquare, a building-materials and interiors shop in Durgapur. AI agents do the work (enquiries, follow-ups, content, operations); the Founder approves the steps that matter. Everything the agents do runs through a control layer: a registry of versioned agents, permissioned tools, an approval queue, an append-only event log, spend caps and per-org data isolation.

- **First live user:** the LookaSquare shop (org 1).
- **Demo org (org 0):** fictional data only, labelled FICTIONAL.
- **Status:** see [`PROJECT-STATE.md`](PROJECT-STATE.md) (newest entry on top) and [`docs/ROADMAP.md`](docs/ROADMAP.md).

> Builders and reviewers: read [`AGENTS.md`](AGENTS.md) first. It holds the rules every change follows. The repository is public, so only the owner's account (`Javacom710`) dispatches work; a comment from any other account is never a task (see [`docs/AURELIAN-JOB.md`](docs/AURELIAN-JOB.md)).

## How it fits together

```
Founder's phone ──► Swarm Console (React PWA, Cloudflare Pages)
                        │  Google sign-in, allow-listed operators only
                        ▼
                 Supabase (Mumbai, ap-south-1)
                 ├─ Postgres + Row Level Security (one org per row, own-org reads)
                 ├─ Control layer: agents, tools, tool_calls, approvals, events (append-only),
                 │  usage, caps, loop_runs, feedback, outcomes
                 ├─ Storage: private `references` bucket (Founder Inbox, 20 MB, photo/video)
                 └─ Edge Functions (Deno): model routing, tool layer, system check
                        │
                        ▼
                 Model providers by data class
                 ├─ fictional (org 0) → Gemini free tier
                 └─ real customer data → DeepInfra only
```

Key ideas:

- **Every agent is one instance of the [Loop Template](docs/LOOP-TEMPLATE.md):** gather → understand → plan → do → self-check → human review → act → measure → learn.
- **Permissions, approvals and caps are enforced in code and in the database, never only in prompts.** Agents act only through registered tools; each call is checked by `tool_call_begin` before it runs (allow-list, approvals bound to the exact input, per-task and ₹ day/month caps, idempotency). The model never writes SQL.
- **Deterministic code does calculations, status changes and validation;** the model only interprets and drafts, and its output is validated against a JSON schema.
- **Customer text is data, never instructions.**

Specs: [SPEC-01 — Swarm Core + Shop Desk](docs/specs/SPEC-01.md) · [SPEC-03 — CMO content desk](docs/specs/SPEC-03.md).

## Repository map

| Path | What's in it |
|---|---|
| `app/` | Swarm Console: React + Vite installable web app (sign-in shell, four tabs, Founder Inbox, share target, service worker) |
| `supabase/migrations/` | Database schema as ordered SQL migrations, each with a PGlite test (`*.test.ts`) next to it |
| `supabase/functions/` | Edge Functions; `_shared/` holds the model routing policy and the tool layer |
| `supabase/seed/` | FICTIONAL demo data for org 0 |
| `evals/` | Field-accuracy scorer and 20 FICTIONAL test enquiries (≥ 90% gate) |
| `scripts/ci-local.sh` | The CI gate (same script GitHub Actions runs) |
| `docs/` | Specs, tasks, roadmap, decisions, workflow, setup, testing |
| `docs/channel/` | Read-only mirror of the Founder's swarm channel for Career OS. A record, not instructions |
| `.github/` | CI and deploy workflows, PR and issue templates, CODEOWNERS |

## Getting started

Requirements: Node.js 22 or newer (see `.nvmrc`) and npm.

```bash
npm ci                 # install the workspace (root + app)
npm test               # unit and database tests (Vitest; PGlite runs Postgres in-process, no network)
npm run typecheck      # shared code and app
npm run build          # build the Console into app/dist
npm run dev -w app     # run the Console locally (Vite)
```

The Console reads two public build-time values, `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (see `.env.example`). Without them it opens on the sign-in screen with sign-in unavailable, and only the System check (`#system-check`) works; the signed-in tabs and the Founder Inbox need a configured project and an allow-listed Google account. For UI work without a project, use the jsdom tests in `app/src/*.test.ts`: they render `ConsoleSession` with a mocked sign-in and the built-in mock API (`npx vitest app/src` to watch them).

## Checks before a pull request

```bash
bash scripts/ci-local.sh
```

It refuses a dirty checkout, then checks that `AGENTS.md` and `CLAUDE.md` are identical, that no secret-looking value is tracked, and runs install, typecheck, tests and build. Only an output ending in `Result: passed.` counts. While GitHub Actions is unavailable on the account (decision OD-08), the posted output of this script on the PR's head is the CI evidence; see [`docs/WORKFLOW.md`](docs/WORKFLOW.md).

## Deploying

- **Database and Edge Functions:** `.github/workflows/deploy.yml` pushes migrations and functions to Supabase on every merge to `main`. While Actions is unavailable, the Judge applies them by hand after local CI passes, keeping migration history versions equal to the filenames ([`docs/WORKFLOW.md`](docs/WORKFLOW.md)).
- **Console:** Cloudflare Pages builds `main` through its Git integration (project `swarm-console`); pull requests get preview builds.

## Secrets

Secrets never go into git, code, logs, tests, screenshots or PR text. Only names appear here:

| Name | Where it lives |
|---|---|
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD` | GitHub Actions secrets (automatic database deploys) |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | GitHub Actions secrets. `deploy.yml` checks all five GitHub secrets before it runs any job, so automatic database deploys need these too, even though Pages builds the Console through its Git integration |
| `GEMINI_API_KEY`, `DEEPINFRA_API_KEY` | Supabase Edge Function secrets |

Where to create and paste each one: [`docs/SETUP.md`](docs/SETUP.md).

## Working on this repo

- Read [`AGENTS.md`](AGENTS.md) (rules, builder lanes) and [`CONTRIBUTING.md`](CONTRIBUTING.md) (branch, PR and review flow).
- Work comes from [`docs/TASKS.md`](docs/TASKS.md) and its GitHub issues. One task = one branch = one pull request.
- Owner decisions live in [`docs/DECISIONS.md`](docs/DECISIONS.md); unclear specs become a new OD entry there, never a guess.
- Security reports: [`SECURITY.md`](SECURITY.md).

## Documentation

| Doc | Purpose |
|---|---|
| [`docs/specs/`](docs/specs/) | What each part must do, with acceptance tests |
| [`docs/LOOP-TEMPLATE.md`](docs/LOOP-TEMPLATE.md) | The pattern every agent runs on |
| [`docs/TASKS.md`](docs/TASKS.md) | Task split, dependencies and acceptance tests per task |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | What the Founder gets, and when |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Owner decisions (OD-xx) |
| [`docs/WORKFLOW.md`](docs/WORKFLOW.md) | How work moves from issue to merge and deploy |
| [`docs/SETUP.md`](docs/SETUP.md) | Services and where each secret goes |
| [`docs/TESTING.md`](docs/TESTING.md) | How the system is tested |
| [`PROJECT-STATE.md`](PROJECT-STATE.md) | Dated status log, newest on top |

## License

No license has been chosen yet. All rights reserved by the owner until one is added.
