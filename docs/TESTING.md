# Testing

- `bash scripts/ci-local.sh` — the CI gate. Refuses a dirty checkout; checks AGENTS.md = CLAUDE.md, no secret-looking values in git, typecheck, unit tests, app build. Only `Result: passed.` counts (archon ADR-017).
- Unit tests: `npm test` (Vitest). Model routing policy tests: `supabase/functions/_shared/modelRoute.test.ts` — real data never reaches Gemini.
- After a deploy: open the Console → system check → "Test the AI (fictional prompt)". Expect ✅ with provider `gemini`.
- Database tests: each migration in `supabase/migrations/` has a `*.test.ts` next to it that loads the real migrations into PGlite (Postgres in-process, no network) with stand-ins for Supabase's roles, `auth` and Storage. They cover RLS and org isolation (T12), idempotency (T6), the append-only event log and soft delete (T14), approvals, version freezing (T10), the tool layer's caps and manual mode (T9) and prompt-injection handling (T13).
- Console tests: `app/src/*.test.ts` (jsdom), including the Founder Inbox and the share-target service worker.
- Accuracy: `evals/accuracy.ts` scores parsed fields against `evals/enquiries/FICTIONAL-enquiries.json` (gate: ≥ 90%).

## T07 model-pick report

Run `npm test -- evals/modelPick.test.ts evals/accuracy.test.ts` to check the comparison locally with fake HTTP responses. The harness imports the shipped Shop Desk parser prompt and JSON schema and uses the same T05 adapter. It renders the prompt with the date in India from the fictional fixture clock.

**Live run (OD-21):** the `Model test` workflow (`.github/workflows/model-pick.yml`) runs the 20 FICTIONAL enquiries on the models in `evals/model-pick.json`. It starts only by hand or from the Judge loop, only on `main`, and needs the `GEMINI_API_KEY` GitHub secret (docs/SETUP.md, #8). It takes about four minutes:

```sh
gh api -X POST repos/{owner}/{repo}/actions/workflows/model-pick.yml/dispatches -f ref=main
```

This repo is public, so the run page and its log are public too. They show scores, token counts and failure names, never the key, prompts or model text. Keep it that way: no artifacts, no debug logging, no `pull_request` trigger. `evals/modelPick.test.ts` checks this.

- **Models:** `gemini-3.5-flash-lite` and `gemini-3.1-flash-lite`, both free of charge on [Google's price list](https://ai.google.dev/gemini-api/docs/pricing) (read 26 Dec 2026).
- **Pace:** one call every 5 seconds. Google no longer publishes free limits for these models; two independent readings (2 Sep and 21 Oct 2026) give 15 calls a minute and 500 a day. The Flash models are left out because the same readings give them 20 a day, which one retry would exceed.
- **Token limits.** Set `maxInputTokens` to an upper bound for the complete prompt, schema, and provider framing. The total cap for a case defaults to Shop Desk's 2,000 tokens for demo org 0. Set `maxTokens` for each candidate to the active version's effective cap if it differs. The adapter deducts input, output, and thinking tokens already used before an invalid-response retry. A truncated or schema-invalid final answer scores zero for every field in that case.
- **INCOMPLETE** means the service failed, so the score proves nothing: run it again. `provider_error` on every case usually means the key was pasted wrong.

The report records `SHOP_DESK_PROMPT_VERSION`, SHA-256 hashes of the schema and rendered prompts, and each candidate's configured cap. It gives the exact field-score gate, failures by field, and adapter-reported tokens and ₹ per HTTP call, including retries. All 20 cases count toward the gate. Expected values the shipped schema cannot represent still count as missed fields. The Founder approves the model after reviewing the live report. The report covers demo org 0. The shop's DeepInfra model needs its own test (OD-06).

## T24 Shop Desk endpoint

Run `npm test -- supabase/functions/_shared/shopDeskEndpoint.test.ts supabase/migrations/shop_desk_loop.test.ts` for the HTTP checks and the local database replay tests. The Auth and model responses are fake and the records are fictional.

The endpoint takes a `ShopDeskCommand` as its JSON body and the signed-in user's access token in `Authorization`. Reuse the request ID when retrying a command. Supabase supplies the project URL and its anon and service-role keys to the runtime. Model configuration comes from `SHOP_DESK_MODELS`, a JSON object keyed by the approved model ID with `inputInrPerMillion`, `outputInrPerMillion`, and `maxInputTokens` for each entry. The bound must cover the complete prompt and provider framing. An optional `maxPromptBytes` limits a bound to the payload sizes it was calibrated for. The active agent version supplies the per-call cap.
