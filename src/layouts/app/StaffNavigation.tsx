import { useEffect, useMemo, useState } from 'react';
import FocusLock from 'react-focus-lock';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { LuArrowUpRight, LuChevronDown, LuEllipsis, LuX } from 'react-icons/lu';
import {
  canAccessTab,
  canAccessTabByMode,
  MOBILE_PRIMARY_TAB_IDS,
  DASHBOARD_GATED_TAB_IDS,
  resolveTabLabel,
  TAB_GROUPS,
  type TabDef,
  type TabGroup,
} from '../../config/tabRegistry';
import { TAB_ICONS } from '../../config/tabIcons';
import type { OperationMode } from '../../types';
import type { BusinessSegment } from '../../shared/segments';
import { useSegmentLabels } from '../../hooks/useSegmentLabels';
import {
  backdropVariants,
  SPRING_SNAPPY,
  SPRING_TAP,
  TAP_SCALE,
  sheetDragProps,
  sheetItemVariants,
  sheetVariants,
  shouldDismissSheet,
} from '../../utils/motion';

/** Id compartilhado: a pílula de destaque "desliza" entre as abas da barra inferior. */
const ACTIVE_PILL_ID = 'staff-nav-active-pill';

interface StaffNavigationProps {
  activeTab: string;
  userRole?: string;
  hasDashboard?: boolean;
  permissions?: string[];
  operationMode?: OperationMode;
  onboardingCompleted?: boolean;
  /** Segmento do estabelecimento — usado pelo gate genérico de segmento. */
  businessSegment?: BusinessSegment | null;
  onNavigate: (tabId: string) => void;
}

const visibleTabs = (
  group: TabGroup,
  userRole?: string,
  operationMode?: OperationMode,
  extras?: { hasDashboard?: boolean; permissions?: string[]; segment?: BusinessSegment | null },
  onboardingCompleted?: boolean
) =>
  group.tabs.filter(tab => {
    if (tab.id === 'onboarding' && onboardingCompleted) return false;
    if (extras?.hasDashboard === false && DASHBOARD_GATED_TAB_IDS.includes(tab.id)) return false;
    return canAccessTab(tab.id, userRole, extras) && canAccessTabByMode(tab.id, operationMode);
  });

function useNavigationGroups({
  userRole,
  hasDashboard,
  permissions,
  operationMode,
  onboardingCompleted,
  businessSegment,
}: NavigationAccess) {
  const { labels } = useSegmentLabels(businessSegment ?? null);
  return useMemo(
    () => TAB_GROUPS.map(group => ({
      ...group,
      tabs: visibleTabs(
        group,
        userRole,
        operationMode,
        { hasDashboard, permissions, segment: businessSegment },
        onboardingCompleted,
      ).map(tab => ({ ...tab, label: resolveTabLabel(tab, labels) })),
    })).filter(group => group.tabs.length > 0),
    [userRole, hasDashboard, permissions, operationMode, onboardingCompleted, businessSegment, labels],
  );
}

type NavigationAccess = Omit<StaffNavigationProps, 'activeTab' | 'onNavigate'>;

