# Posts e perfil social — contrato atual (Design v3)

> **Estado vigente em 2026-11-28.** O editor legado foi removido do frontend.
> O `PostEditor` abre somente o Design v3; não existe fallback, flag de motor
> ou editor alternativo. O registro histórico da entrega anterior permanece em
> `docs/restructure/` e no inventário
> [`.opencode/snapshots/legacy-removal-map.md`](../.opencode/snapshots/legacy-removal-map.md).
>
> **Atualização de 2026-11-28:** o espelho local do aviso de glifos
> (`src/features/posts/renderTextGlyphs.ts`) foi recriado a partir da tag
> `pre-legacy-removal` e voltou a ser exibido no editor; a leitura pública de
> `title`/`ctaText` ganhou o mesmo fallback de `designContent` que o backend.

## Feature flag do módulo de Posts (`VITE_POSTS_ENABLED`)

O módulo de Posts (Design v3) é **feature flag**, **desligado por padrão**.

| Item | Valor |
|---|---|
| Variável | `VITE_POSTS_ENABLED` (build do front) |
| Default | **desligado** (variável ausente = desligado) |
| Semântica | **só** o valor `"true"` liga (ignora espaços e caixa). `"false"`, `""`, `"0"`, `"1"` e qualquer outro valor mantêm **desligado** |
| Fonte da verdade | `src/config/features.ts` → `isPostsEnabled()` (leitura a cada chamada; `parseFeatureFlag()` é a função pura) |
| Flag equivalente no backend | `POSTS_ENABLED` (mesma semântica de "true" liga; no backend, valor fora de `true`/`false`/`0`/`1` faz o boot falhar com mensagem clara) |

**Nenhum código do módulo é removido**: rotas, telas, API wrappers, contratos e
testes continuam no repositório. A flag só decide o que é **montado/exibido** e
o que pode **sair para a rede**.

### O que muda com a flag DESLIGADA (front)

- **Menu do painel:** a aba **Posts** não aparece (nem no menu do dono, nem na
  folha "Mais opções"). Se a seção "Divulgação" ficar sem nenhuma aba, ela
  inteira some — não sobra seção vazia nem espaço reservado.
- **Rotas:** `/app/posts` (e subrotas) **não são montadas** — o `TabGuard`
  redireciona para a aba padrão e o chunk do editor (`PostsManager`) nunca é
  baixado. A rota pública `/saloes/:salonId/posts/:postId` também não é
  montada (cai no 404) e o chunk `PublicPostPage` não é baixado.
- **Perfil público:** sem faixa de stories, sem grade de publicações, sem aba
  "Publicações" (o default vira "Sobre"), sem CTA "Criar publicação" e sem
  `PostDetail`/`StoryModal`.
- **Rede:** **zero** requisições `/api/posts*` e zero leitura de feed de posts.
  `postsApi` recusa localmente (antes do `fetch`), `barbershopApi.listFeed`
  devolve `[]` e `socialApi` devolve `[]`/recusa por id — tudo antes de tocar a
  rede. Não há prefetch, auto-consulta nem precache: o `vite.config.ts` tira
  `PublicPostPage`/`PostDetail` do glob do Workbox quando a flag está off.
- **Outros painéis** (onboarding, checklist, master admin) não têm telas de
  posts: nada a esconder além do menu/rota já tratados acima.

### Como reativar

```bash
# no build do frontend
VITE_POSTS_ENABLED=true npm run build
```

No backend, a flag equivalente precisa estar ligada **na mesma janela de
deploy** (`POSTS_ENABLED=true` — ver `backend/docs/POST_SOCIAL.md` e
`backend/docs/DEPLOY_CHECKLIST.md`). Ligar só uma das pontas não quebra o
produto: o front ligado com o back desligado mostra a tela e recebe 404 do
servidor; o front desligado com o back ligado não faz nenhuma requisição.

### Testes

- A suíte unitária roda com a flag **ligada** por padrão (harness em
  `src/tests/setup.ts`), para preservar o comportamento atual.
- `src/config/features.test.ts`, `src/config/tabRegistry.test.ts`,
  `src/components/infra/TabGuard.test.tsx`, `src/features/shop/postsFeatureFlag.test.tsx`
  e `src/infra/postsFeatureFlag.spec.ts` cobrem o módulo **desligado**
  (menu sem Posts, rota redirecionada, perfil sem posts, zero requisição).
- Os e2e de posts (`e2e/post-social.spec.ts`, `e2e/post-editor.spec.ts`,
  `e2e/post-editor-real-backend.spec.ts`) e a referência pública de
  `e2e/panel-appearance.spec.ts` exigem o módulo **ligado**; com a flag off
  eles são pulados (o app publica o estado da flag em
  `document.documentElement.dataset.postsEnabled`).

