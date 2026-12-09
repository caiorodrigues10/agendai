# Estrutura — Frontend (`agendai`)

Árvore relevante (exclui `node_modules`, `dist`, caches, backups e artefatos Graphify).

```
agendai/
├── AGENTS.md                 ← ponto de entrada para IAs
├── CLAUDE.md / GEMINI.md
├── package.json
├── vite.config.* / vitest.config.ts / playwright.config.*
├── .storybook/               ← config Storybook + test-runner visual
├── visual-regression/        ← snapshots de regressão visual (jest-image-snapshot)
├── e2e/                      ← Playwright
├── scripts/                  ← auditorias, check-docs, test:visual, patch storybook
├── docs/
│   ├── agents/               ← inventários deste manual
│   ├── restructure/          ← plano e status da reestruturação por etapas
│   ├── ai-rules.md           ← legado (aponta para AGENTS.md)
│   └── …
└── src/
    ├── app/                  ← index.tsx (providers) + App.tsx (rotas)
    ├── index.css             ← orquestrador (importa styles/*)
    ├── styles/               ← tokens, base, vendors, features/weather
    ├── mocks/                ← handlers MSW (Storybook/testes)
    ├── schemas.ts            ← Zod (formulários)
    ├── schemas.offers.ts     ← Zod dos formulários de combos/promoções (arquivo próprio)
    ├── types.ts
    ├── layouts/
    │   ├── admin/             ← AdminLayout (rota /master)
    │   ├── app/               ← AppLayout, Header, StaffNavigation (painel)
    │   └── marketing/         ← MarketingLayout (SeoHead + fundo + Nav + Footer; 12 páginas)
    ├── features/
    │   ├── queue/             ← piloto de feature (barrel index.ts; padrão p/ demais áreas)
    │   ├── appearance/        ← ThemePreview, PreviewFullscreenModal, previewMockup/previewControls,
    │   │                        useFitScale (prévia inline e tela cheia com escala compartilhada)
    │   ├── clients/           ← AddCustomerForm, ServiceCard, ClientsTab, ClientsManager, ClientProfileSheet
    │   ├── cases/             ← CasesHub, CaseDetail, DeadlinePanel, caseLabels (gestão de processos do escritório)
    │   │                      + CaseContractsTab, CaseTimeEntriesTab, CaseIntimationsTab, CaseBillingTab,
    │   │                        CaseTransfersPanel (contratos/assinaturas, horas, intimações, honorários+NFS-e,
    │   │                        transferência entre unidades)
    │   ├── appointments/      ← Scheduler, Calendar, BookingModal, BookPackageSessionsModal,
    │   │                        ReferenceImageUploader, AppointmentReferenceGallery
    │   ├── onboarding/        ← OnboardingChecklist, ActivationChecklist
    │   ├── crm/               ← CrmIntelligencePanel, CrmMergePanel(+test), CrmBackfillPanel(+test)
    │   ├── shop/              ← ShopProfile, ShopFloorControls
    │   ├── catalog/           ← CatalogManager, ServiceManager, ServiceForm, PackageCatalog, CategoryManager(+test)
    │   ├── offers/            ← OffersManager (painel do dono), ComboForm, PromotionForm, OfferLists,
    │   │                        OffersToolbar, PromotionReport, usePricingQuote, useOffersCatalog
    │   │                        (combos e promoções — preço sempre calculado pelo servidor)
    │   ├── products/          ← ProductsHub + 7 painéis/modais + productMoney/productStock (Etapa 6b)
    │   ├── finance/           ← CashPanel, FinancialDashboard, OwnerFinancialPanel, ProfitEngine, Weather, DemandAlert + barrel (Etapa 5b)
    │   ├── goals/ loyalty/ waitlist/ recurring/ recommendations/ equipment/ deposits/
    │   │                      ← painéis do StaffDashboard com barrel próprio (Etapa 5b)
    │   ├── data-import/        ← DataImportWizard + passos (upload, alvo, colunas, validação, prévia,
    │   │                        confirmação, conclusão) e hooks do assistente de importação de planilhas
    │   ├── settings/          ← SettingsManager (+ ShopCityField, WeatherForecastCard, AppointmentPolicy,
    │   │                          SalonWhatsAppConnection, OwnerBotSection, BusinessSegmentSection,
    │   │                          OperationModeSection extraídos),
    │   │                          AccountPrivacy, EmailHistory/Preferences, ProfileSettings, ProfileAvatar,
    │   │                          QueueAlertSettings + barrel (Etapa 6c)
    │   │                          SettingsNav (+ settingsSections.ts com SETTINGS_SECTIONS/GROUPS):
    │   │                          navegação das 10 seções — coluna lateral agrupada em ≥1280px e faixa
    │   │                          de abas com snap/rolagem horizontal abaixo disso (o Tabs compartilhado
    │   │                          permanece intacto e continua em uso nas demais telas)
    │   ├── team/ support/ organizations/ referrals/
    │   │                      ← TeamManager; SupportPanel + support/* (+test); OrganizationsPanel,
    │   │                          MultiUnitDashboard (+test); OwnerReferralsPanel, ReferralTierBadge,
    │   │                          ShareReferralButton — barrels próprios (Etapa 6c)
    │   ├── posts/             ← PostsManager + PostEditor/EditorShell + design/ (Design v3),
    │   │                        MediaPickerOverlay, ObjectivePickerDialog, hooks de rascunho/mídia/design
    │   ├── showcase/          ← ShowcasePanel, ShowcasePublicPage, PublicLinkPanel (Etapa 6d)
    │   ├── traffic/           ← SalonTrafficSection ("Visitas ao seu salão", aba Link) + SalonVisitsCard (aba Hoje) (+test)
    │   ├── notifications/     ← OwnerNotificationsPanel, NotificationDeliveriesPanel, NotificationHealthPanel (Etapa 6d)
    │   ├── subscription/      ← OwnerSubscriptionPanel (cancel → ModalShell), TrialExpiredPaywallModal (Etapa 6d)
    │   ├── client-portal/     ← ClientPortalDashboard, ClientPortalLogin (Etapa 6d)
    │   ├── billing/           ← BillingTab (orquestrador) + 7 seções/badges extraídos de pages/ (Etapa 7)
    │   └── marketing/         ← PricingPersuasionCharts (preços unificados em src/marketing/planPrices.ts) (Etapa 6d)
    ├── components/
    │   ├── ui/               ← Field, SmartSelect, Toast, ConfirmDialog, …
    │   ├── patterns/         ← Card, Tabs, Tooltip, StatCard, ModalShell, states/, skeletons/
    │   ├── domain/           ← fluxos do painel (fila, clientes, produtos, …)
    │   ├── marketing/        ← nav/landing
    │   └── infra/            ← ErrorBoundary, listeners, ThemeToggle, PWA
    ├── contexts/             ← Auth, Subscription, Barbershop, Scheduling, Theme, …
    ├── hooks/                ← usePermissions, useSalonTrafficTabBeacon
    ├── infra/                ← apiClient + *Api.ts (única camada HTTP)
    ├── pages/                ← rotas (StaffDashboard, Login, PublicHome, master-admin, marketing)
    ├── services/             ← geminiService (heurística local)
    ├── utils/ / lib/ / config/
    ├── shared/segments/      ← config por segmento (espelho do backend) + paridade
    └── tests/                ← setup Vitest
```

