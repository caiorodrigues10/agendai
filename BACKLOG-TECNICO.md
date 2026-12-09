# Backlog Técnico — Frontend

> **Nota (2026-12-04):** as entradas mais recentes (2026-12-04 e 2026-12-06) são do **backend**
> (`agendai-back-end`), registradas aqui porque este é o único `BACKLOG-TECNICO.md`
> do monorepo. Não foram corrigidas — são pré-existentes/observadas e ficam documentadas.
> A entrada de 2026-12-06 sobre o **frontend** registra decisão de produto (melhoria
> futura deliberadamente **não** implementada).

## 2026-12-08 — Combos: PATCH de edição não sincroniza os itens (diagnóstico Fase 1, READ-ONLY)

**Nenhum arquivo alterado nesta fase.** Arquivos envolvidos no diagnóstico:
`backend/src/modules/catalog/catalogSchema.ts`, `backend/src/modules/catalog/catalogRepository.ts`,
`backend/src/modules/catalog/catalogUseCases.ts`, `backend/src/modules/catalog/catalogController.ts`,
`backend/src/modules/pricingEngine/pricingEngine.ts`,
`backend/src/modules/offers/offerUseCases.ts`,
`frontend/src/features/offers/ComboForm.tsx`, `frontend/src/features/offers/OfferCardParts.tsx`,
`frontend/src/features/offers/OffersManager.tsx`, `frontend/src/features/offers/useOffersCatalog.ts`,
`frontend/src/infra/catalogApi.ts`.

**Sintoma relatado:** ao editar o combo **"Corte + Barba + Barba terapia"** (tenant
`d1a0b001-5000-4000-8000-45b457992fe5`) trocando os serviços e definindo **Desconto % = 20**,
o card passou a exibir R$ 96,00, mas **sem −20%, sem preço riscado e sem economia**, com
**só 2 itens antigos** (Corte R$ 39,60 + Barba R$ 26,40) e duração **~50min**.

### 1. Evidência — banco (somente SELECT, `localhost:5442/agendai`)

| Item | Valor medido |
|------|--------------|
| `service_combos` (id `d1a0b026-5000-4000-8000-38adb505eb68`) | `name = "Corte + Barba + Barba terapia"`, `comboPrice = 96`, `discountPercent = 20`, `durationMinutes = NULL`, `updatedAt = 2026-12-09 01:04:44.342Z` |
| `combo_items` | **2 linhas** (Corte `originalPrice 45` / `discountedPrice 39.6`; Barba `30` / `26.4`) — **"Barba terapia" não está** |
| Soma dos `discountedPrice` | **R$ 66,00 ≠ `comboPrice` 96** (rateio antigo do combo de R$ 66) |
| Soma dos `originalPrice` (tabela) | R$ 75,00 < `comboPrice` 96 → economia derivada = 0 |
| Serviços do catálogo do tenant | Corte 45/30min, Barba 30/20min, **Barba terapia 45/30min** (soma esperada = R$ 120,00) |
| Integridade global (`Σ discountedPrice ≠ comboPrice`) | **1 combo** em todo o banco — o editado |
| `originalPrice` desatualizado vs. preço atual do serviço | **0 itens** (nenhum outro combo afetado) |
| Agendamentos usando esse combo | **0** (`appointments.comboId` e `appointment_items.comboId`) — nenhum dado histórico corrompido |

### 2. Evidência — resposta real da API

`GET /api/barbershops/d1a0b001…/combos` (autenticado com a senha do seed, sem tocar em tokens
do banco) devolve para esse combo: `comboPrice: 96`, `discountPercent: 20`,
`durationMinutes: null` e **`items` com as mesmas 2 linhas antigas**
(`service.name = "Corte"` e `"Barba"`, `discountedPrice 39.6/26.4`, `sortOrder 10/20`).
A resposta **bate com o banco** — não há select anterior ao update (hipótese 2 descartada).

### 3. Causa raiz (backend — integridade de dados)

| Onde | O que acontece |
|------|----------------|
| `catalogSchema.ts:76-87` | `updateComboSchema` **não tem `items`/`serviceIds`** — só campos escalares |
| `catalogController.ts:151` | `updateComboSchema.parse(request.body)` — Zod 3.23 **descarta chaves desconhecidas** (provado: `parse({name, comboPrice, discountPercent, items})` retorna só `name, comboPrice, discountPercent`; `'items' in parsed === false`) |
| `catalogRepository.ts:370-396` | `updateCombo` grava só os campos escalares: **não troca `combo_items`, não chama `repriceComboItems`, não recalcula duração** |
| `ComboForm.tsx:175-188` | O front **envia** `items: serviceIds.map(…)` no PATCH — e `catalogApi.ts` **não tem** métodos para `POST/DELETE /combos/:id/items` (grep em `frontend/src` = 0 chamadas). Ou seja: o front manda, o backend descarta |

Dois bugs decorrentes no mesmo ponto: **(a)** troca de serviços ignorada; **(b)** troca de
preço/percentual sem reprecificar os itens (Σ `discountedPrice` fica no valor antigo).
`durationMinutes` continua `NULL` e o card deriva a duração dos **itens velhos** (30+20 = ~50min).

### 4. Hipóteses avaliadas

| # | Hipótese | Veredito |
|---|----------|----------|
| 1 | Backend não sincroniza itens no PATCH | **CONFIRMADA — causa raiz** |
| 2 | Resposta devolve combo com itens antigos (select pré-update) | Descartada — resposta == banco (ambos antigos) |
| 3 | Front exibe itens/preços velhos (cache/mapeador) | Descartada — `OffersManager.tsx:119` faz `onSaved → catalog.loadCombos()` (refetch); o banco está mesmo com 2 itens |
| 4 | Card ignora `discountPercent` quando economia ≤ 0 | **CONFIRMADA como agravante de exibição** — `OfferCardParts.tsx:54-64` retorna `null` antes de ler `discountPercent` quando `savings ≤ 0`; com itens corretos (120 − 96 = 24) ela não se manifesta |
| 5 | `discountedPrice` não recalculado ao mudar o preço | **CONFIRMADA** — `updateCombo` não chama `repriceComboItems` (`catalogRepository.ts:313-343`, só usada por `addComboItem`/`removeComboItem`) |

### 5. Impacto (por que é mais que layout)

| Superfície | Comportamento hoje (dados do combo editado) |
|------------|--------------------------------------------|
| Card do painel | R$ 96,00, **sem desconto**, 2 itens, ~50min |
| Agenda pública (`offerUseCases.ts:59-64`) | `listPrice` dos itens velhos (75) × 0,8 → **R$ 60,00**, economia R$ 15, 2 serviços |
| Motor de preço (`pricingEngine.ts:237-249`, componentes vêm de `combo.items` em `:403-414`) | Cobra **R$ 60,00**, entrega **só Corte + Barba** (sem Barba terapia), duração 50min — rateio via `distributeComboShares` (`pricingEngine.ts:290`) |
| Risco | Dono vê R$ 96; cliente agenda/paga R$ 60 por 2 serviços em vez de 3. **0 agendamentos existentes** com esse combo (sem dano histórico) |

### 6. Correção proposta (aguarda aprovação — Fase 2)