## Editor de publicação

- O catálogo vem do servidor em `GET /api/posts/designs?barbershopId=...` e
  contém somente os designs permitidos/ativos para o segmento do salão.
- A prévia é gerada por `POST /api/posts/designs/preview` com `designKey`,
  `designVersion`, formato, overrides e dados do design.
- O seletor de estilos troca `designKey`/`designVersion` sem apagar
  `designContent` nem `designOverrides`.
- Os painéis vivos são Conteúdo, Serviços, Promoção, Cores, Fontes, Fundo,
  Logo/Contatos e Blocos. Os painéis comerciais respeitam as capacidades
  devolvidas pelo servidor.
- Os formatos são 1:1 (`square`), 4:5 (`portrait`) e 9:16 (`story`). O default
  é 4:5; uma escolha manual passa a prevalecer.
- O editor usa a biblioteca de fotos do salão, com uma única foto principal.
  Foto secundária, upload de vídeo e agendamento não fazem parte do fluxo.

## Aviso de caracteres sem glifo

O motor só desenha o alfabeto Montserrat/Inter (Latin + acentos pt-BR +
pontuação, `R$`/`€`). O editor avisa **enquanto o dono digita**, antes mesmo da
prévia:

- o espelho local é `src/features/posts/renderTextGlyphs.ts` (recriado a
  partir da tag `pre-legacy-removal`), com o mesmo alfabeto do backend
  (`backend/src/modules/posts/templates/_engine/sanitize.ts`);
- o contrato compartilhado dos dois lados é
  `backend/src/modules/posts/templates/_engine/glyphFixtures.json` — o teste
  `src/features/posts/renderTextGlyphs.test.ts` roda contra essa fixture
  (mesmos casos, mesmos `dropped`/`truncated`);
- o aviso aparece nos painéis **Conteúdo** (título, destaque, assinatura,
  CTA, nome do negócio), **Serviços** (nome de cada serviço, limite de 80
  caracteres) e **Promoção** (rótulo, complemento e validade, limite de 40);
- o servidor continua sendo a fonte autoritativa: `warnings[]` da prévia
  (`text-dropped` / `text-truncated`) é o mesmo contrato, com o texto final.

## Contrato de persistência

O create/update do editor envia somente campos vivos:

| Campo | Uso |
|---|---|
| `barbershopId`, `type`, `postMode`, `content`, `format`, `primaryMediaId`, `status` | dados do post e da foto principal |
| `designKey`, `designVersion` | estilo e versão do Design v3 |
| `designOverrides`, `designContent` | personalizações e conteúdo normalizado da arte |

O frontend não envia `templateKey`, `paletteKey`, `designOptions` ou
`priceSplit`. Também não envia `title`, `ctaText` ou `secondaryMediaId`; esses
três campos continuam apenas na leitura pública de `FeedPost`.

Post antigo é aberto com o `designContent` normalizado pelo backend. O dono
pode trocar o estilo e, ao salvar, o post passa a ser persistido pelo Design
v3. Não há backfill automático nem alteração de posts que não sejam editados
pelo dono.

## Leitura pública do texto (feed e perfil)

Post novo salvo pelo Design v3 grava `title`/`ctaText` como `null`: o texto
real fica em `designContent.headline`/`designContent.cta`. A leitura pública
usa o **mesmo fallback do backend**
(`backend/src/modules/feed/publicPostText.ts`), replicado em
`src/features/shop/publicPostText.ts`:

- `title` vazio → `designContent.headline`;
- `ctaText` vazio → `designContent.cta`;
- a coluna legada, quando existe, tem precedência;
- o fallback é **somente leitura** — nada é gravado de volta;
- se não existe título real em lugar nenhum, a grade **não** mostra um título
  sintético: o rótulo padrão do tile continua sendo apenas o rótulo
  acessível da publicação.

## Falhas e rascunho

- 404, 5xx e falha de rede no catálogo ou na prévia são retryable. A tela
  oferece **Tentar novamente** e nunca abre outro editor.
- O rascunho local continua na versão 2, é por usuário/salão e vale para post
  novo. Campos antigos eventualmente presentes no JSON são ignorados na
  leitura e deixam de ser regravados.
- Falha ao salvar não apaga o rascunho local nem troca o editor.
- O rascunho local só é apagado depois de create/update e, quando solicitado,
  da publicação concluídos com sucesso.

## Operações preservadas

