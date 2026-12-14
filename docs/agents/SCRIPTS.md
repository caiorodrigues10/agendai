# Inventário de scripts — Frontend (`agendai`)

> Diretório de execução: raiz do repositório **`agendai/`** (não a pasta externa do monorepo).
> Atualize este arquivo no mesmo PR que alterar `package.json#scripts`.

> Os comandos `:changed` consideram arquivos de `src/` modificados desde `HEAD`, inclusive os preparados para commit e os novos que o Git não ignora. Trabalham no conteúdo atual em disco, sem alterar o índice do Git. Os comandos de escrita podem reformatar o arquivo inteiro.
> No VS Code ou Cursor, abra a pasta do projeto e habilite as extensões recomendadas. Ao salvar TypeScript, o Prettier formata os trechos modificados quando disponíveis e o ESLint aplica as correções automáticas no salvamento explícito.

| Script | Comando | Tipo | Pré-requisitos | Efeito |
|---|---|---|---|---|
| `dev` | `vite` | leitura/dev | `npm install` | Sobe Vite (proxy `/api` em dev) |
| `build` | `vite build` | geração | `npm install` | Gera `dist/` |
| `preview` | `vite preview` | leitura | build prévio | Serve build local |
| `test` | `NODE_OPTIONS=--max-old-space-size=2048 vitest run --project app --maxWorkers=2` | testes | `npm install` | Unit/componentes (`src/**/*.{test,spec}.{ts,tsx}`), só o projeto `app` (sem Storybook), 2 workers. Suíte completa só no CI |
| `test:watch` | `NODE_OPTIONS=… vitest --project app --pool=forks --maxWorkers=2` | testes | `npm install` | Vitest em watch (limitado) |
| `test:changed` | `NODE_OPTIONS=… vitest run --project app --changed` | testes | `npm install` + git | Só testes afetados pelos arquivos alterados — preferir durante o desenvolvimento |
| `test:related` | `NODE_OPTIONS=… vitest related --project app` | testes | `npm install` + git | Testes relacionados aos arquivos informados (`-- <arquivos>`) — preferir durante o desenvolvimento |
| `typecheck` | `tsc --noEmit` | leitura | `npm install` | Checagem TypeScript (incremental em `node_modules/.cache`) |
| `test:e2e` | `playwright test` | testes | browsers Playwright instalados; specs de `e2e/master/` exigem `E2E_BASE_URL` + `E2E_MASTER_EMAIL`/`E2E_MASTER_PASSWORD`; `e2e/data-import.spec.ts` exige `E2E_BASE_URL` + `IMPORT_E2E=1` + `PANEL_EMAIL`/`PANEL_PASSWORD` (dono de um salão) | E2E (`e2e/`). Sem `E2E_BASE_URL` o `webServer` faz `build` + `preview` em `127.0.0.1:4173`; com a env aponta para o servidor informado. O spec de importação só roda com `IMPORT_E2E=1` (o `preview` não tem proxy de `/api`) |
| `lint` | `eslint src --ext .ts,.tsx --cache --cache-location node_modules/.cache/eslint` | leitura | `npm install` | Lint com cache |
| `lint:baseline` | `node scripts/check-lint-warnings.mjs` | leitura | `npm install` + git | Exige zero erros e no máximo os avisos de `scripts/lint-warnings-baseline.json`. O limite só pode diminuir em relação à `main` |
| `lint:fix` | `eslint … --cache … --fix` | geração | `npm install` | Corrige lint autofixável |
| `lint:changed` | `node scripts/quality-changed.mjs eslint` | leitura | Git e dependências | Executa o ESLint só no TypeScript alterado |
| `lint:fix:changed` | `node scripts/quality-changed.mjs eslint --fix` | geração | Git e dependências | Corrige problemas de lint nos arquivos alterados |
| `audit:frontend-structure` | `node scripts/audit-frontend-structure.mjs` | leitura | Node | Auditoria estrutural |
| `segments:mirror` | `node scripts/generateSegmentMirror.mjs` + prettier | geração | backend irmão (`segmentParity.json`) | Reescreve `src/shared/segments/segmentCatalogs.ts` (catálogo, preset de horário e modo sugerido) a partir do JSON publicado pelo backend. Rodar `npm run segments:parity` lá e este aqui depois de mexer em segmentos |
| `theme:mirror` | `node scripts/generate-shop-theme-mirror.mjs` | geração | backend irmão (arquivos TS auto-contidos) | Espelha `imageSpecs`, `pageThemeDefaults` e `pageThemeContrast` do backend em `src/shared/` (formatação prettier local). Rodar depois de mexer na spec de imagem/tema do backend |
| `theme:check` | `node scripts/generate-shop-theme-mirror.mjs --check` | leitura | backend irmão | Exit 1 se o espelho do tema/spec estiver desatualizado em relação ao backend |
| `format` | `prettier --write …` | geração | `npm install` | Formata fontes |
| `format:check` | `prettier --check …` | leitura | `npm install` | Verifica formatação |
| `format:changed` | `node scripts/quality-changed.mjs prettier --write` | geração | Git e dependências | Formata os arquivos alterados |
| `format:check:changed` | `node scripts/quality-changed.mjs prettier --check` | leitura | Git e dependências | Verifica a formatação dos arquivos alterados |
| `docs:check` | `node scripts/check-docs.mjs` | leitura | Node | Valida inventários documentais |
| `architecture:check` | `node --test scripts/check-architecture.test.mjs && node scripts/check-architecture.mjs` | leitura | Node e TypeScript | Verifica dependências de camadas do frontend |
| `measure:responsive` | `node scripts/measure-responsive.mjs` | medição | `npm run build` (ou `--no-build`) + Chromium Playwright | Mede as rotas públicas em 320–1440 px: estouro horizontal, alvos <44 px, textos <12 px, `h1`, `<img>` sem dimensões, CLS/LCP/FCP (4G lenta + CPU 4×) e bytes de JS/CSS/imagens por rota. Args: `--label`, `--layout`, `--perf`, `--screens`, `--api=off|real|both`, `--base`, `--routes`, `--widths`. Saída em `scripts/measurements/<label>/` |
| `contract:check` | `node scripts/check-api-contract.mjs` | leitura | backend irmão | Compara wrappers HTTP com rotas |
| `test:contract` | `node --test scripts/check-api-contract.test.mjs` | testes | Node | Testa o parser de contrato |
| `verify:delivery` | `node scripts/verify-delivery.mjs` | leitura | `npm install` | Encadeia docs, typecheck, contrato e Vitest (sem produção) |
| `storybook` | `storybook dev --no-open` | dev | `npm install` | Sobe Storybook local (porta 6006) |
| `build-storybook` | `storybook build` | geração | `npm install` | Gera `storybook-static/` (artefato de CI) |
| `test:storybook` | `vitest run --project storybook` | testes | `npm install` + browsers Playwright | Stories como testes (interação + a11y) |
| `test:visual` | `node scripts/run-visual-tests.mjs` | testes | `npm install` + browsers Playwright | Regressão visual (build Storybook + servidor estático + test-storybook); args extras p/ test-storybook (ex.: `--updateSnapshot`) |
| `postinstall` | `node scripts/patch-storybook-compat.mjs` | geração | `npm install` | Patches upstream do Storybook (paths não-ASCII #36045 e module.register/Jest #36116) |

## Observações

- `contract:check` — `node scripts/check-api-contract.mjs`: compara método/caminho dos wrappers com as rotas registradas no backend irmão; sem servidor, banco ou segredos. Bloqueia novas divergências e exceções obsoletas.
- `contract:check:strict` — mesma checagem com `--strict`. Com `entries: []` em `api-contract-debt.json`, equivale ao check normal.
- `test:contract` — `node --test scripts/check-api-contract.test.mjs`: testa extração, mudanças de rota/método e sintaxe não suportada com fixtures temporárias.
- Procedimento de contrato, limites e smoke de deploy: [DELIVERY_CHECKS.md](DELIVERY_CHECKS.md).

- Há testes frontend (Vitest + Testing Library + Playwright). Não afirmar “sem testes”.
- Cobertura: `@vitest/coverage-v8` está declarado; os scripts acima **não** habilitam `--coverage` por padrão.
- CSS do projeto: **Tailwind v4 + tokens semânticos** em `src/index.css`. Não usar BEM/CSS Modules como padrão obrigatório.