| Peça | Mudança | Exige backend? |
|------|---------|----------------|
| Schema | `updateComboSchema` aceitar `items` opcional (`min(2)`, reaproveitando `comboItemSchema`) | **SIM** |
| Repositório | `updateCombo` em **transação**: atualiza escalares → se veio `items`, substitui `combo_items` (respeitando `@@unique([comboId, serviceId])`) → **sempre** `repriceComboItems` quando mudar preço/percentual/itens (Σ `discountedPrice` == preço efetivo) | **SIM** |
| Duração | Sem `durationMinutes` no payload e campo `NULL` → mantém derivação no card (nenhum dos 60 combos do banco tem `durationMinutes` preenchido). Se `durationMinutes` vier preenchido e os itens mudarem, definir `NULL` para rederivar (decisão a confirmar) | **SIM** (opcional) |
| Testes backend | Editar combo trocando serviços **e** modo de preço (itens, rateio, soma) — hoje só existe criação (`combosPricing.integration.spec.ts:184/229`) e bloqueio cross-tenant (`offersMultiTenant.integration.spec.ts:337`); **nenhum PATCH de edição** | SIM |
| Card | `comboDiscountPercent`: ler `discountPercent` do servidor antes de derivar, mantendo "sem economia real → nada exibido"; testes: com `discountPercent` + itens novos (−20%, R$ 120 riscado, economia R$ 24, 3 itens) e sem desconto | front (decisão) |
| Formulário | Ao trocar `FIXED ↔ PERCENT`, limpar o campo que não se aplica (`ComboFormFields.tsx:332` hoje só faz `setValue('priceMode', mode)`) | front |
| Dados | **Script idempotente só de consulta/dry-run** para listar combos com `Σ discountedPrice ≠ comboPrice` (hoje: 1) — gravação só após aprovação | nenhum (correção manual/script) |

**Riscos:** substituir `combo_items` em transação afeta o histórico apenas via `AppointmentItem`
(snapshot imutável — `schema.prisma:1088`), portanto agendamentos antigos não mudam; o PATCH
passa a aceitar `items` (compatível com `toggleCombo`, que envia só `isActive` — `items`
continua opcional); não há migration e **nenhuma regra do `pricingEngine` muda**.

### 7. Estado — Fase 1 (diagnóstico) e Fase 2 (correção) implementadas

**Fase 1 encerrada em 2026-12-08 (somente leitura, sem commit, sem alteração de dados).**
**Fase 2 aprovada pelo dono e implementada no mesmo dia** — sem migration, sem alteração
de regra do `pricingEngine` e sem alteração de dados no banco.

| Peça | O que mudou |
|------|-------------|
| `backend/src/modules/catalog/catalogSchema.ts` | `comboItemSchema` extraído (era inline no `createComboSchema`) e `updateComboSchema` ganhou `items` **opcional** (`min(2)`). PATCH sem `items` (ex.: `toggleCombo` → só `isActive`) continua intocado |
| `backend/src/modules/catalog/catalogRepository.ts` | `updateCombo(id, data, barbershopId?)` agora roda em **transação**: atualiza escalares → se veio `items`, **calcula os preços antes de apagar** (`computeComboItems`, validando serviços do tenant), troca `combo_items` e zera `durationMinutes` quando não veio no payload (rederivação no card); sem `items` mas com preço/percentual alterado → `repriceComboItems` (Σ `discountedPrice` == `comboPrice`) |
| `backend/src/modules/catalog/catalogUseCases.ts` | repassa o `barbershopId` resolvido da rota ao repositório (tenant dos serviços enviados) |
| `backend/src/tests/integration/combosPricing.integration.spec.ts` | **3 testes novos**: PATCH sem `items` mantém itens intactos; edição trocando serviços **e** modo de preço (itens, rateio 75/45, Σ = 120, duração volta a NULL); itens repetidos → 400 **sem gravar** (transação) |
| `frontend/src/features/offers/OfferCardParts.tsx` | `comboDiscountPercent` passa a ler `discountPercent` do servidor **antes** de derivar; preço riscado/economia continuam ligados a `savings > 0` (nada inventado) |
| `frontend/src/features/offers/ComboFormFields.tsx` | ao trocar `FIXED ↔ PERCENT`, limpa o campo que não se aplica (sem valor antigo escondido) |
| `frontend/src/features/offers/OfferLists.test.tsx` | **2 testes novos**: cenário real do bug (−20%, R$ 120 riscado, economia R$ 24, 3 itens, `~1h20`) e `discountPercent` do servidor sem economia derivada (badge sim, riscado/não) |
| `frontend/src/features/offers/ComboForm.test.tsx` | mock de `catalogApi` + **2 testes de payload**: envia `items`/`discountPercent`/`comboPrice` calculado (280 → 224) e limpeza de campo ao trocar o modo |
| `backend/scripts/diag-combo-integrity.ts` (**novo**) | **dry-run somente leitura** (sem `--apply`): lista combos com Σ `discountedPrice` ≠ `comboPrice` e itens com `originalPrice` ≠ preço atual. Rodou em 2026-12-08: **60 combos, 1 divergente** (o editado), 0 `originalPrice` divergente |

**Gates da Fase 2 (2026-12-08):** `typecheck` front ✅ e back ✅ · testes relacionados do
front (`ComboForm`, `OfferLists`, `comboName`, `catalogApi`) ✅ · integração do back
(`combosPricing`, `offersMultiTenant`, `offersFractionalPricing`, `openapiContract` — golden
inalterado) ✅ · `docs:check` ✅ · `git diff --check` ✅ · **sem commit**.

**Pendente (fase separada, aguardando aprovação):** corrigir o **1 combo divergente** do
banco de dados (`d1a0b026-…eb68`, Σ R$ 66 ≠ R$ 96) — o script acima é a rede de segurança;
a gravação (reprecificar rateio e trocar os itens para os 3 serviços) só após autorização
explícita.

## 2026-12-08 — Frontend: sheet rolável do `ModalShell` + nome do combo sugerido

**Arquivos afetados:** `frontend/src/components/patterns/ModalShell.tsx`,
`frontend/src/components/patterns/ModalShell.test.tsx`,
`frontend/src/components/patterns/ModalShell.consumers.test.tsx` (novo),
`frontend/src/features/clients/ClientProfileSheet.tsx`,
`frontend/src/features/offers/ComboForm.tsx`,
`frontend/src/features/offers/ComboFormFields.tsx`,
`frontend/src/features/offers/comboName.ts` (novo),
`frontend/src/features/offers/comboName.test.ts` (novo),
`frontend/src/features/offers/ComboForm.test.tsx` (novo),
`frontend/src/features/offers/PromotionForm.test.tsx` (novo),
`frontend/src/features/offers/PromotionReport.test.tsx` (novo),
`frontend/src/features/billing/FinancialDrilldown.test.tsx`,
`frontend/src/pages/master-admin/AccountSegmentCard.test.tsx`,
`frontend/e2e/combo-sheet-geometry.spec.ts` (novo).

### 1. Causa raiz: o `children` do sheet morava dentro do `<header>`

