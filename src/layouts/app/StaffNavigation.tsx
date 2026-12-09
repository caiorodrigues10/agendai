import { useEffect, useState } from 'react';
import FocusLock from 'react-focus-lock';
import { LuArrowUpRight, LuEllipsis, LuX } from 'react-icons/lu';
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
    return canAccessTab(tab.id, userRole, extras) && canAccessTabByMode(tab.id, operationMode);
  });

type NavigationAccess = Omit<StaffNavigationProps, 'activeTab' | 'onNavigate'>;

function useNavigationGroups({
  userRole, hasDashboard, permissions, operationMode, onboardingCompleted, businessSegment,
}: NavigationAccess) {
  const { labels } = useSegmentLabels(businessSegment ?? null);
  return TAB_GROUPS.map(group => ({
    ...group,
    tabs: visibleTabs(
      group, userRole, operationMode, { hasDashboard, permissions, segment: businessSegment },
      onboardingCompleted,
    ).map(tab => ({ ...tab, label: resolveTabLabel(tab, labels) })),
  })).filter(group => group.tabs.length > 0);
}

export function StaffNavigation({ activeTab, onNavigate, ...access }: StaffNavigationProps) {
  const groups = useNavigationGroups(access);
  const [moreOpen, setMoreOpen] = useState(false);
  const tabsById = new Map(groups.flatMap(group => group.tabs).map(tab => [tab.id, tab]));
  const primaryTabs = MOBILE_PRIMARY_TAB_IDS.flatMap(id => {
    const tab = tabsById.get(id);
    return tab ? [tab] : [];
  });
  const moreGroups = groups
    .map(group => ({
      ...group,
      tabs: group.tabs.filter(tab => !MOBILE_PRIMARY_TAB_IDS.includes(tab.id as never)),
    }))
    .filter(group => group.tabs.length > 0);
  const moreIsActive = moreGroups.some(group => group.tabs.some(tab => tab.id === activeTab));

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

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fecha o menu após navegação externa sem remontar a navegação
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
          <div className="mb-3 border-b border-border px-2 pb-3">
            <p className="text-2xs font-bold uppercase tracking-[0.24em] text-text-muted">
              Navegação
            </p>
            <p className="mt-1 font-display text-sm font-bold tracking-wide text-text-primary">Áreas do salão</p>
          </div>

          <div className="space-y-4">
            {groups.map(group => (
              <section key={group.id} aria-labelledby={`desktop-nav-${group.id}`}>
                <p
                  id={`desktop-nav-${group.id}`}
                  className="mb-1.5 px-2 font-display text-2xs font-bold uppercase tracking-[0.14em] text-text-muted"
                >
                  {group.label}
                </p>
                <div className="space-y-1">
                  {group.tabs.map(tab => (
                    <DesktopNavigationItem key={tab.id} tab={tab} active={activeTab === tab.id} onNavigate={navigateTo} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </nav>
      </aside>
      <nav aria-label="Navegação compacta do painel" className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-surface/95 backdrop-blur-xl lg:hidden">
        <div
          className="mx-auto grid max-w-lg gap-1 px-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-2"
          style={{ gridTemplateColumns: `repeat(${primaryTabs.length + 1}, minmax(0, 1fr))` }}
        >
          {primaryTabs.map(tab => (
            <MobileNavigationItem key={tab.id} tab={tab} active={activeTab === tab.id} onNavigate={navigateTo} />
          ))}
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-controls="staff-navigation-more"
            aria-current={moreIsActive ? 'page' : undefined}
            onClick={() => setMoreOpen(open => !open)}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border border-transparent px-1 text-2xs font-semibold transition-colors ${
              moreIsActive || moreOpen
                ? 'border-accent/30 bg-selection text-accent'
                : 'text-text-muted hover:bg-bg hover:text-text-primary'
            }`}
          >
            <LuEllipsis size={20} aria-hidden="true" />
            <span className="font-display font-semibold">Mais</span>
          </button>
        </div>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label="Fechar menu de mais opções"
            tabIndex={-1}
            className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={() => setMoreOpen(false)}
          />
          <FocusLock returnFocus>
            <section
              id="staff-navigation-more"
              role="dialog"
              aria-modal="true"
              aria-labelledby="staff-navigation-more-title"
              className="absolute inset-x-0 bottom-0 max-h-[min(78dvh,42rem)] overflow-y-auto rounded-t-3xl border-x border-t border-border bg-surface px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl"
            >
              <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border-strong" />
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <p className="font-display text-2xs font-bold uppercase tracking-[0.14em] text-text-muted">
                    Navegação
                  </p>
                  <h2
                    id="staff-navigation-more-title"
                    className="mt-1 font-display text-lg font-bold tracking-wide text-text-primary"
                  >
                    Mais opções
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-border text-text-secondary transition-colors hover:bg-bg hover:text-text-primary"
                  aria-label="Fechar"
                >
                  <LuX size={21} />
                </button>
              </div>

              <div className="space-y-5">
                {moreGroups.map(group => (
                  <section key={group.id} aria-labelledby={`mobile-nav-${group.id}`}>
                    <p
                      id={`mobile-nav-${group.id}`}
                      className="mb-2 font-display text-2xs font-bold uppercase tracking-[0.14em] text-text-muted"
                    >
                      {group.label}
                    </p>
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
            </section>
          </FocusLock>
        </div>
      )}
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
      className={`group relative flex min-h-11 w-full items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 text-left text-sm font-medium transition-colors ${
        active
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
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
          active ? 'text-accent' : 'text-text-muted group-hover:text-accent'
        }`}
      >
        <TabIcon size={19} aria-hidden="true" />
      </span>
      <span className="font-display text-sm font-semibold">{tab.label}</span>
    </button>
  );
}

function MobileNavigationItem({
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
      className={`group flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border border-transparent px-1 text-2xs font-semibold transition-colors ${
        active
          ? 'border-accent/30 bg-selection text-accent'
          : 'text-text-muted hover:bg-bg hover:text-text-primary'
      }`}
    >
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
          active ? 'text-accent' : 'text-text-muted group-hover:text-accent'
        }`}
      >
        <TabIcon size={20} aria-hidden="true" />
      </span>
      <span className="max-w-full truncate leading-tight">{tab.label}</span>
    </button>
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
  equipment: 'Acompanhe materiais e estoque',
  posts: 'Crie e publique conteúdo',
  showcase: 'Mostre resultados do seu trabalho',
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
                    {access.hasDashboard === false && DASHBOARD_GATED_TAB_IDS.includes(tab.id) && (
                      <span className="block text-xs font-semibold text-text-secondary">Recurso do Pro</span>
                    )}
                  </span>
                  <LuArrowUpRight size={16} aria-hidden="true" className="shrink-0 text-text-muted" />
                </button>
              );
            })}
          </div>
        </section>
      ))}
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
    <button
      type="button"
      onClick={() => onNavigate(tab.id)}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-16 items-center gap-3 rounded-2xl border px-3 text-left transition-colors ${
        active
          ? 'border-accent/30 bg-accent/12 text-text-primary'
          : 'border-border bg-bg text-text-secondary hover:border-accent/30 hover:text-text-primary'
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          active ? 'text-accent' : 'text-text-muted'
        }`}
      >
        <TabIcon size={20} aria-hidden="true" />
      </span>
      <span className="min-w-0 font-display text-sm font-semibold [overflow-wrap:anywhere]">
        {tab.label}
      </span>
    </button>
  );
}
