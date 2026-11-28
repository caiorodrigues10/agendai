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
  src/features/shop/publicPostText.test.tsx \
  src/infra/postsApi.spec.ts
npm test
npm run lint:baseline
npm run build
npm run docs:check
git diff --check
```

O Playwright de `e2e/post-editor.spec.ts` continua opt-in (`POST_EDITOR_QA=1`)
e exige Vite dev; ele não deve ser executado contra produção ou `vite
preview`. O spec cobre os quatro cenários do editor: estilos/formatos/prévia,
ausência de agendamento e upload de vídeo, **post de barbearia sem promoção**
(prévida sem bloco de promo/combo/preço) e **post de LAW_FIRM sem preço**
(sem campo de preço, promoção ou validade na UI e no payload da prévia).

### Suíte e2e completa (`npm run test:e2e`)

Rodar localmente exige as **mesmas flags de build que o CI injeta** — sem elas
duas suítes falham por falta de configuração, não por defeito do app:

```bash
VITE_GOOGLE_CLIENT_ID=<id-de-build> \
VITE_TRAFFIC_BEACON_ENABLED=true \
npx playwright test --project=desktop-chromium --project=mobile-chromium
```

- `VITE_GOOGLE_CLIENT_ID` → `e2e/google-auth.spec.ts` (o botão Google só
  renderiza com a chave no build; sem ela o teste falha ruidosamente).
- `VITE_TRAFFIC_BEACON_ENABLED=true` → `e2e/traffic-beacon.spec.ts` (a guarda
  do beacon rejeita host loopback; o spec abre a página pelo IP privado).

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