| Item | Detalhe |
|------|---------|
| Constatação | No `ModalShell` com `variant="sheet"`, o `children` era renderizado **dentro do `<header>`** (`ShellHeader`) e o corpo rolável só existia quando o consumidor passava a prop `body`. O painel é `flex max-h-[92dvh] flex-col overflow-hidden`: o conteúdo ficava espremido no header (`shrink-0`) e o `footer` (Salvar/Cancelar) era empurrado **para fora da viewport** — o rodão do mouse não rolava nada (o painel tem `overflow:hidden`, que rola só por código) |
| Alcance | 5 sheets quebrados (todos `sheet` sem `body`): `ComboForm`, `PromotionForm`, `PromotionReport`, `FinancialDrilldown`, `AccountSegmentCard` |
| Antes (medido no DOM, 1280×570 / 390×700) | Painel 562 px / 692 px (a margem de 8 px já estava certa); header 942 px / 1059 px (o formulário inteiro); **sem scroller**; "Salvar"/"Cancelar" em `top=960` / `top=1081` → `inViewport: false`; a lista de serviços tinha scroller próprio (`max-h-56 overflow-y-auto`) e roubava a roda; `<html>` com `overflow: visible` (a página rolava por trás do modal) |
| Depois (mesma medição) | Cabeçalho fixo com 77 px; corpo rolável `overflow-y:auto` (420 px / 550 px visíveis × 967 px / 1084 px de conteúdo); footer fixo; "Salvar"/"Cancelar" em `top=515` / `top=649` → `inViewport: true`; **nenhum** scroller interno na lista de serviços; `<html>` e `<body>` com `overflow: hidden` (a página não rola por trás) |

### 2. Correção no shell (retrocompatível)

| Item | Detalhe |
|------|---------|
| Regra | `variant="sheet"`: **sem `body`** → o `children` vira o corpo rolável (header fixo + footer fixo); **com `body`** → o `children` continua no header (ex.: as abas do `ClientProfileSheet`) e quem rola é o `body` — como sempre foi. Regra documentada no próprio `ModalShell` |
| Marcação | `data-modal-body="sheet"` / `data-modal-footer="sheet"` para os testes medirem o scroller e o rodapé sem depender de classe |
| Trava de scroll | O `body` sozinho não bastava (o elemento que rola é o `<html>`): agora trava `body` **e** `html`, com contagem de referências (modal empilhado) e compensação da scrollbar (`padding-right`) para o layout não "puxar" ao abrir/fechar. O `ClientProfileSheet` deixou de mexer no `document.body.style.overflow` por conta própria (a trava é do shell) |
| Fora do escopo | Nos sheets que passam `body` (ServiceForm, AddCustomerForm, ProductFormModal, OwnerSubscriptionPanel, ClientProfileSheet) os botões de ação continuam **no fim do corpo rolável** (não há footer fixo). Migrá-los para `footer` é uma mudança de contrato por consumidor — **não implementada aqui** |

### 3. Nome do combo acompanha a seleção

| Item | Detalhe |
|------|---------|
| Novo combo | O nome é **sugerido** a partir dos serviços marcados, na ordem em que foram marcados, unidos por `" + "` (`Corte + Barba`). Só enquanto o dono não digitar o nome dele: campo apagado volta a ser automático; desmarcar serviço atualiza o nome (e limpa quando não sobra nenhum) |
| Editar combo | O nome salvo **nunca** é sobrescrito. Quando a sugestão difere, aparece a ação discreta **"Usar nome sugerido: …"** (botão de texto, alvo ≥ 44 px, `focus-visible:ring-2`, anúncio `aria-live="polite"`) |
| Limite | A sugestão respeita o limite de 100 caracteres do `ComboFormSchema` e, quando precisa cortar, corta no **último `" + "` inteiro** (sem reticências e sem cortar serviço no meio) |
| Sem serviço | Sem serviço marcado não há sugestão (`''`) |

### 4. Pendências

| Item | Detalhe |
|------|---------|
| Busca na lista de serviços | A lista de serviços do combo cresceu (o scroller interno foi removido) e, com muitos serviços, o dono precisa rolar para achar o serviço. **Backlog — não implementado**: campo de busca/filtro na lista de serviços |
| Ações fixas nos sheets com `body` | `ServiceForm`, `AddCustomerForm`, `ProductFormModal`, `OwnerSubscriptionPanel` e `ClientProfileSheet` mantêm os botões no fim do corpo rolável (o rodapé só fica fixo nos sheets sem `body`). **Backlog — não implementado** |
| Rolagem programática | Com `overflow: hidden` no `<html>`, uma rolagem programática (`window.scrollBy`) ainda move a página — o que está travado é a rolagem do usuário (roda do mouse/scrollbar), como manda o padrão de scroll-lock |

### 5. Testes

| Item | Detalhe |
|------|---------|
| Shell | `ModalShell.test.tsx`: conteúdo no corpo rolável (e não no header), footer como irmão do scroller, `children` no header quando existe `body` (retrocompatibilidade), trava de `body` **e** `html` |
| Consumidores | `ModalShell.consumers.test.tsx` (novo): regressão dos 5 sheets saudáveis (`ServiceForm`, `AddCustomerForm`, `ProductFormModal`, `ClientProfileSheet` — abas no header, `OwnerSubscriptionPanel` — checkout no body); `PromotionForm.test.tsx` e `PromotionReport.test.tsx` (novos) e `FinancialDrilldown.test.tsx` / `AccountSegmentCard.test.tsx` para os 4 sheets quebrados |
| Nome do combo | `comboName.test.ts` (novo): ordem, `+` separador, corte em `" + "` inteiro, limite de 100; `ComboForm.test.tsx` (novo): sugestão automática, nome manual preservado, campo apagado volta a sugerir, desmarcar atualiza/limpa, edição não sobrescreve e a ação "Usar nome sugerido" |
| E2E | `e2e/combo-sheet-geometry.spec.ts` (novo, mockado): geometria e scroll em 1280×570 e 390×700 — **falha com o código antigo** (sem scroller, footer fora da viewport, lista com scroller interno, `<html>` sem trava), foco preso (Tab chega ao "Salvar", campo em foco aparece), `Esc` fecha e devolve o scroll, e o nome sugerido no fluxo real |

## 2026-12-08 — Frontend: cards de Combos e Promoções (`/app/offers`)

**Arquivos afetados:** `frontend/src/infra/catalogApi.ts`,
`frontend/src/features/offers/OfferLists.tsx`,
`frontend/src/features/offers/OfferCardParts.tsx` (novo),
`frontend/src/features/offers/OffersManager.tsx`,
`frontend/src/features/offers/OfferLists.test.tsx` (novo),
`frontend/src/infra/catalogApi.spec.ts` (novo).

### 1. Contrato dos itens de combo: nome aninhado × `serviceName`

| Item | Detalhe |
|------|---------|
| Constatação | O backend (`comboSelect`, `catalogRepository.ts`) devolve `items[].service.name` / `items[].variation.name` — **nunca** `serviceName`. A UI lia `item.serviceName` e exibia `undefined` (item sem nome) no card |
| Correção (front) | `catalogApi.ts` normaliza **uma vez** na camada de API (`normalizeComboItem` / `normalizeServiceCombo`), aplicada em `listCombos`, `createCombo`, `updateCombo` e `duplicateCombo`. Prioridade: `service.name` → `variation.name` → `serviceName` legado (mocks) → `''` (rótulo de fallback "Serviço") |
| Backend | **Não alterado** (escopo = apresentação). Contrato real continua aninhado |
| Dívida opcional | Se um dia o backend passar a devolver `serviceName` de forma plana, remover `RawComboItem.serviceName` do adaptador — o tipo legado existe só para tolerar mocks antigos |

### 2. `durationMinutes` e `discountPercent` nulos na prática

