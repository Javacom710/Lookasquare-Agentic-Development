# Testing

- `bash scripts/ci-local.sh` — the CI gate. Refuses a dirty checkout; checks AGENTS.md = CLAUDE.md, no secret-looking values in git, typecheck, unit tests, app build. Only `Result: passed.` counts (archon ADR-017).
- Unit tests: `npm test` (Vitest). Model routing policy tests: `supabase/functions/_shared/modelRoute.test.ts` — real data never reaches Gemini.
- After a deploy: open the Console → system check → "Test the AI (fictional prompt)". Expect ✅ with provider `gemini`.
- Database tests: each migration in `supabase/migrations/` has a `*.test.ts` next to it that loads the real migrations into PGlite (Postgres in-process, no network) with stand-ins for Supabase's roles, `auth` and Storage. They cover RLS and org isolation (T12), idempotency (T6), the append-only event log and soft delete (T14), approvals, version freezing (T10), the tool layer's caps and manual mode (T9) and prompt-injection handling (T13).
- Console tests: `app/src/*.test.ts` (jsdom), including the Founder Inbox and the share-target service worker.
- Accuracy: `evals/accuracy.ts` scores parsed fields against `evals/enquiries/FICTIONAL-enquiries.json` (gate: ≥ 90%).