export function StaffNavigation({
  activeTab,
  userRole,
  hasDashboard,
  permissions,
  operationMode,
  onboardingCompleted,
  businessSegment,
  onNavigate,
}: StaffNavigationProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const dragControls = useDragControls();
  const { labels } = useSegmentLabels(businessSegment ?? null);

  const groups = useMemo(
    () =>
      TAB_GROUPS.map(group => ({
        ...group,
        tabs: visibleTabs(
          group,
          userRole,
          operationMode,
          { hasDashboard, permissions, segment: businessSegment },
          onboardingCompleted
        ),
      })).filter(group => group.tabs.length > 0),
    [
      userRole,
      hasDashboard,
      permissions,
      operationMode,
      onboardingCompleted,
      businessSegment,
      labels,
    ]
  );

  // Menu lateral do computador: ferramentas de uso menos frequente ficam
  // recolhidas em "Mais ferramentas" (abre sozinha se a aba atual for uma delas).
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const mainGroups = useMemo(
    () =>
      groups
        .map(group => ({ ...group, tabs: group.tabs.filter(tab => !tab.advanced) }))
        .filter(group => group.tabs.length > 0),
    [groups]
  );
  const advancedTabs = useMemo(
    () => groups.flatMap(group => group.tabs.filter(tab => tab.advanced)),
    [groups]
  );
  const advancedVisible = advancedOpen || advancedTabs.some(tab => tab.id === activeTab);

  const primaryTabs = useMemo(() => {
    const tabsById = new Map(groups.flatMap(group => group.tabs).map(tab => [tab.id, tab]));
    return MOBILE_PRIMARY_TAB_IDS.flatMap(id => {
      const tab = tabsById.get(id);
      return tab ? [tab] : [];
    });
  }, [groups]);

  const moreGroups = useMemo(
    () =>
      groups
        .map(group => ({
          ...group,
          tabs: group.tabs.filter(tab => !MOBILE_PRIMARY_TAB_IDS.includes(tab.id as never)),
        }))
        .filter(group => group.tabs.length > 0),
    [groups]
  );

  // "Conta" (configurações, ajuda, plano, perfil) fica fixa no rodapé da folha,
  // sempre visível sem rolar; os demais grupos rolam normalmente.
  const accountTabs = useMemo(
    () => moreGroups.find(group => group.id === 'conta')?.tabs ?? [],
    [moreGroups]
  );
  const scrollGroups = useMemo(
    () => moreGroups.filter(group => group.id !== 'conta'),
    [moreGroups]
  );

  const moreIsActive = moreGroups.some(group => group.tabs.some(tab => tab.id === activeTab));
  // Só uma aba carrega a pílula: "Mais" enquanto a folha está aberta (ou quando
  // a aba ativa mora nela); do contrário, a aba ativa da barra.
  const pillOwner = moreOpen || moreIsActive ? 'more' : activeTab;

  useEffect(() => {
    if (!moreOpen) return;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreOpen]);

  // Fecha a folha "Mais opções" quando a aba muda por uma navegação externa ao
  // menu (ex.: botão voltar do navegador) — cliques no menu já fecham em
  // navigateTo. Substitui a antiga `key={activeTab}` em <StaffNavigation>, que
  // remontava o componente a cada navegação e resetava o scroll do menu lateral.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset pontual de estado ao trocar de aba; sem remount (key removida)
  useEffect(() => setMoreOpen(false), [activeTab]);

  const navigateTo = (tabId: string) => {
    setMoreOpen(false);
    onNavigate(tabId);
  };

  return (
    <>
      <aside className="hidden w-60 shrink-0 lg:block">
        <nav
          aria-label="Navegação do painel"
          className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl border border-border bg-surface p-3 shadow-card"
        >
          <p className="mb-4 px-2 font-display text-sm font-bold text-text-primary">
            Áreas do salão
          </p>
          <div className="space-y-4">
            {mainGroups.map(group => (
              <section key={group.id} aria-labelledby={`desktop-nav-${group.id}`}>
                <p
                  id={`desktop-nav-${group.id}`}
                  className="mb-1.5 px-2 font-display text-2xs font-bold uppercase tracking-[0.14em] text-text-muted"
                >
                  {group.label}
                </p>
                <div className="space-y-1">
                  {group.tabs.map(tab => (
                    <DesktopNavigationItem
                      key={tab.id}
                      tab={tab}
                      active={activeTab === tab.id}
                      onNavigate={navigateTo}
                    />
                  ))}
                </div>
              </section>
            ))}
            {advancedTabs.length > 0 && (
              <section aria-label="Mais ferramentas">
                <button
                  type="button"
                  aria-expanded={advancedVisible}
                  aria-controls="desktop-nav-advanced"
                  onClick={() => setAdvancedOpen(open => !open)}
                  className="flex min-h-11 w-full items-center justify-between rounded-xl px-2.5 text-left font-display text-sm font-semibold text-text-secondary transition-colors hover:bg-bg hover:text-text-primary"
                >
                  Mais ferramentas
                  <LuChevronDown
                    size={16}
                    aria-hidden="true"
                    className={`transition-transform ${advancedVisible ? 'rotate-180' : ''}`}
                  />
                </button>
                {advancedVisible && (
                  <div id="desktop-nav-advanced" className="mt-1 space-y-1">
                    {advancedTabs.map(tab => (
                      <DesktopNavigationItem
                        key={tab.id}
                        tab={tab}
                        active={activeTab === tab.id}
                        onNavigate={navigateTo}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </nav>
      </aside>

      <nav
        aria-label="Navegação compacta do painel"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] lg:hidden"
      >
        {/* Barra flutuante só de ícones: o nome de cada destino vai em aria-label/title. */}
        <div className="pointer-events-auto mx-auto flex max-w-md items-center gap-1 rounded-[1.75rem] border border-border bg-surface/80 p-1.5 shadow-[0_14px_36px_-10px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
          {primaryTabs.map(tab => (
            <MobileNavigationItem
              key={tab.id}
              tab={tab}
              active={activeTab === tab.id}
              highlighted={pillOwner === tab.id}
              onNavigate={navigateTo}
            />
          ))}
          <motion.button
            type="button"
            aria-label="Mais"
            title="Mais"
            aria-expanded={moreOpen}
            aria-controls="staff-navigation-more"
            aria-current={moreIsActive ? 'page' : undefined}
            onClick={() => setMoreOpen(open => !open)}
            whileTap={{ scale: TAP_SCALE }}
            transition={SPRING_TAP}
            className={`relative flex h-12 min-w-0 flex-1 items-center justify-center rounded-2xl transition-colors duration-200 ${pillOwner === 'more'
              ? 'text-accent'
              : 'text-text-muted hover:text-text-primary'
              }`}
          >
            {pillOwner === 'more' && <ActivePill />}
            <motion.span
              aria-hidden="true"
              className="relative flex h-6 w-6 items-center justify-center"
              animate={{ rotate: moreOpen ? 90 : 0 }}
              transition={SPRING_SNAPPY}
            >
              <LuEllipsis size={22} />
            </motion.span>
          </motion.button>
        </div>
      </nav>

      <AnimatePresence>
        {moreOpen && (
          <div key="staff-navigation-more-layer" className="fixed inset-0 z-[60] lg:hidden">
            <motion.button
              type="button"
              aria-label="Fechar menu de mais opções"
              tabIndex={-1}
              className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
              variants={backdropVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={() => setMoreOpen(false)}
            />
            <FocusLock returnFocus>
              <motion.section
                id="staff-navigation-more"
                role="dialog"
                aria-modal="true"
                aria-labelledby="staff-navigation-more-title"
                className="absolute inset-x-0 bottom-0 flex max-h-[min(78dvh,42rem)] flex-col overflow-hidden rounded-t-3xl border-x border-t border-border bg-surface shadow-2xl will-change-transform"
                variants={sheetVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                {...sheetDragProps}
                dragControls={dragControls}
                onDragEnd={(_, info) => {
                  if (shouldDismissSheet(info)) setMoreOpen(false);
                }}
              >
                {/* Alça + título: área de arraste (o conteúdo abaixo rola normalmente). */}
                <div
                  className="shrink-0 cursor-grab touch-none px-4 pb-4 pt-3 active:cursor-grabbing"
                  onPointerDown={event => dragControls.start(event)}
                >
                  <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border-strong" />
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2
                        id="staff-navigation-more-title"
                        className="font-display text-lg font-bold tracking-wide text-text-primary"
                      >
                        Mais opções
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMoreOpen(false)}
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-border text-text-secondary transition-colors hover:bg-bg hover:text-text-primary active:scale-95"
                      aria-label="Fechar"
                    >
                      <LuX size={21} />
                    </button>
                  </div>
                </div>

                <div className="min-h-0 flex-1 space-y-5 no-scrollbar overflow-y-auto overscroll-contain px-4 pb-4">
                  {scrollGroups.map(group => (
                    <section key={group.id} aria-labelledby={`mobile-nav-${group.id}`}>
                      <motion.p
                        id={`mobile-nav-${group.id}`}
                        variants={sheetItemVariants}
                        className="mb-2 font-display text-2xs font-bold uppercase tracking-[0.14em] text-text-muted"
                      >
                        {group.label}
                      </motion.p>
                      <div className="grid grid-cols-2 gap-2">
                        {group.tabs.map(tab => (
                          <MoreNavigationItem
                            key={tab.id}
                            tab={tab}
                            active={activeTab === tab.id}
                            onNavigate={navigateTo}
                          />
                        ))}
                      </div>
                    </section>
                  ))}
                </div>

                {accountTabs.length > 0 && (
                  <div
                    role="group"
                    aria-label="Conta"
                    className="shrink-0 border-t border-border bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"
                  >
                    <div className="flex flex-wrap gap-2">
                      {accountTabs.map(tab => (
                        <AccountNavigationChip
                          key={tab.id}
                          tab={tab}
                          active={activeTab === tab.id}
                          onNavigate={navigateTo}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </motion.section>
            </FocusLock>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

function DesktopNavigationItem({
  tab,
  active,
  onNavigate,
}: {
  tab: TabDef;
  active: boolean;
  onNavigate: (tabId: string) => void;
}) {
  const TabIcon = TAB_ICONS[tab.icon];
  return (
    <button
      type="button"
      onClick={() => onNavigate(tab.id)}
      aria-current={active ? 'page' : undefined}
      className={`group relative flex min-h-11 w-full items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 text-left text-sm font-medium transition-colors ${active
        ? 'border-accent/30 bg-selection text-accent'
        : 'text-text-secondary hover:bg-bg hover:text-text-primary'
        }`}
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-accent"
        />
      )}
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${active ? 'text-accent' : 'text-text-muted group-hover:text-accent'
          }`}
      >
        <TabIcon size={19} aria-hidden="true" />
      </span>
      <span className="font-display text-sm font-semibold">{tab.label}</span>
    </button>
  );
}

/** Pílula de destaque compartilhada (layout animation entre as abas). */
function ActivePill() {
  return (
    <motion.span
      layoutId={ACTIVE_PILL_ID}
      aria-hidden="true"
      className="absolute inset-0 rounded-2xl border border-accent/30 bg-selection"
      transition={SPRING_SNAPPY}
    />
  );
}

function MobileNavigationItem({
  tab,
  active,
  highlighted,
  onNavigate,
}: {
  tab: TabDef;
  /** Aba atual (`aria-current`). */
  active: boolean;
  /** Dona da pílula de destaque (pode divergir de `active` com a folha "Mais" aberta). */
  highlighted: boolean;
  onNavigate: (tabId: string) => void;
}) {
  const TabIcon = TAB_ICONS[tab.icon];
  return (
    <motion.button
      type="button"
      aria-label={tab.label}
      title={tab.label}
      onClick={() => onNavigate(tab.id)}
      aria-current={active ? 'page' : undefined}
      whileTap={{ scale: TAP_SCALE }}
      transition={SPRING_TAP}
      className={`group relative flex h-12 min-w-0 flex-1 items-center justify-center rounded-2xl transition-colors duration-200 ${highlighted ? 'text-accent' : 'text-text-muted hover:text-text-primary'
        }`}
    >
      {highlighted && <ActivePill />}
      <motion.span
        className="relative flex h-6 w-6 items-center justify-center"
        animate={{ scale: highlighted ? 1.12 : 1 }}
        transition={SPRING_SNAPPY}
      >
        <TabIcon size={22} aria-hidden="true" />
      </motion.span>
    </motion.button>
  );
}

const descriptions: Record<string, string> = {
  onboarding: 'Conclua os primeiros passos',
  queue: 'Veja quem está esperando',
  appointments: 'Consulte e organize os horários',
  clients: 'Consulte cadastros e histórico',
  cases: 'Acompanhe os processos',
  products: 'Gerencie o catálogo e as vendas',
  services: 'Ajuste preços e duração',
  team: 'Gerencie profissionais e acessos',
  reports: 'Confira o desempenho do negócio',
  finance: 'Acompanhe o caixa e as despesas',
  profit: 'Entenda custos e margens',
  equipment: 'Acompanhe equipamentos e movimentações',
  posts: 'Crie e publique conteúdo',
  link: 'Configure e divulgue sua página',
  referrals: 'Acompanhe suas indicações',
  organizations: 'Gerencie suas unidades',
  settings: 'Ajuste conta e estabelecimento',
  support: 'Abra e acompanhe chamados',
  subscription: 'Consulte sua assinatura',
  profile: 'Veja o perfil do estabelecimento',
};

export function StaffResourceDirectory({ onNavigate, ...access }: NavigationAccess & Pick<StaffNavigationProps, 'onNavigate'>) {
  const groups = useNavigationGroups(access).map(group => ({
    ...group, tabs: group.tabs.filter(tab => tab.id !== 'overview'),
  }));

  return (
    <section id="recursos-do-painel" aria-labelledby="staff-resources-title" className="scroll-mt-24 space-y-5">
      <h2 id="staff-resources-title" className="font-display text-xl font-bold">Recursos do painel</h2>
      {groups.filter(group => group.tabs.length > 0).map(group => (
        <section key={group.id} aria-labelledby={`staff-resources-${group.id}`}>
          <h3 id={`staff-resources-${group.id}`} className="mb-2 text-sm font-semibold text-text-secondary">{group.label}</h3>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {group.tabs.map(tab => {
              const TabIcon = TAB_ICONS[tab.icon];
              return (
                <button
                  type="button"
                  key={tab.id}
                  onClick={() => onNavigate(tab.id)}
                  className="flex min-h-16 min-w-0 items-center gap-3 rounded-xl border border-border bg-surface p-3 text-left transition-colors hover:border-accent/50 hover:bg-selection focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <TabIcon size={20} aria-hidden="true" className="shrink-0 text-accent" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-text-primary">{tab.label}</span>
                    <span className="block text-sm text-text-secondary">{descriptions[tab.id]}</span>
                  </span>
                  <LuArrowUpRight size={16} aria-hidden="true" className="shrink-0 text-text-muted" />
                </button>
              );
            })}
          </div>
        </section>
      ))}
      {access.hasDashboard === false &&
        (access.userRole === 'OWNER' || access.userRole === 'MASTER_ADMIN') && (
          <div className="rounded-2xl border border-accent/25 bg-accent/5 p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-accent">Plano Pro</p>
            <h3 className="mt-2 font-display text-lg font-bold text-text-primary">Mais recursos para crescer</h3>
            <p className="mt-1 text-sm text-text-secondary">
              Relatórios, financeiro e outras ferramentas avançadas ficam disponíveis no Pro.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('subscription')}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Conhecer o Pro
            </button>
          </div>
        )}
    </section>
  );
}

function MoreNavigationItem({
  tab,
  active,
  onNavigate,
}: {
  tab: TabDef;
  active: boolean;
  onNavigate: (tabId: string) => void;
}) {
  const TabIcon = TAB_ICONS[tab.icon];
  return (
    <motion.button
      type="button"
      variants={sheetItemVariants}
      whileTap={{ scale: 0.96 }}
      onClick={() => onNavigate(tab.id)}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-16 items-center gap-2.5 rounded-2xl border px-2.5 text-left transition-colors ${active
        ? 'border-accent/30 bg-accent/12 text-text-primary'
        : 'border-border bg-bg text-text-secondary hover:border-accent/30 hover:text-text-primary'
        }`}
    >
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${active ? 'text-accent' : 'text-text-muted'
          }`}
      >
        <TabIcon size={20} aria-hidden="true" />
      </span>
      <span className="min-w-0 font-display text-sm font-semibold leading-tight break-words">
        {tab.label}
      </span>
    </motion.button>
  );
}
/** Atalho compacto da conta, fixo no rodapé da folha "Mais". */
function AccountNavigationChip({
  tab,
  active,
  onNavigate,
}: {
  tab: TabDef;
  active: boolean;
  onNavigate: (tabId: string) => void;
}) {
  const TabIcon = TAB_ICONS[tab.icon];
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      onClick={() => onNavigate(tab.id)}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-10 items-center gap-2 rounded-full border px-3.5 font-display text-sm font-semibold transition-colors ${active
        ? 'border-accent/30 bg-accent/12 text-accent'
        : 'border-border bg-bg text-text-secondary hover:border-accent/30 hover:text-text-primary'
        }`}
    >
      <TabIcon size={16} aria-hidden="true" />
      {tab.label}
    </motion.button>
  );
}