| Item | Detalhe |
|------|---------|
| Constatação | Em combos reais os dois campos vêm `null` (verificado no banco) |
| Duração | `comboDurationLabel()`: usa `durationMinutes` quando preenchido (exato: `1h50`); senão soma `avgTimeMinutes` dos serviços do catálogo (`OffersManager` passa o mapa) e marca como aproximado (`~50min`). Sem duração conhecida, **não exibe nada** |
| Desconto | `comboDiscountPercent()`: usa `discountPercent` do servidor; senão deriva da soma dos `originalPrice` dos itens. Sem economia real (`savings = 0`) → **nenhum** percentual exibido (nada inventado) |
| Limitação | A soma usa o catálogo de serviços carregado no painel; item cujo serviço não está no catálogo contribui com `0` na duração (o preço continua sendo o do servidor) |
| Dívida opcional | Preencher `durationMinutes`/`discountPercent` no backend ao salvar o combo eliminaria a derivação no front |

### 3. Interação dos cards

| Item | Detalhe |
|------|---------|
| Ações | Ativar/desativar virou **interruptor visível** (`role="switch"` no card); "Editar" ganhou texto permanente; o menu "⋯" concentra Duplicar / Ver usos (promoção) / **Excluir por último**, com `ConfirmDialog` (`variant="danger"`) no padrão do `QueueItemCard` |
| Selos | Ícone + texto (nunca só cor): `Ativo/Inativo` nos combos; `Rascunho/Ativa/Pausada/Expirada/Esgotada` + **`Agendada`** (rascunho com início futuro) nas promoções |
| Grade | Listas passaram de pilha única para `grid gap-3 sm:grid-cols-2` (1 coluna no mobile) |
| A11y | Alvos ≥ 44px (`min-h-11`, área de clique ampliada no interruptor), `focus-visible:ring-2 ring-focus`, `title` em nomes truncados, `aria-expanded` no "+N" |

## 2026-12-08 — Frontend: interruptor ativar/desativar dos cards (`/app/offers`)

**Arquivos afetados:** `frontend/src/components/ui/Switch.tsx` (novo),
`frontend/src/components/ui/Switch.test.tsx` (novo),
`frontend/src/features/offers/OfferLists.tsx`,
`frontend/src/features/offers/OfferCardParts.tsx`,
`frontend/src/features/offers/OffersManager.tsx`,
`frontend/src/features/settings/WhatsAppAiSection.tsx`,
`frontend/e2e/offers-switch.spec.ts` (novo).

### 1. Causa raiz do thumb fora da trilha

| Item | Detalhe |
|------|---------|
| Constatação | O thumb era `absolute top-0.5` **sem âncora `left-*`**: a posição estática caía na linha vazia do `<button>` (`text-align: center`) = centro da trilha (22 px) e o `translate` somava por cima — no estado ligado o thumb medido saía 42 → 62 px em trilha de 44 px (18 px para fora); no desligado, 24 → 44 px (encostado à direita). `WhatsAppAiSection` tinha o **mesmo** defeito (provado por experimento A/B) |
| Correção | Novo `components/ui/Switch` reutilizável: thumb ancorado em `left-px top-px` + `translate-x-5`/`translate-x-0` → 2 → 22 px (desligado) e 22 → 42 px (ligado), 2 px de folga nas pontas; borda sempre presente (padding-box 42 × 22 px idêntico nos dois estados) |
| Migração | `WhatsAppAiSection` migrado para o `Switch` no mesmo padrão, sem alteração de comportamento. `OwnerNotificationsPanel` segue com o botão manual antigo (não medido) — ver §3 |

### 2. Contraste, área de clique e foco (medido no DOM)

| Item | Detalhe |
|------|---------|
| Contraste | Nenhum token fixo passava ≥ 3:1 nos 4 casos (ligado/desligado × claro/escuro); `bg-text-primary` falhava no ligado (2,37 / 2,60). Escolha medida: ligado `bg-accent-fg` (**7,3:1** escuro / **6,44:1** claro) + desligado `bg-text-primary` (**13,16:1** escuro / **14,26:1** claro) — par de tokens do DS que se inverte por tema, sem cor hardcoded |
| Área de clique | Pseudo `before:-inset-x-0.5 before:-inset-y-3` → **46 × 46 px** medidos (±2 px horizontal; com ±1 px o valor "no papel" era 44 × 46, mas o hit-test exclusivo do Chromium lia 43 px no E2E), sem inflar a trilha (44 × 24) e sem encostar no "Editar" (gap de 8 px) |
| Foco | O `disabled` nativo derruba o foco para `<body>` durante a requisição; o componente devolve o foco ao interruptor ao fim do ciclo — só quando o foco está "perdido" no body (não rouba a navegação do usuário) |

### 3. Pendências

| Item | Detalhe |
|------|---------|
| `OwnerNotificationsPanel` | Migrar para `components/ui/Switch` (mesmo padrão do `WhatsAppAiSection`) — não medido, permanece com o botão manual antigo |
| Estado | **Backlog — não implementado (decisão do dono em 2026-12-08: migração em mudança separada/trivial).** |

### 4. Testes

| Item | Detalhe |
|------|---------|
| Componente | `Switch.test.tsx`: `role`/`aria-checked`/rótulo/`title`, clique, Espaço + Enter, desabilitado, `busy` (desabilita, sem duplo clique, reabilita), devolução de foco e contrato de layout (âncora `left-px` — falha com o bug antigo) |
| Cards | `OfferLists.test.tsx`: ciclo do interruptor durante requisição (pendente → `disabled` + `aria-busy` + 1 chamada) e falha (estado anterior preservado); interruptor de promoção |
| E2E | `e2e/offers-switch.spec.ts` (mockado, desktop + mobile, 8 testes): geometria (trilha 44 × 24 e thumb dentro nos dois estados — **falha com o bug antigo**), área ≥ 44 × 44 por `elementFromPoint`, contraste ≥ 3:1 nos dois temas (com asserção de que o tema medido é o pedido), `prefers-reduced-motion`, Espaço/Enter + anel de foco visível, carregamento/falha do PATCH, 360 px sem sobreposição |

## 2026-12-06 — Frontend: confirmação de cancelamento com motivo (Fase 2)

**Arquivos afetados:** `frontend/src/features/appointments/AppointmentCancelDialog.tsx` (novo),
`frontend/src/features/appointments/cancellationNotice.ts` (novo),
`frontend/src/infra/schedulingApi.ts`, `frontend/src/contexts/SchedulingContext.tsx`.

### 1. Endpoint "será avisado?" — melhoria futura (NÃO implementar agora)

| Item | Detalhe |
|------|---------|
| Decisão (2026-12-06) | **Não** criar, neste momento, um endpoint do tipo "este cliente será avisado?". O painel continua exibindo a frase afirmativa só quando consegue comprovar as três condições (telefone do cliente + WhatsApp do salão conectado + preferência `APPOINTMENT_CANCELED` ligada) |
| Limitação atual | Mesmo com as três condições comprovadas, o backend ainda pode **não** enviar: opt-out do cliente, tenant demo, plano/assinatura sem acesso, pausa global do WhatsApp, agendamento já encerrado ou horário já passado. Esses estados **não são expostos** por nenhuma API existente ao front — só o backend os conhece. Portanto, a frase afirmativa pode, em casos de borda raros, não virar envio |
| Endereço | `GET /api/appointments/:id/cancellation-notice` (nome ilustrativo) — devolveria a decisão final ("vai avisar" / "não vai avisar" + motivo do bloqueio), calculada no backend com as mesmas guardas do `notifyClientCancellation` |
| Benefício | O front passa a prometer apenas o que o backend realmente vai fazer (elimina a divergência entre o texto do diálogo e o envio efetivo) |
| Custo | Novo endpoint OWNER-only + contrato OpenAPI + teste de integração; hoje o painel é OWNER/EMPLOYEE e o EMPLOYEE cai no texto neutro |
| Estado | **Backlog — não implementado (decisão do dono em 2026-12-06).** Quando existir, trocar `frontend/src/features/appointments/cancellationNotice.ts` pela consulta ao endpoint e remover a composição local das três condições |

