import type { OperationMode } from '../types';
import type { BusinessSegment, SegmentFeature, SegmentLabelKey } from '../shared/segments/types';
import { isTabEnabled } from './segmentGate';
import { hasSegmentFeature } from '../shared/segments/segmentFeatures';
import { isPostsEnabled } from './features';

export type TabRole = 'OWNER' | 'EMPLOYEE' | 'MASTER_ADMIN';

/**
 * Chave do ícone da aba. O componente fica em `config/tabIcons.ts` para não
 * puxar os 21 ícones de `react-icons/lu` para o chunk principal (gate R7).
 */
export type TabIconKey =
  | 'LuBadgePercent'
  | 'LuBuilding2'
  | 'LuCalendarClock'
  | 'LuCalendarDays'
  | 'LuChartColumn'
  | 'LuCircleHelp'
  | 'LuContact'
  | 'LuCreditCard'
  | 'LuGift'
  | 'LuFolderOpen'
  | 'LuImage'
  | 'LuLayoutDashboard'
  | 'LuLink'
  | 'LuListChecks'
  | 'LuMegaphone'
  | 'LuReceipt'
  | 'LuRocket'
  | 'LuScissors'
  | 'LuClipboardList'
  | 'LuSettings'
  | 'LuShoppingBag'
  | 'LuStore'
  | 'LuTrendingUp'
  | 'LuUsers'
  | 'LuWallet'
  | 'LuWrench';

export interface TabDef {
  id: string;
  label: string;
  icon: TabIconKey;
  /** If empty → visible to all authenticated users */
  roles?: TabRole[];
  /** If empty → visible in all operation modes */
  modes?: OperationMode[];
  /**
   * Chave de vocabulário do segmento para o rótulo da aba (ex.: 'servicePlural'
   * → "Atendimentos" no segmento LAW_FIRM). Sem esta chave, usa `label`.
   */
  labelKey?: SegmentLabelKey;
  /**
   * Feature de segmento exigida para a aba existir (ex.: `caseManagement` —
   * gestão de processos do escritório). Segmento sem a feature esconde a aba.
   */
  segmentFeature?: SegmentFeature;
  /**
   * Permissões que habilitam a tab para EMPLOYEE (OWNER/MASTER_ADMIN passam
   * pelo papel, como sempre). Deve espelhar a permissão exigida pela rota do
   * backend — a autoridade é sempre a API (requirePermission).
   */
  permissions?: string[];
  /**
   * Ferramenta de uso menos frequente. No menu lateral do computador fica
   * recolhida em "Mais ferramentas" (abre sozinha se for a aba atual) para o
   * menu não assustar quem está começando. Continua listada em "Recursos do
   * painel" e na folha "Mais" do celular.
   */
  advanced?: boolean;
  /** Fora dos menus; a rota continua acessível por botões e notificações. */
  hidden?: boolean;
}

export interface TabAccessExtras {
  /**
   * Ignorado por `canAccessTab`/`getDefaultTab` — eles decidem apenas
   * papel/permissão. O paywall de plano sem dashboard é tratado à parte pelo
   * `TabGuard`, que redireciona as abas de `DASHBOARD_GATED_TAB_IDS` para o
   * mesmo destino de upgrade do `StaffDashboard`.
   */
  hasDashboard?: boolean;
  permissions?: string[];
  /**
   * Segmento do estabelecimento: usado pelo gate genérico de segmento
   * (`config/segmentGate`) para esconder abas que não existem naquele tipo de
   * negócio. A API nega os endpoints dedicados correspondentes.
   */
  segment?: BusinessSegment | null;
}

export interface TabGroup {
  id: string;
  label: string;
  tabs: TabDef[];
}