O painel de Posts continua listando **Publicados** e **Rascunhos**, além da
Galeria do perfil. Permanecem disponíveis:

- criar e editar;
- salvar rascunho e publicar;
- listar e abrir posts antigos;
- apagar;
- enviar por WhatsApp (`whatsapp-audience` + `whatsapp`);
- baixar a arte gerada.

A UI não possui agendamento. As rotas backend `POST /api/posts/:id/schedule`,
`POST /api/posts/:id/cancel-schedule` e `GET /api/posts/scheduled` permanecem
por compatibilidade e não têm consumidor no frontend.

O perfil público continua com as abas **Publicações | Sobre**, combinando
posts e fotos da galeria na mesma grade, sem duplicidade e com contador único.
As regras de proporção, leitura pública e stories estão em
[`docs/agents/BUSINESS_RULES.md`](agents/BUSINESS_RULES.md).

## Auditoria do contrato HTTP

O frontend de produção não chama:

- `GET /api/posts/templates`;
- `GET /api/posts/palettes`;
- `GET /api/posts/preview`;
- `POST /api/posts/generate`.

O wrapper duplicado de create em `barbershopApi` também foi removido. Os
wrappers vivos do painel de posts estão em `src/infra/postsApi.ts`.

## Repetir a validação local

Na pasta `frontend`, com dependências instaladas:

```bash
npm run typecheck
npx vitest run src/features/posts/PostEditor.test.tsx \
  src/features/posts/PostEditor.design.test.tsx \
  src/features/posts/PostsManager.test.tsx \
  src/features/posts/renderTextGlyphs.test.ts \
  src/features/posts/design/useDesignPreview.spec.tsx \
  src/features/posts/design/previewPayload.spec.ts \
  src/features/posts/design/previewErrors.spec.ts \
  src/features/shop/publicPostText.test.tsx \
  src/infra/postsApi.spec.ts \
  src/config/features.test.ts \
  src/config/tabRegistry.test.ts \
  src/components/infra/TabGuard.test.tsx \
  src/features/shop/postsFeatureFlag.test.tsx \
  src/infra/postsFeatureFlag.spec.ts
npm test
npm run lint:baseline
npm run build
npm run docs:check
git diff --check
```

O Playwright de `e2e/post-editor.spec.ts` continua opt-in (`POST_EDITOR_QA=1`)
e exige Vite dev **com `VITE_POSTS_ENABLED=true`**; ele não deve ser executado
contra produção ou `vite preview`. O spec cobre os quatro cenários do editor: estilos/formatos/prévia,
ausência de agendamento e upload de vídeo, **post de barbearia sem promoção**
(prévida sem bloco de promo/combo/preço) e **post de LAW_FIRM sem preço**
(sem campo de preço, promoção ou validade na UI e no payload da prévia).

### E2E contra o backend REAL (`e2e/post-editor-real-backend.spec.ts`)

O spec acima intercepta as chamadas de API: por isso passa mesmo com o
`POST /api/posts/designs/preview` devolvendo 400 "Dados inválidos". O spec
`e2e/post-editor-real-backend.spec.ts` fala com o backend local de verdade
(sem mock) e é opt-in:

```bash
E2E_BASE_URL=http://127.0.0.1:3003 \
POST_EDITOR_REAL_BACKEND=1 \
VITE_POSTS_ENABLED=true \
E2E_OWNER_EMAIL=... E2E_OWNER_PASSWORD=... \
npx playwright test e2e/post-editor-real-backend.spec.ts --project=desktop-chromium
```

- `E2E_BASE_URL` **obrigatório** (o `preview` `:4173` não tem proxy de `/api`);
- `VITE_POSTS_ENABLED=true` **obrigatório** no processo e no dev server: com o
  módulo de Posts desligado `/app/posts` não existe (o spec é pulado);
- `E2E_OWNER_*` = OWNER de teste com onboarding concluído (sem isso o app
  redireciona para `/app/onboarding` e o editor não abre);
- sem essas envs o spec é pulado — CI e `npm run test:e2e` seguem verdes.

Ele verifica que a prévia vem do backend real como `data:image/jpeg;base64,…`,
que nenhuma resposta da prévia é 4xx/5xx e que "Dados inválidos" não aparece
na tela.

### Contrato da prévia (payload e erro)

- O corpo da prévia é montado por `buildPreviewPayload`
  (`src/features/posts/design/previewPayload.ts`), função pura testável sem
  renderizar: conteúdo/overrides vazios **não** entram no corpo e os campos
  legados (`templateKey`, `paletteKey`, `designOptions`, `priceSplit`) nunca
  vazam. `previewPayload.spec.ts` valida o corpo gerado contra o schema real
  do backend (`designPreviewBodySchema`, importado do repositório irmão
  `../backend/` — o mesmo pressuposto do `npm run contract:check`).
