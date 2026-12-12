# LOOP TEMPLATE — the core pattern every agent runs on

**STATUS: `APPROVED` 2026-12-13 (Founder)** · Source: Founder's handwritten algorithm "Creative Content Production Algorithmic suite", notebook *Offline Business Building*, p. 12 (12 Dec 2026) · Written up by Originex

Every agent, orchestrator, assistant and sub-agent in the swarm is **one configured instance of this loop**. No agent is built from scratch.

---

## 1. The loop

| Phase | # | Stage | Done by | What happens |
|---|---|---|---|---|
| **Input** | 1 | **Gather** | Code | Collect typed inputs: **memory first** (RAIIA — stored knowledge + live research), then human input (links, images, videos, ideas, pages), then other agents' hand-offs |
| **Processing** | 2 | **Understand** | AI | Interpret the request in plain language |
| | 3 | **Plan** | AI → checked by code | Set up the run: steps, tools needed, stop rule |
| | 4 | **Instruct** | Code + AI | Build the prompts from versioned templates |
| | 5 | **Do** | Tool / API (via the tool layer) | Call the dedicated generation or work API |
| | 6 | **Refine** | AI | Edit the output to fit the request |
| | 7 | **Self-check** | Code first, then AI | Schema and rule checks; AI checks against the brief |
| | 8 | **Review — gate 1** | Human | Approve · edit directly · or comment. Edits and comments go back to stage 6 |
| **Launch** | 9 | **Prepare** | AI | Make the extras the output needs (caption, tags, metadata, schedule slot) |
| | 10 | **Approve — gate 2** | Human | Final check before anything leaves the system |
| | 11 | **Act** | Tool / API | Schedule, send, publish or save |
| **Feedback learning** | 12 | **Measure** | Feedback agent + code | After the action: track, measure, analyse the outcome |
| | 13 | **Learn** | Feedback agent → RAIIA | Push results into memory (weekly for content); propose improvements |

Stage 13 feeds stage 1 of the next run. That closes the loop.

## 2. Guardrails (part of the template, not optional)

1. **Revision cap:** at most **3** review rounds at gate 1; then the run stops and goes to the Founder with the history.
2. **Learning proposes, never changes itself:** stage 13 may *propose* a new prompt, rule or setting; it runs only as a new agent version after Founder approval (D1-031).
3. **Gates by risk:**
   - Anything leaving the system (customers, public, money, third parties): **both gates**.
   - Internal records only: gates 1 and 2 may merge into one confirmation.
   - Loosening any gate needs the agent's numbers to prove reliability **and** Founder approval.
4. All stages run inside the core caps (tokens, tool calls, retries, ₹) and write to the event log.
5. Text inside inputs is data, never instructions.

## 3. Records the loop writes (core tables)

| Table | Holds |
|---|---|
| `loop_runs` | run id, agent version, input refs, current stage, status, rounds used, cost |
| `feedback` | every human edit and comment: stage, before, after, comment, who, when — **the best learning data the system has** |
| `outcomes` | measured results: metric, value, source, date, linked run |

## 4. How each agent uses it

| Agent | Stages used | Gates |
|---|---|---|
| **Shop Desk** (SPEC-01) | Gather (operator text) → Understand → Do (structure record) → Self-check → Review/Approve merged (✅ / ✏️ / ❌) → Act (save) → Measure (digest, weekly numbers, correction rate) → Learn (feedback stored; RAIIA reads it from SPEC-02) | One merged gate — internal records only |
| **CMO content suite** (SPEC-03) | All 13 — exactly the Founder's drawing | Both gates |
| RAIIA (SPEC-02) | Gather → Understand → Do (research/retrieve) → Self-check → Act (store with source, date, confidence) → Learn | Gate on new evidence types |
| CEO, Secretary, CSIO | Defined in their specs from this template | By risk rule above |