export const TAB_GROUPS: TabGroup[] = [
  {
    id: 'operacao',
    label: 'Atendimento',
    tabs: [
      { id: 'overview', label: 'Atendimentos', icon: 'LuCalendarDays' },
      {
        id: 'onboarding',
        label: 'Configuração inicial',
        icon: 'LuRocket',
        roles: ['OWNER', 'MASTER_ADMIN'],
      },
      {
        id: 'appointments',
        label: 'Agenda',
        icon: 'LuCalendarClock',
        modes: ['HYBRID', 'APPOINTMENTS_ONLY'],
      },
      { id: 'clients', label: 'Clientes', icon: 'LuContact' },
      {
        id: 'cases',
        label: 'Processos',
        icon: 'LuFolderOpen',
        roles: ['OWNER', 'MASTER_ADMIN', 'EMPLOYEE'],
        segmentFeature: 'caseManagement',
      },
      { id: 'products', label: 'Produtos', icon: 'LuShoppingBag' },
      { id: 'services', label: 'Serviços', icon: 'LuClipboardList', roles: ['OWNER', 'MASTER_ADMIN'] },
    ],
  },
  {
    id: 'dinheiro',
    label: 'Dinheiro',
    tabs: [
      {
        id: 'finance',
        label: 'Financeiro',
        icon: 'LuCreditCard',
        roles: ['OWNER', 'MASTER_ADMIN', 'EMPLOYEE'],
        permissions: ['FINANCE_VIEW', 'FINANCE_MANAGE'],
      },
      {
        id: 'invoices',
        label: 'Notas fiscais',
        icon: 'LuReceipt',
        roles: ['OWNER', 'MASTER_ADMIN'],
      },
      {
        id: 'reports',
        label: 'Relatórios',
        icon: 'LuChartColumn',
        roles: ['OWNER', 'MASTER_ADMIN', 'EMPLOYEE'],
        permissions: ['REPORTS_VIEW'],
      },
      {
        id: 'profit',
        label: 'Lucro',
        icon: 'LuTrendingUp',
        roles: ['OWNER', 'MASTER_ADMIN', 'EMPLOYEE'],
        permissions: ['REPORTS_VIEW'],
        advanced: true,
      },
    ],
  },
  {
    id: 'gestao',
    label: 'Meu negócio',
    tabs: [
      { id: 'team', label: 'Equipe', icon: 'LuUsers', roles: ['OWNER', 'MASTER_ADMIN'] },
      {
        id: 'equipment',
        label: 'Equipamentos',
        icon: 'LuWrench',
        roles: ['OWNER', 'MASTER_ADMIN'],
        advanced: true,
      },
      {
        id: 'organizations',
        label: 'Minhas unidades',
        icon: 'LuBuilding2',
        roles: ['OWNER', 'MASTER_ADMIN'],
        advanced: true,
      },
    ],
  },
  {
    id: 'crescimento',
    label: 'Divulgação',
    tabs: [
      {
        id: 'offers',
        label: 'Promoções',
        icon: 'LuBadgePercent',
        roles: ['OWNER', 'MASTER_ADMIN'],
      },
      {
        id: 'posts',
        label: 'Posts',
        icon: 'LuMegaphone',
        roles: ['OWNER', 'MASTER_ADMIN', 'EMPLOYEE'],
        permissions: ['MARKETING_MANAGE'],
      },
      { id: 'link', label: 'Minha página', icon: 'LuLink', roles: ['OWNER', 'MASTER_ADMIN'] },
      {
        id: 'referrals',
        label: 'Indicações',
        icon: 'LuGift',
        roles: ['OWNER', 'MASTER_ADMIN'],
        advanced: true,
      },
    ],
  },
  {
    id: 'conta',
    label: 'Conta',
    tabs: [
      { id: 'settings', label: 'Configurações', icon: 'LuSettings' },
      { id: 'support', label: 'Ajuda', icon: 'LuCircleHelp' },
      { id: 'subscription', label: 'Plano', icon: 'LuWallet', roles: ['OWNER', 'MASTER_ADMIN'] },
      { id: 'profile', label: 'Perfil', icon: 'LuStore' },
    ],
  },
];

/**
 * Primary destinations kept visible in the compact bottom navigation, in
 * order: Hoje (overview), Agenda (appointments), Clientes (clients) and
 * Serviços (services) — plus the "Menu" button that opens the rest.
 */
export const MOBILE_PRIMARY_TAB_IDS = [
  'overview',
  'services',
  'link',
  'offers',
] as const;

/** Flat lookup of all tab IDs */
export const ALL_TAB_IDS = TAB_GROUPS.flatMap(g => g.tabs.map(t => t.id));

/**
 * Abas antigas → aba atual (link salvo/bookmark não quebra).
 * A galeria do perfil virou a sub-aba "Galeria do perfil" dentro de Posts.
 */
export const LEGACY_TAB_REDIRECTS: Record<string, string> = {
  gallery: 'posts',
  // A fila agora fica dentro de "Hoje".
  queue: 'overview',
};

/**
 * Abas que exigem plano com dashboard (paywall Pro). Quem não tem o plano não
 * recebe "Acesso negado": é redirecionado para o mesmo destino de upgrade —
 * tratado no `TabGuard` e reforçado no `StaffDashboard`.
 */
export const DASHBOARD_GATED_TAB_IDS: string[] = [
  'invoices',
  'products',
  'equipment',
  'organizations',
];