## 2026-12-06 — Aviso de cancelamento ao cliente (backend)

**Arquivos afetados:** `backend/src/modules/appointments/services/notifyClientCancellation.ts` (novo),
`backend/src/modules/appointments/useCases/appointmentUseCases.ts`,
`backend/src/modules/whatsappOwnerBot/ownerBotActions.ts`.

### 1. Guarda demo/showcase — sem envio real

| Item | Detalhe |
|------|---------|
| Regra | Tenants com id iniciados em `d0000000` (seed demo) ou `d1a0b0` (demo showcase) **nunca** recebem WhatsApp real quando um agendamento é cancelado |
| Onde | `notifyClientCancellation.ts` → `isDemoTenant()` — guarda roda antes de qualquer consulta ou envio |
| Efeito | Cancelamentos no demo/showcase não viram spam para números de teste; o bloqueio fica registrado no log (`DEMO_TENANT`) |

### 2. Aviso transacional ao cliente (fire-and-forget)

| Item | Detalhe |
|------|---------|
| Ordem | O cancelamento é **persistido antes** do aviso; o envio é fire-and-forget — falha de WhatsApp não desfaz nem atrasa o cancelamento |
| Ponto único | `CancelAppointmentUseCase` é o único disparador: painel (`DELETE /appointments/:id` e `POST /appointments/:id/cancel`) e robô do dono (`whatsappOwnerBot`) usam o mesmo use case |
| Idempotência | `deduplicationKey: appt-cancel-client:<appointmentId>` + `notificationType: APPOINTMENT_CANCELED` |
| Guardas que bloqueiam o envio | Status já encerrado (`CANCELLED`/`COMPLETED`/`NO_SHOW`), horário já passado no fuso do salão, preferência `APPOINTMENT_CANCELED` desligada, opt-out do cliente, acesso de plano/assinatura e pausa global do WhatsApp |
| Anti-spam (rotinas de sistema) | `CancelAppointmentUseCase.execute(id, user, motivo, { notifyClient: false })` — cancelamentos de sistema/massa (limpeza, remoção de profissional, rotinas automáticas) **devem** passar `notifyClient: false`. O padrão é `true` (painel e robô do dono) |

### 3. O robô de atendimento (`whatsappAi`) não cancela agendamento

| Item | Detalhe |
|------|---------|
| Situação | `backend/src/modules/whatsappAi` **não** cancela: não resolve nenhum use case de cancelamento — ele apenas classifica a intenção da mensagem (as palavras "cancelar"/"cancelamento" caem no intent `reschedule`, para transferir/responder, não para executar) |
| Quem cancela | Apenas o **painel** (`AppointmentController.cancel` / `cancelWithReason`) e o **robô do dono** (`whatsappOwnerBot` → `ownerBotActions.cancelAppointment`), ambos pelo mesmo `CancelAppointmentUseCase` |
| Consequência | Não existe cancelamento por robô de atendimento; o cancelamento público do cliente (`/api/appointments/public/cancel`) é outro fluxo (`cancellationSource: CUSTOMER`) e não passa por este aviso |

## 2026-12-06 — Aviso de cancelamento ao dono (backend, Fase 3)

**Arquivos afetados:** `backend/src/modules/appointments/services/notifyOwnerCancellation.ts` (novo),
`backend/src/modules/appointments/useCases/publicManagement/PublicAppointmentManagementUseCase.ts`.

### 1. Cliente cancela pelo link público → dono avisado por WhatsApp

| Item | Detalhe |
|------|---------|
| Ponto de disparo | `PublicAppointmentManagementUseCase.cancel`, **depois** do cancelamento gravado (transação) — fire-and-forget; a resposta ao cliente não espera o envio |
| Cobertura | **Todo** cancelamento do cliente (não só os urgentes). A mensagem destaca a urgência quando o horário é < 24h |
| E-mail urgente | O e-mail existente (`appointment_urgent_cancelled`, janela de 24h) **permanece exatamente como está** e **não** é duplicado pelo WhatsApp |
| Destino | Números vinculados ao robô do dono (`OwnerBotRepository.findActiveOwnerPhonesByShop`), enviados **pela instância da plataforma** (`platform: true`). Sem número vinculado → **só log** |
| Mensagem | pt-BR, neutra (sem emoji de segmento): primeiro nome do cliente, serviço, data/hora do salão (sem conversão de fuso do servidor), motivo informado pelo cliente (sanitizado) e o destaque de urgência |
| Idempotência | Base `appt-cancel-owner:{appointmentId}` + sufixo por destinatário (hash do telefone). O sufixo é necessário porque um salão pode ter vários números vinculados — sem ele, o ledger trataria o 2º envio como duplicata do 1º e apenas um dono receberia o aviso |
| Falha | Nunca derruba o cancelamento (o serviço engole a exceção; o ponto de disparo também tem `.catch`) |

### 2. Guardas reaproveitadas do aviso ao cliente

| Guarda | Efeito |
|--------|--------|
| Tenant demo (`d0000000`/`d1a0b0`) | Não envia para o demo/showcase (log `DEMO_TENANT`) |
| Status encerrado (`CANCELLED`/`COMPLETED`/`NO_SHOW`) | Não avisa (log `APPOINTMENT_NOT_NOTIFIABLE`) |
| Horário já passado (fuso do salão) | Não avisa (log `APPOINTMENT_IN_PAST`) |
| Plano/assinatura (`hasOwnerBotAccess`) | Não avisa sem acesso vigente ao assistente |
| Preferência `APPOINTMENT_CANCELED_OWNER` do salão | Não avisa se a preferência estiver desligada (log `PREFERENCE_DISABLED`) |
| Kill switch / pausa global | Não avisa com `outboundPaused` ou com o assistente globalmente desligado |
| Opt-out do destinatário | Não avisa o número com supressão ativa (log `DESTINATION_SUPPRESSED`) |
| Telefone mascarado nos logs | O número do dono nunca aparece em log (só `maskPhone`) |

### 3. Preferências separadas por audiência (decisão de 2026-12-06 — IMPLEMENTADO)

| Item | Detalhe |
|------|---------|
| Antes | Aviso ao cliente e aviso ao dono usavam a **mesma** preferência `APPOINTMENT_CANCELED` → desligar uma desligava a outra |
| Depois | Tipo **próprio** para o aviso ao dono: `APPOINTMENT_CANCELED_OWNER` (audiência `SHOP`). O aviso ao cliente segue em `APPOINTMENT_CANCELED` (audiência `CLIENT`) |
| Onde | `backend/src/modules/notifications/services/notificationRegistry.ts` (tipo + rótulo + audiência) e `backend/src/modules/appointments/services/notifyOwnerCancellation.ts` (consulta da preferência e `notificationType`) |
| Custo | **Sem migration**: `NotificationPreference.type` é `VarChar(80)` (não é enum do banco). O tipo novo aparece sozinho no painel de preferências (`listNotificationPreferences()`) — o front renderiza a lista que a API devolve, sem mudança de código |
| Default | Salão sem linha gravada para o tipo novo → **ligado** (`defaultEnabled: true`), ou seja, o aviso ao dono começa ativo sem tocar em banco |
| Rótulos no painel | "Cancelamento de agendamento (aviso ao cliente)" e "Cancelamento de agendamento (aviso ao dono)" |

