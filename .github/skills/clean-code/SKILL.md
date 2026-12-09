---
name: clean-code
description: Make or review small, readable, reliable changes in the Agenda Já frontend. Use for implementation, refactoring, code review, or maintainability work.
---

# Clean Code for this frontend

Prefer clear, correct code that follows local patterns over abstract notions of ideal style.

## Work from the actual behavior

1. Read the relevant code, tests, and `AGENTS.md`; search for existing implementations before adding another.
2. Trace the affected callers and consumers, including loading, empty, error, and permission states when applicable.
3. Make the smallest complete change that fixes the cause and preserves the intended UX.

## Keep code clear and reliable

- Use names that express the domain and intent; keep functions and components focused on a coherent responsibility.
- Prefer explicit types and guards at boundaries. Avoid unnecessary casts, duplicated conditions, speculative abstractions, and configurable frameworks for one use.
- Handle failures explicitly. Do not swallow exceptions or return success-shaped fallbacks for failed operations.
- Reuse the project's `apiClient` / `*Api.ts`, React Hook Form + Zod patterns, shared UI components, and semantic theme tokens.
- Keep state and effects local to their owner where possible; avoid introducing global state or memoization without a measured need.
- Preserve accessibility, localization, and established UI behavior. Do not impose arbitrary line-count or coverage targets.
- Add focused tests for behavior changed or introduced; avoid tests that only restate constants or trivial accessors.

## Finish with evidence

- Run focused tests for the changed behavior and `npm run typecheck`.
- Run `npm run lint` or the narrowest applicable lint command for touched source.
- Run `npm run docs:check` when project instructions, inventories, scripts, or dependencies change.
- Report checks that could not be run and explain any remaining risk.
