import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { useAuth } from '../contexts/AuthContext';
import type { useBarbershopFilters } from '../contexts/BarbershopFiltersContext';
import type { useOnboardingStatus } from '../hooks/useOnboardingStatus';
import type { useSubscription } from '../contexts/SubscriptionContext';
import {
  ALL_TAB_IDS,
  DASHBOARD_GATED_TAB_IDS,
  LEGACY_TAB_REDIRECTS,
  canAccessTab,
  canAccessTabByMode,
  getDefaultTab,
  getPrimaryTabForMode,
} from '../config/tabRegistry';
import { isPostsEnabled } from '../config/features';
import type { ShopSettings } from '../types';

type Onboarding = ReturnType<typeof useOnboardingStatus>;

export interface StaffDashboardRoutingInput {
  user: ReturnType<typeof useAuth>['user'];
  barbershopId: ReturnType<typeof useBarbershopFilters>['barbershopId'];
  isOnboardingRole: boolean;
  onboardingStatus: Onboarding['status'];
  onboardingLoaded: Onboarding['loaded'];
  refreshOnboarding: Onboarding['refresh'];
  hasDashboard: boolean;
  subscriptionLoading: boolean;
  accessState: ReturnType<typeof useSubscription>['accessState'];
  operationMode: ShopSettings['operationMode'];
  businessSegment: ShopSettings['businessSegment'] | null;
  isOwnerOrAdmin: boolean;
}

const FINANCE_VIEWS = ['summary', 'cash', 'goals'];

/**
 * Aba ativa + subvisões (financeiro/suporte) e todos os redirecionamentos de
 * guarda que antes viviam no corpo do `StaffDashboard`.
 */
export function useStaffDashboardRouting(input: StaffDashboardRoutingInput) {
  const {
    user,
    barbershopId,
    isOnboardingRole,
    onboardingStatus,
    onboardingLoaded,
    refreshOnboarding,
    hasDashboard,
    subscriptionLoading,
    accessState,
    operationMode,
    businessSegment,
    isOwnerOrAdmin,
  } = input;
  const navigate = useNavigate();
  const location = useLocation();

  const rawTab = location.pathname.split('/')[2] || 'overview';
  const supportView = rawTab === 'support' ? location.pathname.split('/')[3] : undefined;
  const requestedFinanceView = new URLSearchParams(location.search).get('view') ?? 'summary';
  // Abas do Financeiro: só Resumo, Caixa e Metas. Links antigos (sinal, lista de
  // espera, pacotes, fidelidade) caem em Resumo.
  const safeFinanceView = FINANCE_VIEWS.includes(requestedFinanceView)
    ? requestedFinanceView
    : 'summary';
  const financeView = !isOwnerOrAdmin && safeFinanceView !== 'summary' ? 'summary' : safeFinanceView;
  // Abas antigas (ex.: /app/gallery) caem na aba equivalente atual.
  const requestedTab = LEGACY_TAB_REDIRECTS[rawTab] ?? rawTab;
  // Feature flag do módulo de Posts: com o módulo desligado, a aba `posts`
  // não existe — a rota cai na aba padrão e o chunk do editor NUNCA é
  // montado (nem importado: o `lazy` só dispara ao renderizar).
  const postsEnabled = isPostsEnabled();
  const enabledTabIds = useMemo(
    () => (postsEnabled ? ALL_TAB_IDS : ALL_TAB_IDS.filter(id => id !== 'posts')),
    [postsEnabled]
  );
  const activeTab = enabledTabIds.includes(requestedTab)
    ? requestedTab
    : getDefaultTab(user?.role, operationMode);

  const prevRawTab = useRef(rawTab);
  useEffect(() => {
    if (prevRawTab.current === 'onboarding' && rawTab !== 'onboarding') {
      void refreshOnboarding();
    }
    prevRawTab.current = rawTab;
  }, [rawTab, refreshOnboarding]);

  const handleOnboardingCompleted = useCallback(() => {
    return refreshOnboarding();
  }, [refreshOnboarding]);

  // Guarda de primeira execução sem setState em effect: o ref só impede
  // reavaliar a mesma checagem dentro desta montagem.
  const onboardingChecked = useRef(false);
  useEffect(() => {
    if (
      !user ||
      !barbershopId ||
      !isOnboardingRole ||
      onboardingChecked.current ||
      !onboardingLoaded ||
      !onboardingStatus
    )
      return;
    onboardingChecked.current = true;
    if ((onboardingStatus.completed || onboardingStatus.dismissed) && rawTab === 'onboarding') {
      navigate('/app/overview', { replace: true });
      return;
    }
    if (
      !onboardingStatus.welcomeSeen &&
      !onboardingStatus.dismissed &&
      !onboardingStatus.completed &&
      rawTab !== 'onboarding'
    ) {
      navigate('/app/onboarding', { replace: true });
    }
  }, [
    user,
    barbershopId,
    isOnboardingRole,
    onboardingLoaded,
    onboardingStatus,
    rawTab,
    navigate,
  ]);

  // Redirect invalid tabs
  useEffect(() => {
    if (rawTab !== activeTab) {
      // A aba legada só redireciona se a aba de destino existir neste
      // build (ex.: `gallery` → `posts`; com o módulo desligado, cai na
      // aba padrão).
      const legacyTarget = LEGACY_TAB_REDIRECTS[rawTab];
      const target =
        legacyTarget && enabledTabIds.includes(legacyTarget)
          ? legacyTarget
          : getDefaultTab(user?.role, operationMode, { segment: businessSegment });
      navigate(`/app/${target}`, { replace: true });
    }
  }, [rawTab, activeTab, enabledTabIds, user?.role, operationMode, businessSegment, navigate]);

  // Redirect if tab not accessible by role
  useEffect(() => {
    if (!user) return;
    if (!canAccessTab(activeTab, user.role, { hasDashboard, permissions: user.permissions, segment: businessSegment })) {
      navigate(`/app/${getDefaultTab(user.role, operationMode, { segment: businessSegment })}`, { replace: true });
    }
  }, [activeTab, user, hasDashboard, operationMode, businessSegment, navigate]);

  // Redirect if tab not accessible by operation mode
  useEffect(() => {
    if (!canAccessTabByMode(activeTab, operationMode)) {
      const preferred = getPrimaryTabForMode(operationMode);
      const target = canAccessTab(preferred, user?.role, {
        hasDashboard,
        permissions: user?.permissions,
      })
        ? preferred
        : getDefaultTab(user?.role, operationMode);
      navigate(`/app/${target}`, { replace: true });
    }
  }, [activeTab, operationMode, user?.role, user?.permissions, hasDashboard, navigate]);

  // Re-check access including hasDashboard
  useEffect(() => {
    if (!user || subscriptionLoading) return;
    if (DASHBOARD_GATED_TAB_IDS.includes(activeTab) && !hasDashboard) {
      navigate(`/app/${getDefaultTab(user.role, operationMode)}`, { replace: true });
    }
  }, [activeTab, user, hasDashboard, operationMode, navigate, subscriptionLoading]);

  useEffect(() => {
    if (subscriptionLoading) return;
    if (accessState === 'blocked') {
      navigate('/bloqueado', { replace: true });
    }
  }, [accessState, subscriptionLoading, navigate]);

  return { supportView, financeView, activeTab, postsEnabled, handleOnboardingCompleted };
}
