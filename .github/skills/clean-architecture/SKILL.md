---
name: clean-architecture
description: Apply or review architecture boundaries in the Agenda Já React frontend. Use for feature design, dependency direction, architectural refactors, or architecture reviews.
---

# Clean Architecture for this frontend

Follow the repository's existing architecture; do not transplant a backend or textbook layer structure into React.

## Before changing boundaries

1. Read `AGENTS.md` and `docs/agents/ARCHITECTURE.md`.
2. Inspect the relevant feature, its route/page, API wrapper, shared contexts/hooks, and tests.
3. Search for existing helpers and consumers before adding a new module or abstraction.
4. State the boundary the change is improving and keep the change proportional to that need.

## Use the existing boundaries

- `pages/` composes routes and page-level flows.
- `features/<domain>/` owns UI and behavior specific to a business domain.
- `components/domain/` holds business UI flows reused across areas.
- `components/ui/` and `components/patterns/` hold reusable presentation without feature-specific business rules.
- `contexts/` and `hooks/` hold shared state, permissions, and reusable behavior with clear ownership.
- `infra/*Api.ts` and `apiClient` own HTTP integration. Do not call `fetch` directly from pages or components.
- `schemas.ts` and focused utilities hold validation and calculations that should remain easy to test.

## Dependency and design rules

- Keep route composition at the edge; keep domain behavior with the feature that owns it.
- Shared modules must not depend on concrete feature modules.
- Prefer existing typed API wrappers and shared UI primitives over duplicating transport, validation, or presentation logic.
- Keep authorization checks in the backend authoritative; frontend permission checks only control the UI.
- Introduce an interface, adapter, repository, or extra layer only when it solves a demonstrated coupling, variation, or testing problem.
- Do not move files or redesign neighboring domains merely to make the tree look more uniform.

## Verify the change

- Preserve existing user-visible behavior and error handling.
- Add or update focused tests for changed behavior or a new boundary.
- Run the smallest relevant test set and `npm run typecheck`; run lint and `npm run docs:check` when the touched files or inventories warrant them.
- Update `docs/agents/ARCHITECTURE.md` when the repository's actual boundary rules change.