## Fora do escopo deste frontend

- **`agendai-nextjs/`** (pasta irmã no workspace): projeto separado. Não misturar arquivos/imports com este Vite app.
- Pasta externa do monorepo e `agendai-back-end/` não são necessárias para ler este `AGENTS.md`, mas a API consumida vive no backend.

## Componentes UI compartilhados (reusar antes de criar)

**`components/ui`:** `Avatar`, `chart`, `ConfirmDialog`, `ConsentCheckbox`, `DynamicIcon`, `EmptyState`, `Field`, `Loader`, `Logo`, `PaginationBar`, `PasswordInput`, `SmartSelect`, `StatusBadge`, `Switch`, `ThemedCalendar`, `Toast`.

**`components/patterns`:** `Card` (+Header/Title/Body), `ModalShell` (shell único dos modais; variants `dialog`/`sheet`/`fullscreen`), `Tabs`, `Tooltip`, `StatCard`, `DataTableState`/`SectionError` (trio estados), `skeletons/` (base + variantes + composições de domínio).

**`components/infra`:** `ThemeToggle`, `PwaInstallCard`, `PwaUpdatePrompt` além dos listeners/boundaries. **`layouts/app`:** `AppLayout`, `Header`, `StaffNavigation`. **`layouts/admin`:** `AdminLayout`. **`layouts/marketing`:** `MarketingLayout` (forwardRef; props `title/description/path/jsonLd`, `wrapperClassName`, slots `background`/`afterFooter`).