/** Permissões que habilitam a aba `products` para EMPLOYEE (espelham o backend). */
const PRODUCTS_TAB_PERMISSIONS = [
  'RETAIL_SELL',
  'PRODUCTS_VIEW',
  'PRODUCTS_MANAGE',
  'INVENTORY_MANAGE',
];

/**
 * Abas que dependem da feature flag do módulo de Posts.
 *
 * Com `VITE_POSTS_ENABLED` desligado (default), a aba `posts` não existe:
 * some do menu, `canAccessTab` nega e a rota `/app/posts` redireciona.
 * A fonte única da verdade da flag é `config/features.ts` — nada aqui lê a
 * env direto.
 */
const FEATURE_FLAG_HIDDEN_TABS: Record<string, () => boolean> = {
  posts: isPostsEnabled,
};

/**
 * Ids das abas sujeitas a feature flag (usados pelo `TabGuard` para
 * redirecionar em vez de mostrar "Acesso negado").
 */
export const FEATURE_FLAG_GATED_TAB_IDS: readonly string[] = Object.keys(FEATURE_FLAG_HIDDEN_TABS);

/**
 * A aba está disponível **pela feature flag**?
 *
 * Avalia SÓ o gate da flag (ignora papel, permissão e segmento): o
 * `TabGuard` usa isso para decidir entre "redirecionar" (módulo desligado) e
 * "acesso negado" (papel/permissão). Aba sem flag associated → sempre true.
 */
export function isTabFeatureFlagEnabled(tabId: string): boolean {
  const flagGate = FEATURE_FLAG_HIDDEN_TABS[tabId];
  return flagGate ? flagGate() : true;
}

/** Check if a tab is valid and accessible */
export function canAccessTab(tabId: string, userRole?: string, extras?: TabAccessExtras): boolean {
  const privileged = userRole === 'OWNER' || userRole === 'MASTER_ADMIN';
  for (const group of TAB_GROUPS) {
    const tab = group.tabs.find(t => t.id === tabId);
    if (!tab) continue;
    // Feature flag global: aba de módulo desligado não existe para ninguém.
    const flagGate = FEATURE_FLAG_HIDDEN_TABS[tabId];
    if (flagGate && !flagGate()) return false;
    // Gate de segmento: aba que não existe naquele tipo de negócio.
    if (!isTabEnabled(extras?.segment ?? null, tabId)) return false;
    // Feature de segmento: a aba só existe onde o segmento declara a feature.
    if (tab.segmentFeature && !hasSegmentFeature(extras?.segment ?? null, tab.segmentFeature)) {
      return false;
    }
    if (tabId === 'products') {
      const permitted = extras?.permissions?.some(perm => PRODUCTS_TAB_PERMISSIONS.includes(perm));
      return Boolean(privileged || permitted);
    }
    if (!tab.roles) return true;
    if (!tab.roles.includes(userRole as TabRole)) return false;
    // Tabs com `permissions` exigem a permissão para EMPLOYEE
    // (OWNER/MASTER_ADMIN passam pelo papel, como no backend).
    if (tab.permissions && !privileged) {
      return Boolean(extras?.permissions?.some(perm => tab.permissions!.includes(perm)));
    }
    return true;
  }
  return false;
}

/** Check if a tab is accessible for the given operation mode */
export function canAccessTabByMode(tabId: string, mode?: OperationMode): boolean {
  for (const group of TAB_GROUPS) {
    const tab = group.tabs.find(t => t.id === tabId);
    if (!tab) continue;
    if (!tab.modes) return true;
    return tab.modes.includes(mode ?? 'HYBRID');
  }
  return false;
}

/** Returns the first tab the user can access for the given mode */
export function getDefaultTab(
  userRole?: string,
  mode?: OperationMode,
  extras?: TabAccessExtras
): string {
  for (const group of TAB_GROUPS) {
    for (const tab of group.tabs) {
      if (!canAccessTab(tab.id, userRole, extras)) continue;
      if (tab.modes && !tab.modes.includes(mode ?? 'HYBRID')) continue;
      return tab.id;
    }
  }
  return 'overview';
}

/** Returns the primary tab for the given operation mode */
export function getPrimaryTabForMode(mode?: OperationMode): string {
  if (mode === 'APPOINTMENTS_ONLY') return 'appointments';
  return 'overview';
}

/**
 * Rótulo da aba resolvido pelo vocabulário do segmento.
 * Sem `labelKey`, usa o rótulo fixo do registry.
 */
export function resolveTabLabel(
  tab: TabDef,
  labels?: Partial<Record<SegmentLabelKey, string>>
): string {
  if (!tab.labelKey || !labels) return tab.label;
  return labels[tab.labelKey] ?? tab.label;
}