- O 400 do backend (`{ message: "Dados inválidos", errors: [{ field, message }] }`)
  vira mensagem com o campo que o dono edita
  (`Título principal: no máximo 200 caracteres`). Campo que o dono **não**
  edita (contrato interno do servidor) vai para o `console.error` com o
  `correlationId` e a tela mostra uma mensagem genérica — ver
  `src/features/posts/design/previewErrors.ts`.
- O `formatApiFieldErrors` de `src/utils/errorMessage.ts` também passou a ler
  o `field` do backend (antes só lia `path`): o caminho do AJV com barras
  (`/data/headline`) é normalizado para o formato do Zod (`data.headline`).
  Vale para todos os formulários que usam `getErrorMessage`.

### Suíte e2e completa (`npm run test:e2e`)

Rodar localmente exige as **mesmas flags de build que o CI injeta** — sem elas
duas suítes falham por falta de configuração, não por defeito do app:

```bash
VITE_GOOGLE_CLIENT_ID=<id-de-build> \
VITE_TRAFFIC_BEACON_ENABLED=true \
VITE_POSTS_ENABLED=true \
npx playwright test --project=desktop-chromium --project=mobile-chromium
```

- `VITE_GOOGLE_CLIENT_ID` → `e2e/google-auth.spec.ts` (o botão Google só
  renderiza com a chave no build; sem ela o teste falha ruidosamente).
- `VITE_TRAFFIC_BEACON_ENABLED=true` → `e2e/traffic-beacon.spec.ts` (a guarda
  do beacon rejeita host loopback; o spec abre a página pelo IP privado).
- `VITE_POSTS_ENABLED=true` → specs de posts (`e2e/post-social.spec.ts`,
  `e2e/post-editor.spec.ts`) e a referência pública de
  `e2e/panel-appearance.spec.ts`. O `playwright.config.ts` já liga a flag no
  build do `webServer`; com um `E2E_BASE_URL` externo, o build precisa estar
  com ela ligada.

O projeto `webkit-iphone` **não roda em macOS arm64** com Playwright ≥1.62: o
WebKit "frozen" rejeita `Page.overrideSetting: PushAPIEnabled` e o navegador
falha em `newPage` (documentado em `playwright.config.ts`).

## Roteiro manual de homologação (6 passos)

1. **Abrir e criar:** em Posts → Criar post, escolha um objetivo. Confirme que
   aparecem estilos do segmento e os formatos 1:1, 4:5 e 9:16. No painel de
   rede, confirme apenas `GET /api/posts/designs` e
   `POST /api/posts/designs/preview` no fluxo do editor.
2. **Personalizar e trocar o estilo:** altere título, cor, fonte e conteúdo;
   troque para outro estilo e confirme que o conteúdo e os ajustes continuam.
   Escolha uma foto da biblioteca, salve como rascunho e confirme que a prévia
   e a grade pública usam o Design v3.
3. **Falha de catálogo:** bloqueie `GET /api/posts/designs` no navegador e
   force 404, 503 ou falha de rede. Confirme a mensagem de erro e o botão
   **Tentar novamente**, sem editor alternativo. Escreva conteúdo antes da
   falha, recarregue e confirme que o rascunho local foi restaurado.
4. **Falha de prévia:** force 404, 503 ou falha de rede em
   `POST /api/posts/designs/preview`. Confirme retry, preservação do rascunho e
   recuperação da prévia ao repetir. Não há mensagem de motor desligado.
5. **Editar post antigo:** abra um post criado antes do Design v3. Confirme que
   o conteúdo normalizado aparece, que outro estilo pode ser escolhido e que o
   `PATCH /api/posts/:id` contém `designKey`, `designVersion`,
   `designOverrides` e `designContent`, sem os campos legados.
6. **Operações e perfil:** liste Publicados e Rascunhos; publique, abra,
   exclua e envie um post por WhatsApp. Confirme que não aparece agendamento
   no painel. No perfil público, confirme a grade unificada, a arte inteira no
   detalhe e a leitura dos posts antigos.

## Riscos e limites

- Os designs `draft` do catálogo do backend continuam ocultos para o frontend;
  a revisão editorial humana permanece fora desta entrega.
- A remoção efetiva dos endpoints/campos legados no backend exige confirmar
  consumidores externos. O frontend já não os chama.
- As validações automatizadas usam respostas simuladas; a homologação manual
  precisa rodar contra backend e browser reais.
