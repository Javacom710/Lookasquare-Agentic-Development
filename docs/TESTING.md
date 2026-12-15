# Testing

- `bash scripts/ci-local.sh` — the CI gate. Refuses a dirty checkout; checks AGENTS.md = CLAUDE.md, no secret-looking values in git, typecheck, unit tests, app build. Only `Result: passed.` counts (archon ADR-017).
- Unit tests: `npm test` (Vitest). Model routing policy tests: `supabase/functions/_shared/modelRoute.test.ts` — real data never reaches Gemini.
- After a deploy: open the Console → system check → "Test the AI (fictional prompt)". Expect ✅ with provider `gemini`.
- Database tests (RLS etc.) arrive with T02.
