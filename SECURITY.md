# Security

This is a private repository for a system that handles a real shop's customer data. Please report a suspected vulnerability privately to the repository owner (GitHub: Javacom710), not in a public issue, pull request or comment.

Include what you found, where (file, function or table), how to reproduce it with FICTIONAL data, and what it could expose. Never include real customer data, secret values or keys in a report.

What's in scope:

- Row Level Security, org isolation and the operator allow-list
- The tool layer, approvals, spend caps and the append-only event log
- Edge Functions and the model routing policy (real data must never reach a free model tier)
- The Swarm Console, its service worker and the private Storage bucket
- Secrets handling in workflows and configuration

Rotating a leaked secret: see [`docs/SETUP.md`](docs/SETUP.md) for where each one lives, replace it there, then record what happened (without the value) in `PROJECT-STATE.md`.