### 4. Cancelamentos de sistema — decisão de 2026-12-06 (NÃO avisar agora)

| Fluxo | Onde | Situação atual | Decisão |
|-------|-------|----------------|---------|
| Cron de resumo diário | `backend/src/shared/infra/cron/emailReminders.cron.ts:140-146` | **Não cancela nada** — apenas **conta** os cancelamentos do dia (`cancellationSource: CUSTOMER`) para o resumo por e-mail | **Sem aviso por WhatsApp** — o resumo diário já cobre o evento; notificar aqui repetiria a mesma informação várias vezes no dia |
| Depósito recusado / expirado | `backend/src/modules/deposits/depositUseCases.ts:90-93` e `:127-130` | Cancela o agendamento com `cancellationSource: SYSTEM` (falha/ausência de pagamento) | **NÃO avisar agora** (decisão do dono em 2026-12-06). O mesmo motivo se repete para vários clientes (risco de spam) e o fluxo de depósito já tem e-mail próprio |
| Ideia para o futuro (não implementada) | `depositUseCases.runDepositExpiration` | O cron expira vários depósitos de uma vez | Se um dia for avatar avisar, fazer **aviso agregado por lote** (1 mensagem por execução do cron com a contagem e a lista de horários liberados), **não** 1 mensagem por cliente. Reutilizar as mesmas guardas do `notifyOwnerCancellation` e um tipo de notificação próprio (ex.: `APPOINTMENT_CANCELED_OWNER_BATCH`) para não depender do toggle do aviso individual |
| Demais cancelamentos de sistema | — | Não existe fluxo de cancelamento em massa | **Não** notificar (evitar spam); se um dia existir, usar o mesmo padrão de guarda/flag do `notifyClient: false` do aviso ao cliente |

## 2026-12-04 — `--verify` do demo showcase: 2 falhas pré-existentes (backend)

**Arquivos afetados:** `backend/src/shared/utils/demoShowcaseSeed.ts`
(invariante `overlapCount` em `verifyDemoShowcase`), `backend/src/shared/utils/demoShowcaseDensity.ts`.

**Contexto:** regressão do seed de demonstração em 2026-12-04 (combos/promoções).
Os testes de regressão do `--verify` falharam em invariantes **não relacionados**
às ofertas — o módulo novo só escreve em `service_combos`, `combo_items`,
`vouchers` e `voucher_usages`.

### 1. Sobreposição de agenda envolvendo agendamentos `CANCELLED`

| Item | Detalhe |
|------|---------|
| Sintoma | `Error: N sobreposição(s) de agenda em <negócio>` (barbearia é o primeiro a falhar) |
| Alcance medido | **19 sobreposições em 13 dos 16** negócios do showcase (contagem por profissional/dia, igual à do verify) |
| Padrão | **todas** envolvem um agendamento `CANCELLED` sobreposto a um `CONFIRMED`/`COMPLETED`/`NO_SHOW`/`CANCELLED` vizinho (ex.: `CANCELLED 17:00+30min` vs `17:20 CONFIRMED`) |
| Causa provável | `countBusinessData` conta sobreposição de **todos os status**, enquanto a densidade só recria `CONFIRMED`/`CHECKED_IN` (`demoShowcaseDensity.ts:1191`) — cancelados são terminais e permanentes; a colocação de novos horários não considera (ou já não considerava) os slots ocupados por cancelados antigos |
| Reprodução | `SEED_DEMO=true npm run prisma:seed:demo-showcase -- --verify` (falha na fase de banco, antes da matriz autenticada da API) |
| Impacto | Impede o `--verify` completo em qualquer banco que já tenha cancelados sobrepostos |

### 2. Regra "receita do mês corrente > anterior" dependente do dia do mês

| Item | Detalhe |
|------|---------|
| Sintoma | `Error: Receita do mês corrente não superou a anterior em N negócios` |
| Alcance medido | **0/16** negócios passam em **04/12** (ledger de 05/06 a agora; ex.: fotografia dez=24.746,62 ≤ nov=50.447,47) |
| Causa provável | a regra compara dezembro parcial (4 dias) com novembro completo; só passa quando a receita acumulada do mês corrente ultrapassa a do anterior (em dezembro, por volta de ~dia 11-12 pelo ritmo médio) — invariante sensível à data de execução |
| Reprodução | `SEED_DEMO=true npm run prisma:seed:demo-showcase -- --verify --only=fotografia` |
| Impacto | `--verify` só é executável em parte do mês; não é regressão de código |

**Decisão (2026-12-04):** registrar e **não corrigir agora** — correção de densidade/verify
fica para tarefa própria, com aprovação explícita.

**Reconferência (2026-12-04, após a aprovação da Fase 1):** as duas invariantes
foram reprodutidas **sem alterar o `--verify`** (replicação em SQL das mesmas
contagens: sobreposição por profissional/dia com a duração do serviço, e
`cash_movements` de `SERVICE_SALE`/`PACKAGE_SALE` por mês civil de São Paulo).
Os números continuam idênticos: **19 sobreposições em 13 dos 16** negócios —
**todas** com um `CANCELLED` envolvido — e **0/16** passam na regra de receita
(fotografia: dez = 24.746,62 ≤ nov = 50.447,47). Nenhuma correção aplicada.

**Atualização (2026-12-05, Fase 3):** as duas falhas **não foram corrigidas**,
mas deixaram de abortar o `--verify` no primeiro tenant: agora são coletadas
por negócio (`overlapFailures`/`momFailures`) e lançadas juntas ao final em
`DemoShowcaseVerificationError`, que carrega os **relatórios parciais** — o
script imprime todas as tabelas antes de sair com exit ≠ 0. Todas as demais
checagens novas (ofertas, referências 1:1, HEAD das URLs assinadas) rodam para
os 16 negócios mesmo com as falhas pré-existentes presentes.

**Encerramento (2026-12-06, Fase 3 — passos 3/4):** as duas invariantes
continuam **sem correção**. Última rodada completa (`--verify --api=…`):
exit 1 somente por elas, agora em **15/16 negócios** cada — `fotografia` passa
nas duas porque foi recriada do zero no mesmo dia (`--purge --confirm
--only=fotografia` + `--only=fotografia`), com ledger fresco e sem sobreposição
herdada. Nenhuma checagem nova falhou: ofertas (4 combos + promoções,
`GET /offers`, `pricing/preview`, 403 em `LAW_FIRM`), referências 1:1,
**Cloudinary == banco nos 16 tenants** e HEAD 200 das URLs assinadas.

---

## 2026-12-06 — Fase 3 do showcase: efeitos colaterais conhecidos (backend)

**Contexto:** Fase 3 do demo showcase (ofertas + imagens de referência).
Nada abaixo é bug novo de produto; são **consequências esperadas** de execuções
reais contra banco + Cloudinary, registradas para quem for rodar os scripts.

