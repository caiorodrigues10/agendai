# GitHub Copilot — Agenda Já Frontend

Leia e siga **AGENTS.md** na raiz deste repositório (`agendai/`).

- HTTP apenas via `src/infra/*Api.ts` / `apiClient`.
- Formulários: react-hook-form + Zod + `Field` / `SmartSelect`.
- Tokens de tema Tailwind; não impor BEM.
- Há testes Vitest/Playwright — mantenha comportamento coberto quando alterar lógica.
- Consulte `docs/agents/` para pacotes, scripts e mapa de domínio.
- Para tarefas de arquitetura e qualidade, use as skills em `.github/skills/clean-architecture/` e `.github/skills/clean-code/`; elas complementam `AGENTS.md` e `docs/agents/ARCHITECTURE.md`.
- Para pedidos de revisão ou refatoração, use `.github/skills/review-and-refactor/`; revisão não autoriza edição por si só.
- Não misturar com `agendai-nextjs`.
