---
name: review-and-refactor
description: Review or refactor code in the Agenda Já frontend according to repository instructions. Use when asked for a code review, refactor, or maintainability improvement.
---

# Review and refactor

Adapted from [github/awesome-copilot review-and-refactor](https://github.com/github/awesome-copilot/tree/main/skills/review-and-refactor), under the MIT license. See [LICENSE](./LICENSE).

## Follow the requested mode

- For a **review**, inspect and report findings; do not edit files unless the user also asks for fixes.
- For a **refactor**, change only the requested scope and preserve observable behavior.
- Do not review or refactor the entire repository when the request names a feature, file, diff, or specific concern.

## Workflow

1. Read `AGENTS.md`, `.github/copilot-instructions.md`, and the relevant guidance in `docs/agents/`.
2. Inspect the requested code, its callers, existing tests, and established patterns. Search for prior art before proposing new abstractions.
3. For refactoring, state the behavior that must remain unchanged, make a focused change, and avoid mixing unrelated fixes or feature work.
4. Prefer the frontend's existing boundaries in `docs/agents/ARCHITECTURE.md`; do not impose backend patterns or add layers without a concrete need.
5. Report review findings with impact and file/line references. For changes, run the smallest relevant tests and checks, and report any that could not be run.

## Guardrails

- Preserve local, uncommitted work; never revert unrelated changes.
- Do not introduce silent error handling, success-shaped fallbacks, unnecessary casts, or speculative abstractions.
- Do not require commits, arbitrary coverage thresholds, or mechanical decomposition by line count.
- Keep refactoring incremental, but do not split files or functions unless the new boundary improves clarity or ownership.
