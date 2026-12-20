# Mapa de domínio — Frontend ↔ API

Código existente ≠ comprovadamente funcional em produção. Distinguir:

| Estado | Significado |
|---|---|
| **Implementado** | Há UI + chamada HTTP + rota backend correspondente |
| **Habilitado por config** | Depende de env/flag/plano (ex.: OTEL, GCS, WhatsApp) |
| **Validado** | Há testes automatizados cobrindo o fluxo (unit/e2e) |

## Domínios

| Domínio | UI principal | API FE | Backend (prefixo típico) |
|---|---|---|---|
| Auth | `LoginPage`, reset/verify | `authApi` | `/api/auth` |
| NFS-e e contabilidade | `InvoicesHub`, `FiscalSettingsPanel`, `AccountingPanel`, `/master/fiscal` | `invoicesApi`, `fiscalAdminApi` | `/api/invoices` |
| Assinatura / planos | `PlansPage`, `CheckoutPage`, `OwnerSubscriptionPanel` | `plansApi`, `subscriptionsApi`, `paymentsApi` | `/api/plans`, `/api/subscriptions`, `/api/payments` |
| Barbearia / settings | `SettingsManager` | `barbershopApi` | `/api/barbershops` |
| Assistente no WhatsApp (dono) | `OwnerBotSection` (Configurações → WhatsApp) | `ownerBotApi` | `/api/barbershops/:id/owner-bot/*` |
| Atendente de IA no WhatsApp (cliente final) | `WhatsAppAiSection` (Configurações → WhatsApp) — liga/desliga por salão, conversas, logs, analytics e teste de mensagem | `whatsappAiApi` | `/api/barbershops/:id/ai/*` (settings, conversations, intent-logs, stats, process) |
| Importação de planilhas (dono) | `DataImportWizard` + passos em `features/dataImport/` (Configurações → Importar dados) — multi-aba: 10 tipos, atribuição de tipo por aba, mapa/opções por aba | `dataImportApi` | `/api/barbershops/:id/imports*` (upload, alvo, colunas, dry-run, confirmar, desfazer, cancelar, template por tipo) |
| Aparência da página pública | `PageAppearancePanel` (aba Link), wrapper `ShopPageTheme` no `PublicHome` | `pageThemeApi` | `/api/barbershops/:id/page-theme*` (GET/PUT + cover; Cloudinary) |
| Catálogo / serviços | `CatalogManager`, `ServiceManager`, `ServiceForm` | `barbershopApi` / services | `/api/services` |
| Combos e promoções | `OffersManager` (painel do dono), `ComboForm`, `PromotionForm`, `AppointmentScheduler` (cupom e combo na agenda pública) | `catalogApi` (combos), `offersApi` (promoções, ofertas, cotação) | `/api/barbershops/:id/combos*`, `/api/barbershops/:id/promotions*`, `/api/barbershops/:id/offers*`, `/api/barbershops/:id/pricing/preview` |
| Equipe | `TeamManager` | `usersApi` | `/api/users` |
| Fila | `QueueItemCard`, `PublicHome` | `schedulingApi` | `/api/queue` |
| Agenda | `AppointmentScheduler`, booking modal, `AppointmentCalendar` + `AppointmentCancelDialog` (cancelamento pelo painel) | `schedulingApi` | `/api/appointments`; cancelamento do painel: `POST /api/appointments/:id/cancel` (motivo opcional) |
| Imagens de referência (agendamento) | `ReferenceImageUploader` (agenda pública + modal do dono), `AppointmentReferenceGallery` (galeria do dono), toggle em `AppointmentPolicySection` | `referenceImagesApi` | `/api/barbershops/:id/reference-images*` (config, upload, legenda, remoção), `/api/appointments/reference-images/upload`, `/api/appointments/:id/reference-images*` |
| Clientes CRM | `ClientsManager`, `ClientProfileSheet` | `clientsApi`, `crmApi` | `/api/clients`, `/api/crm` |
| Casos do cliente (advocacia) | `ClientCasesPanel` (aba "Casos") | `clientsApi` (`listCases`/`createCase`/`updateCase`/`deleteCase`) | `/api/clients/:id/cases` |
| Gestão de processos (escritório) | `CasesHub` (pipeline, lista, novo processo, transferências), `CaseDetail` (visão geral, tarefas, prazos, andamentos, documentos, contratos, horas, intimações, honorários/NFS-e, compartilhamento com o portal), `DeadlinePanel` (calendário de prazos + feriados) | `casesApi` (`list`/`pipeline`/`overview`/`listTasks`/`listDeadlines`/`listEvents`/`listDocuments`/contratos/horas/intimações/êxito/NFS-e/transferências/feriados/relatórios) | `/api/cases*` (feature `caseManagement` do segmento) |
| Assinatura de contrato (público) | `SignContractPage` (`/assinar/:token`) | `casesApi` (`getPublicContract`/`signContract`/`declineContract`) | `/api/contracts/sign/:token` (token do signatário é a credencial) |
| Casos no portal do cliente | `ClientPortalDashboard` (aba "Processos") | `clientPortalApi` (`getCases`) | `/api/client/portal/cases` (só o que o escritório compartilhou) |
| Segmentos / gate | `BusinessSegmentSection`, `SegmentPicker`, `ServiceForm` | `barbershopApi.listServices` (envia token → lista interna) | `/api/services` (público com `authenticateOptional` → `publicBookable`) |
| Pacotes | `PackageCatalog`, `BookPackageSessionsModal` | `packagesApi` | `/api/service-packages`, `/api/client-packages` |
| Produtos / estoque / PDV | `ProductsHub`, painéis em `products/` | `productsApi` | `/api/products` (incl. `DELETE /api/products/:id`), inventory, retail |
| Reserva de produto (público) | `PublicProductCarousel`, `PublicProductPage`, painel `ProductReservationsPanel` | `publicProductsApi`, `productsApi` | `/api/barbershops/:id/public-products*`, `/api/product-reservations` |
| Financeiro owner | `OwnerFinancialPanel`, `FinancialDashboard` | `financialApi` | `/expenses`, `/fiado`, `/barbershop/*` |
| Comissões | painéis de comissão (domain) | `commissionsApi` | `/api/commissions` |
| Notificações | `OwnerNotificationsPanel`, health | `notificationsApi` | `/api/notifications` |
| Posts / feed / perfil social | `PostsManager`, `ShopProfile`, `PublicPostPage` | `postsApi`, `barbershopApi`, `socialApi` | `/api/feed`, `/api/posts`, `/api/salons/:salonId/*`; link direto `/saloes/:salonId/posts/:postId`; listar, apagar, publicar e enviar posts pelo painel |
| Editor de posts (Design v3) | `PostEditor`, `DesignEditor`, `PostPreviewBox` | `postsApi` | `GET /api/posts/designs`, `POST /api/posts/designs/preview`, `POST /api/posts`, `PATCH /api/posts/:id`, `POST /api/posts/:id/publish`, mídia em `/api/posts/media*` (upload multipart com `inGallery`, `title`, `priceCents` — campos antes do arquivo — e `PATCH /api/posts/media/:id` para editar nome/preço) e envio em `/api/posts/:id/whatsapp*`; o frontend não consome `GET /api/posts/templates`, `GET /api/posts/palettes`, `GET /api/posts/preview` nem `POST /api/posts/generate`; sem agendamento na UI (rotas `POST /api/posts/:id/schedule*` e `GET /api/posts/scheduled` permanecem só no backend) |
| Indicações | `OwnerReferralsPanel` | `referralsApi` | `/api/referrals` |
| Master admin | `BillingTab` + páginas de `pages/master-admin/` | `adminApi` | `/api/admin/*` |
| Tráfego do site (master) | `TrafficOverviewPage` (`/master/traffic`: períodos, áreas, KPIs, série, origens e CSV) + `OverviewTrafficCard` (`/master/overview`: visitantes de hoje e dos últimos 7 dias, somente com `internal:traffic:read`) | `adminTrafficApi` (`getTrafficReport`, `exportTrafficCsv`) | `/api/admin/traffic`, `/api/admin/traffic/export` |
| Beacon anônimo de tráfego | `TrafficBeaconListener` (somente padrões literais de rota e host do referrer; lista em `docs/agents/BUSINESS_RULES.md` e contrato em `docs/TRAFFIC_BEACON_BACKEND_CONTRACT.md`) | `trafficBeaconApi` (`sendTrafficBeacon`) | `POST /api/ping` |
| Visitas ao salão (dono) | `SalonTrafficSection` (aba Link Público `/app/link`: cards hoje/7/30 dias, série, seções, origens, período) + `SalonVisitsCard` (aba Hoje, link p/ `/app/link`) — OWNER do salão ou MASTER_ADMIN com `internal:traffic:read` | `salonTrafficApi` (`getSalonTraffic`), beacon de salão: `trafficBeaconApi` (`sendSalonTrafficBeacon`, com `kind`/`salonType` e supressão do dono via `authStorage`) + `useSalonTrafficTabBeacon` | `GET /api/barbershops/:id/traffic` (implementado; 402 `SUBSCRIPTION_REQUIRED` → mensagem de assinatura + link p/ `/planos`; 403 `CPF_BLOCKED` → mensagem neutra de acesso bloqueado, sem link e sem retry), `POST /api/ping` com `salon`/`salonType`/`kind` |
| Cortesia de plano (master) | `AccountDetailPage` / `AccountActionsPanel`; contexto do dono respeita acesso e dashboard do plano concedido | `adminAccountActionsApi`, `subscriptionsApi` | `POST /api/admin/accounts/:id/grant-plan`, `POST /api/admin/accounts/:id/revoke-plan`, `/api/subscriptions/me` |
| Segmentos (master) | `SegmentsPage` (catálogo versionado), `AccountsPage` (filtro/coluna de segmento), `AccountSegmentCard` (troca com prévia de impacto e ciência de conflitos) | `adminInternalApi` (`getSegments`, `updateAccountSegment`, `getAccounts` com `segment`) | `/api/admin/segments`, `PATCH /api/admin/barbershops/:id/segment` |
| Financeiro por salão (master) | `RevenueSection` (lista de salões por despesas/fiados), `FinancialDrilldown` (assinatura, faturas, pagamentos, reembolsos, despesas por tipo/categoria, fiados e CSV), `AccountDetailPage` (atalho) | `adminApi` (`getFinancialBarbershops`, `getFinancialBarbershopDetail`, `exportBillingStatementCsv` com `barbershopId`) | `/api/admin/financial/barbershops*`, `/api/admin/billing/statement.csv` |
| CRM (master) | `CrmBackfillPanel` em modo global (histórico paginado com filtros status/escopo, detalhe da execução e trava de disparo duplicado) | `adminCrmApi.backfillRuns` + `crmApi.backfillAll` | `/api/admin/crm/backfill/runs`, `/api/crm/backfill/all` |
| Controle master do WhatsApp | `WhatsAppOverviewPage`, `WhatsAppShopsPage` (lote), `WhatsAppConversationsPage`, `WhatsAppQueuesPage`, `WhatsAppInstancesPage` (reconectar/deslogar + QR), `WhatsAppFailuresPage` (reenvio), `WhatsAppOwnerLogsPage` | `adminWhatsappApi` | `/api/admin/whatsapp/*` (`overview`, `instances`, `platform-settings`, `shops*`, `notifications*`, `outbox*`, `queues*`, `ai/conversations*`, `owner-bot/action-logs`) |
| Contato público | `ContactPage` | `contactApi` | `/api/contact` |
| Realtime | polling + `realtimeWs` | `realtimeWs` | `/ws` (quando habilitado) |

## Variáveis de ambiente (frontend) — nomes e finalidade

| Var | Finalidade |
|---|---|
| `VITE_API_URL` | Base URL da API em produção |
| `VITE_MERCADOPAGO_PUBLIC_KEY` | Tokenização de cartão no browser |
| `VITE_GOOGLE_CLIENT_ID` | SSO Google |
| `VITE_RECAPTCHA_SITE_KEY` | reCAPTCHA v3 |
| `VITE_PRODUCT_TOUR_VIDEO_URL` | Vídeo de tour (opcional) |
| `VITE_PWA_INSTALL_VIDEO_URL` | Vídeo PWA (opcional) |
| `VITE_TRAFFIC_BEACON_ENABLED` | Beacon anônimo de tráfego; `false` no `.env.example`, habilitado no build de produção por `render.yaml` (novo deploy necessário) |
| `VITE_POSTS_ENABLED` | Liga o módulo de Posts (editor, feed público, stories); `false` no `.env.example` |
| `VITE_DESIGN_POSTS_ENABLED` | Sub-flag de `VITE_POSTS_ENABLED`: liga o gerador de artes em `/app/posts`; `false` = a tela é "só Fotos" (galeria do perfil) |

Fonte: `.env.example`. Não documentar segredos.
