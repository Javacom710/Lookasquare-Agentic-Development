# Testing

- `bash scripts/ci-local.sh` — the CI gate. Refuses a dirty checkout; checks AGENTS.md = CLAUDE.md, no secret-looking values in git, typecheck, unit tests, app build. Only `Result: passed.` counts (archon ADR-017).
- Unit tests: `npm test` (Vitest). Model routing policy tests: `supabase/functions/_shared/modelRoute.test.ts` — real data never reaches Gemini.
- After a deploy: open the Console → system check → "Test the AI (fictional prompt)". Expect ✅ with provider `gemini`.
- Database tests: each migration in `supabase/migrations/` has a `*.test.ts` next to it that loads the real migrations into PGlite (Postgres in-process, no network) with stand-ins for Supabase's roles, `auth` and Storage. They cover RLS and org isolation (T12), idempotency (T6), the append-only event log and soft delete (T14), approvals, version freezing (T10), the tool layer's caps and manual mode (T9) and prompt-injection handling (T13).
- Console tests: `app/src/*.test.ts` (jsdom), including the Founder Inbox and the share-target service worker.
- Accuracy: `evals/accuracy.ts` scores parsed fields against `evals/enquiries/FICTIONAL-enquiries.json` (gate: ≥ 90%).

## T07 model-pick report

Run `npm test -- evals/modelPick.test.ts` to test the comparison locally with fake HTTP responses. It exercises the same T05 adapter as the live evaluation.

For the separate Judge run, create a JSON file with `orgId` set to `0` and a `models` array containing two or three entries. Each entry has an `id` for a Gemini API model confirmed on the free tier, a `maxInputTokens` bound covering the longest benchmark prompt plus provider framing, and a larger `maxTokens` limit for both attempts combined. Keep the key out of the file. Run this in the approved environment with the existing free-tier `GEMINI_API_KEY` binding.

```sh
deno run --no-lock --allow-env=GEMINI_API_KEY --allow-net=generativelanguage.googleapis.com \
  --allow-read=model-pick.json --allow-write=model-pick.md evals/modelPick.ts model-pick.json model-pick.md
```

The report gives the exact field-score gate, failures by field, and adapter-reported tokens and ₹ per HTTP call, including retries. The Founder approves the model after reviewing the live report.