### 1. Cancelamento real deixa o agendamento `CANCELLED` — restaurar exige `--purge --confirm` + seed

| Item | Detalhe |
|------|---------|
| O que foi observado | O cancelamento executado pelo **fluxo real** da API (prova da Fase 3, linha `d1a0b030-5000-4000-8000-569c1447444b`) marcou o agendamento como `CANCELLED` (`canceledAt` + `cancellationSource`) e deixou a linha de referência com `deletedAt`, com **só o asset daquela linha** removido (as demais 9/9 URLs assinadas continuaram HTTP 200) |
| Por que persiste | `CANCELLED` é **estado terminal**: o `--refresh` não recria nem desfaz (`demoShowcaseDensity.ts:1180-1182` — "concluídos, cancelados, faltas … permanecem imutáveis — inclusive no refresh"), e a linha com `deletedAt` **não é ressuscitada** pelo seed de referências |
| Restauração | Seed/refresh **não** desfazem; a única restauração comprovada é `--purge --confirm` + seed. Feito em 2026-12-06 em `fotografia`: 4 combos, 4 promoções, 6 linhas → 6 assets novos, 0 órfãos |
| Estado medido em 2026-12-06 | Banco com **0** linhas de referência em `deletedAt` e **nenhum** cancelamento com `canceledAt` na janela da prova — as execuções seguintes com **janela de datas deslocada** reancoraram a fixture; os 896 `CANCELLED` existentes são os gerados pelo seed (5 motivos do fixture). Sem correção registrada: quem precisar do estado pré-cancelamento deve purge + seed do tenant |

### 2. `--refresh` gera assets NOVOS quando a janela de datas muda

| Item | Detalhe |
|------|---------|
| Comportamento | O `public_id` é derivado do **id da linha** (Opção B). Janela deslocada ⇒ novos agendamentos futuros ⇒ **novas linhas com ids novos** ⇒ **novos uploads** para o Cloudinary (ex.: `fotografia` recriada em 2026-12-06: 6 linhas → 6 uploads novos) |
| Quando NÃO envia nada | Só quando os **ids se repetem**: mesma janela/id de linha ⇒ 0 uploads, tudo resolve por reuso (medição da Fase 3: 7 negócios, 0 uploads) |
| Limpeza automática | Os assets da fixture listados no Cloudinary **sem nenhuma linha viva** são apagados na reconciliação (`obsoleteCandidates`/`obsoleteRemoved`), sempre depois de todas as linhas novas `ATTACHED` e com checagem global de linha viva (inclusive de outros tenants) |
| Por que não é bug | É o custo esperado do fixture com janela móvel; a contagem de assets é sempre reconciliada com o banco (`--verify` exige **Cloudinary == linhas vivas**) |

---

## 2026-08-29 — Componente reutilizável ConfirmDialog + substituição no ServiceManager

**Arquivos afetados:**
- NOVO: `src/components/ui/ConfirmDialog.tsx`
- `src/components/domain/ServiceManager.tsx`

**Motivo:** A confirmação de exclusão de serviço usava `window.confirm()`
nativo do navegador, que renderiza um alerta cinza fora do design system do
app. O projeto já tinha modais customizados (ReturnToQueueModal.tsx, etc.)
com padrão visual consistente — overlay, FocusLock, card arredondado,
botões estilizados. Faltava um componente genérico de confirmação que
pudesse ser reaproveitado nos outros 7 arquivos que ainda usam
`window.confirm()`.

**Mudanças implementadas:**

| Arquivo | Mudança |
|---------|---------|
| `ConfirmDialog.tsx` (NOVO) | Componente genérico de confirmação com props `open`, `title`, `message`, `variant`, `submitting`, `onConfirm`, `onClose` |
| `ConfirmDialog.tsx` | Overlay `fixed inset-0 z-[80] bg-black/55`, fecha ao clicar fora ou pressionar Escape |
| `ConfirmDialog.tsx` | `<FocusLock returnFocus>` envolvendo o card |
| `ConfirmDialog.tsx` | Card `rounded-2xl border-border bg-surface p-5 shadow-xl max-w-sm` |
| `ConfirmDialog.tsx` | Variant `danger`: botão confirmar `bg-danger text-white hover:opacity-90` |
| `ConfirmDialog.tsx` | Variant `default`: botão confirmar `bg-accent text-accent-fg hover:bg-accent-hover` |
| `ConfirmDialog.tsx` | `role="dialog" aria-modal="true"` com `aria-labelledby` |
| `ServiceManager.tsx` | Novo estado `serviceToDelete` (replacing `confirm()`) |
| `ServiceManager.tsx` | Clique na lixeira abre `<ConfirmDialog>` com nome do serviço na mensagem |
| `ServiceManager.tsx` | `onConfirm` chama `onDelete(serviceToDelete.id)` e limpa o estado |

**Arquivos com `window.confirm()` pendentes (fases futuras):**
- `AppointmentCalendar.tsx`
- `ProfileAvatarSection.tsx`
- `SettingsManager.tsx`
- `QueueItemCard.tsx`
- `ClientsManager.tsx`
- `PostsManager.tsx`
- `BillingTab.tsx`
- `MasterAdminDashboard.tsx`

**Validação:**
- `tsc --noEmit` frontend: zero erros novos nos arquivos afetados
- Padrão visual idêntico ao ReturnToQueueModal (overlay, FocusLock, botões, Escape)
- Cancelar fecha sem excluir. Confirmar exclui e fecha. Escape fecha sem excluir. Clicar fora fecha sem excluir.

---

## 2026-08-29 — Redesign UX: unificar dois blocos de WhatsApp em Configurações

**Arquivo afetado:** `src/components/domain/SettingsManager.tsx`

**Motivo:** Existiam dois blocos de WhatsApp em cards separados na tela de
Configurações — o input "WhatsApp de Avisos" (dentro do card "Configurações
Gerais") e o componente `<SalonWhatsAppConnection />` (card separado com QR
code e status de conexão). O usuário dono confundia os dois, achando que
estavam duplicados ou que eram a mesma coisa.

**Mudanças implementadas:**

| Item | Antes | Depois |
|------|-------|--------|
| Input "WhatsApp de Avisos" | Dentro do card "Configurações Gerais" (junto com Nome e Logo) | Movido para dentro do card unificado de WhatsApp |
| Container visual | Dois cards separados e independentes | Um único `<div>` com título "WhatsApp" contendo ambos |
| Sub-card de conexão | Título "WhatsApp do salão" com borda `border-accent/40` | Mantido, mas com subtítulo "Este é o número que **envia** as mensagens (fila, lembretes, posts)." |
| Rótulo input de avisos | "WhatsApp de Avisos" | "Receber avisos em outro número (opcional)" |
| Help text do input | "Número que recebe o aviso quando um cliente entra na fila. Quem envia é o WhatsApp conectado no cartão abaixo." | "Deixe em branco para usar o mesmo número conectado acima." |
| Card "Configurações Gerais" | Nome + Logo + WhatsApp de Avisos | Só Nome + Logo |

**Props do SalonWhatsAppConnection:**

| Prop | Tipo | Descrição |
|------|------|-----------|
| `barbershopId` | `string` (obrigatório) | ID da barbearia para consulta de status |
| `whatsapp` | `string` (novo) | Valor controlado do input de avisos |
| `onWhatsappChange` | `(value: string) => void` (novo) | Callback para atualizar o valor |

