# Setup — services and secrets

Everything is wired in code. Himmy only types secret values into the pages below. **Never** paste a value into chat, an issue, a PR or a file in this repo.

## Checklist (Himmy)

| # | Secret name | Paste it here |
|---|---|---|
| 1 | `SUPABASE_ACCESS_TOKEN` | GitHub → this repo → Settings → Secrets and variables → Actions → New repository secret. (Create the token at supabase.com/dashboard/account/tokens) |
| 2 | `SUPABASE_PROJECT_REF` | Same GitHub page. (The ID in your project's URL: supabase.com/dashboard/project/**this-part**) |
| 3 | `SUPABASE_DB_PASSWORD` | Same GitHub page. (The database password set when the project was created; reset it in Project Settings → Database if forgotten) |
| 4 | `CLOUDFLARE_API_TOKEN` | Same GitHub page. (Create at dash.cloudflare.com/profile/api-tokens → Create Token → Custom token → permission: Account · Cloudflare Pages · Edit) |
| 5 | `CLOUDFLARE_ACCOUNT_ID` | Same GitHub page. (Shown on the right of your Cloudflare dashboard home page) |
| 6 | `GEMINI_API_KEY` | Supabase → your project → Edge Functions → Secrets (Manage secrets) |
| 7 | `DEEPINFRA_API_KEY` | Supabase → your project → Edge Functions → Secrets. Needed only before real shop data (W2) |

## Status (16 Dec 2026, 00:40 IST)

- **Supabase is live in Mumbai** (project `ldvtgyfhyoktqjniguyz` "Lookasquare Agentic Swarm Mumbai", ap-south-1). Created with Claude Duet; the Tokyo project is deleted (OD-13 done). Both migrations applied (history versions match the repo filenames) and `system-check` deployed with `verify_jwt` on.
- **#6 `GEMINI_API_KEY` and #7 `DEEPINFRA_API_KEY` are in.** Fictional ping → `OK` from `gemini-3.5-flash-lite` in 0.8 s model time (Tokyo was 6.1 s).
- **Cloudflare connected** (Cloudflare connector, account of mitra.sumita@gmail.com, no Pages projects yet). Plan: Cloudflare Pages builds the Console itself from this repo on every push to `main` (Git integration) — no GitHub Actions needed, so **#4 and #5 are no longer needed**. Blocked on one owner step: connect GitHub to Cloudflare Pages once (Cloudflare → Workers & Pages → Create → Pages → Connect to Git → authorize the `Javacom710` GitHub account, this repo only). The API refused project creation until then (error 8000011).
- Still to enter: #1–#3, only for automatic database deploys once Actions is back (Originex deploys through the Supabase connector until then). `SUPABASE_PROJECT_REF` is now `ldvtgyfhyoktqjniguyz`.

**Update (19 Dec 2026):** GitHub is connected to Cloudflare Pages; project `swarm-console` builds `main` through its Git integration and builds a preview for each pull request, so the Console itself doesn't need #4 and #5. Supabase Mumbai now has six migrations applied by hand (through `20261219200000_tool_layer`), history versions equal to the filenames. Automatic database deploys once Actions is back need all of #1–#5: `deploy.yml` checks the five GitHub secrets before it runs any job.

## What happens after

- **Every merge to `main`** runs `.github/workflows/deploy.yml`: database migrations and Edge Functions go to Supabase, then the Swarm Console builds and deploys to Cloudflare Pages (project `swarm-console`, address `swarm-console.pages.dev` unless the name is taken).
- If any GitHub secret is missing, the deploy is **skipped with a warning**, never half-run.
- The Console's first screen is a **system check**: it shows which secrets are present (names only) and can send one fictional test prompt through the model policy.

## Rules the code enforces

- **Gemini = free tier, no billing, fictional data only.** Google may use free-tier inputs to improve its products, so only the demo org (org 0) ever reaches Gemini.
- **Real customer data → DeepInfra only** (does not train on or store inference inputs for open-weight models). If `DEEPINFRA_API_KEY` is missing, real-data calls are refused — they never fall back to Gemini. Policy and tests: `supabase/functions/_shared/modelRoute.ts`.
- Secrets live only in GitHub Actions secrets (deploy credentials) and Supabase Edge Function secrets (model keys). The browser only ever gets the project URL and the publishable key, which are public by design.

## Known blocker

GitHub Actions on Himmy's account currently refuses to start jobs ("recent account payments have failed or your spending limit needs to be increased"). Until that clears (owner decision OD-08), merges to `main` do not deploy, and PR checks run through `bash scripts/ci-local.sh`.