## Contexts

| Context | Responsabilidade |
|---|---|
| `AuthContext` | Sessão JWT, login/logout, perfil |
| `SubscriptionContext` | Assinatura/planos/bloqueio |
| `BarbershopContext` | Tenant, serviços, staff, settings |
| `SchedulingContext` | Fila/agenda + polling |
| `ThemeContext` | Claro/escuro |
| `BarbershopFiltersContext` | Filtros de listagem |
| `PwaInstallContext` | Instalação PWA |

## Wrappers HTTP (`src/infra/`)

`apiClient`, `authApi`, `authStorage`, `barbershopApi`, `postsApi`, `schedulingApi`, `clientsApi`, `crmApi`, `packagesApi`, `productsApi`, `financialApi`, `commissionsApi`, `paymentsApi`, `plansApi`, `subscriptionsApi`, `adminApi`, `adminTrafficApi`, `salonTrafficApi`, `trafficBeaconApi`, `usersApi`, `notificationsApi`, `referralsApi`, `contactApi`, `realtimeWs`, `clientPortalApi`, `catalogApi`, `publicProductsApi`, `dataImportApi`.

**Regra:** novas chamadas HTTP só via `*Api.ts` / `apiClient` — nunca `fetch` solto nas páginas.

## Editor de posts — Design v3

`src/features/posts/` não contém mais um editor legado nem fallback de motor:

- `PostEditor.tsx` coordena objetivo, catálogo, estilos, painéis, prévia e salvamento; `editor/EditorShell.tsx` contém o diálogo e o rodapé.
- `design/` contém o gerador Design v3 (`DesignEditor`, seletor de estilos, painéis e `useDesignPreview`), com estado em `designReducer.ts`.
- `useDesignCatalog.ts`, `usePostSave.ts`, `usePostDraft.ts`, `usePostFields.ts` e os hooks de mídia implementam, respectivamente, catálogo, persistência, rascunho local, campos vivos e biblioteca de fotos.
- `MediaPickerOverlay.tsx` e `ObjectivePickerDialog.tsx` são componentes vivos do fluxo atual; não há pasta `legacy/` no editor.
- `renderTextGlyphs.ts` é o espelho local do alfabeto do motor (avisos de glifo enquanto o dono digita); o contrato compartilhado com o backend é `backend/src/modules/posts/templates/_engine/glyphFixtures.json`, testado dos dois lados.
- `src/features/shop/publicPostText.ts` replica o fallback público de `title`/`ctaText` ← `designContent.headline`/`designContent.cta` (somente leitura), usado na grade do perfil, no detalhe do post e nos stories.
- `postsApi.ts` é o contrato HTTP exclusivo do editor. O inventário da remoção e das rotas preservadas está em [../../.opencode/snapshots/legacy-removal-map.md](../../.opencode/snapshots/legacy-removal-map.md).