**Fluxo visual:** título "WhatsApp" → sub-card com QR/status → input "Receber avisos em outro número" → help text. Tudo num único card, sem ambiguidade.

---

## 2026-08-29 — Fix: Erro cru do Google vazando pro usuário no upload de logo/avatar

**Arquivos afetados:**
- Backend: `src/shared/container/providers/StorageProvider/implementations/GcsStorageProvider.ts`
- Frontend: `src/utils/errorMessage.ts`

**Motivo:** Quando GCS não está configurado (sem key file, sem credentials JSON,
sem ADC), as chamadas `generateSignedUploadUrl()` e `uploadBuffer()` do
GcsStorageProvider lançavam erros cru do `google-auth-library` (ex: "Could not
load the default credentials. Browse to https://cloud.google.com/docs/...") sem
nenhum tratamento. Como não são `AppError`, não tinham statusCode — e o
`errorMessage.ts` do frontend só substituía mensagens que batiam em
`TECHNICAL_PATTERN` ou `NETWORK_PATTERN`, deixando o texto técnico em inglês
vazar inteiro até a tela do usuário.

**Mudanças implementadas:**

| Arquivo | Mudança |
|---------|---------|
| `GcsStorageProvider.ts` | Novos métodos `isCredentialError()` e `wrapStorageError()` |
| `GcsStorageProvider.ts` | `generateSignedUploadUrl()` envolvido em try/catch → re-throw como `AppError` |
| `GcsStorageProvider.ts` | `uploadBuffer()` envolvido em try/catch → re-throw como `AppError` |
| `errorMessage.ts` | Novo regex `SDK_PATTERN` detecta termos como `credentials`, `google-auth`, `cloud.google.com/docs` |
| `errorMessage.ts` | `SDK_PATTERN` adicionado às checagens de `Error` e `ApiError` — trata como fallback técnico |

**Comportamento por cenário:**

- **Credencial ausente/inválida:** `AppError` 503 com mensagem PT-BR + `GCS_SETUP_HINT`
- **Erro de rede/bucket:** `AppError` 502 com mensagem PT-BR genérica (original logada no backend)
- **Frontend (defesa em profundidade):** `SDK_PATTERN` captura qualquer mensagem técnica de SDK de terceiro que chegue cru e retorna `fallback` em vez de expor o texto em inglês

**Validação:**
- `tsc --noEmit` backend: zero erros novos (todos os erros existentes são pré-existentes)
- `tsc --noEmit` frontend: zero erros novos (mesmos erros pré-existentes)
- Sem GCS: upload mostra "Não foi possível conectar ao storage de imagens..."
- Com GCS: upload continua funcionando sem regressão

**Fix (2026-08-29):** `wrapStorageError()` reembalava `AppError` já formatados
(503 com `GCS_SETUP_HINT`) que vinham de `bucketName getter`,
`assertValidCredentials()` e `assertServiceAccountJson()`, transformando-os na
mensagem genérica "Erro ao acessar o storage de imagens. Tente novamente." (502).
Corrigido adicionando `if (err instanceof AppError) throw err` no início de
`wrapStorageError()` para preservar erros já específicos.

---

## 2026-08-28 — Redesign UX: Agenda (Salão/Profissional)

**Arquivo afetado:** `src/components/domain/AppointmentCalendar.tsx`

**Motivo:** Quando a barbearia tem apenas 1 StaffMember, as abas "Salão" e
"Profissional" ficavam visualmente redundantes — a aba Profissional mostrava
o nome do profissional duas vezes (dropdown + cabeçalho de coluna), e a aba
Salão mostrava a mesma tabela com coluna extra "Sem prof.". Isso confundia o
usuário dono, que achava que a UI estava quebrada.

**Mudanças implementadas:**

| Item | Antes | Depois |
|------|-------|--------|
| Toggle Salão/Profissional | Sempre renderizado | Oculto quando `staff.length <= 1` |
| Default `view` | `'salon'` para owner | `'salon'` sempre (toggle inativo sem staff múltiplo) |
| Default `selectedStaffId` | `staff[0]?.id` para owner | `'any'` quando `staff.length > 1` e owner |
| Cabeçalho coluna (professional) | Nome do profissional (redundante) | Label neutro "Horários" |
| Subtítulo dropdown | Nenhum | "Visão por profissional" quando `staff.length > 1` |
| `useEffect` de reset | Nenhum | Força `view = 'salon'` se staff cai para <= 1 (exceto EMPLOYEE) |

**Comportamento por cenário:**

- `staff.length === 0`: Sem toggle, view fixa em `'salon'`, tabela com coluna "Sem prof."
- `staff.length === 1`: Sem toggle, view fixa em `'salon'`, tabela com 1 coluna (nome do profissional)
- `staff.length === 1` + `EMPLOYEE`: Sem toggle, view fixa em `'professional'`, nunca resetada pelo useEffect
- `staff.length > 1`: Toggle ativo, owner entra em "Qualquer profissional", employee continua fixo no próprio ID

**Fix (2026-08-28):** O `useEffect` de reset sobrescrevia a view `'professional'` de
funcionários (EMPLOYEE) em barbearias com 1 staff, forçando `'salon'` e violando a
regra de que EMPLOYEE sempre vê a própria agenda. Corrigido adicionando a checagem
`currentUserRole !== 'EMPLOYEE'` na condição do efeito.

**Fix 2 (2026-08-28):** Botão "Hoje" no cabeçalho da agenda sempre mostrava o texto
"Hoje" independente da data selecionada, induzindo o usuário a achar que estava no dia
atual. Corrigido para exibir "Hoje" quando `selectedDate` é hoje e "Voltar para hoje"
caso contrário.

---

## 2026-08-28 — Upload de logo na tela Perfil

**Arquivos afetados:** `src/components/domain/ShopProfile.tsx`,
`src/pages/StaffDashboard.tsx`

**Motivo:** A tela Perfil (`/app/profile`) só exibia a logo em modo leitura.
Como é onde o dono naturalmente vê o card do salão, precisava da mesma
capacidade de upload que já existia em Configurações (SettingsManager.tsx).

**Mudanças implementadas:**

| Item | Detalhe |
|------|---------|
| `onNotify` prop | Novo prop opcional na interface `ShopProfileProps` para reportar sucesso/erro |
| Estado local `logoUrl` | Sincronizado com `settings.logoUrl` via `useEffect` |
| `canEditLogo` | `true` quando `audience === 'staff'` E `currentUser.role === 'OWNER'` |
| Upload (overlay hover) | Padrão Camera overlay (`group-hover:opacity-100`) sobre a logo, `<input type="file">` oculto |
| Fluxo de upload | `getLogoUploadUrl` → PUT → `confirmLogo` (mesmo padrão do SettingsManager) |
| Remoção de logo | Botão "Remover logo" (Trash2) quando `logoUrl` existe, com `confirm()` antes |
| Aceitos | `image/jpeg`, `image/jpg`, `image/png`, `image/webp` |
| `StaffDashboard` | Passa `onNotify={showToast}` para `<ShopProfile />` |

**Comportamento por role:**

- `OWNER` + `audience='staff'`: Upload habilitado, hover mostra câmera, botão remover disponível
- `EMPLOYEE` + `audience='staff'`: Somente leitura (sem controles de edição)
- `audience='public'`: Somente leitura (comportamento inalterado)
