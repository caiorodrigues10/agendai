# Backlog Técnico — Frontend

> **Nota (2026-12-04):** as entradas mais recentes (2026-12-04 e 2026-12-06) são do **backend**
> (`agendai-back-end`), registradas aqui porque este é o único `BACKLOG-TECNICO.md`
> do monorepo. Não foram corrigidas — são pré-existentes/observadas e ficam documentadas.
> A entrada de 2026-12-06 sobre o **frontend** registra decisão de produto (melhoria
> futura deliberadamente **não** implementada).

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
