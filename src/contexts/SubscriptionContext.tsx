import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
  ReactNode,
} from 'react';
import { subscriptionsApi, MySubscription } from '../infra/subscriptionsApi';
import { ApiError } from '../infra/apiClient';
import { useAuth } from './AuthContext';

export type AccessState = 'unknown' | 'active' | 'trial' | 'blocked' | 'needs_card';

interface SubscriptionContextValue {
  /** Dados de GET /subscriptions/me (null enquanto não carregado ou usuário sem barbearia). */
  data: MySubscription | null;
  accessState: AccessState;
  loading: boolean;
  /**
   * Relatórios/financeiro liberados.
   * Trial = full access; após trial segue o flag do plano (Essencial = false).
   */
  hasDashboard: boolean;
  /** Detalhes do bloqueio quando accessState === 'blocked' (code, plans, reason...). */
  blockInfo: Record<string, unknown> | null;
  refresh: () => Promise<void>;
}

function deriveHasDashboard(data: MySubscription | null): boolean {
  if (!data) return true;
  if (data.adminPlanGrant) return data.adminPlanGrant.planHasDashboard;
  if (data.trial && !data.trial.isExpired) return true;
  if (data.subscription?.status === 'ACTIVE') {
    return data.subscription.planHasDashboard !== false;
  }
  return true;
}

const SubscriptionContext = createContext<SubscriptionContextValue | undefined>(undefined);

const deriveAccessState = (data: MySubscription | null): AccessState => {
  if (!data) return 'unknown';
  if (data.adminPlanGrant) return 'active';
  const sub = data.subscription;
  if (sub?.status === 'ACTIVE') return 'active';
  if (sub?.status === 'TRIALING') return 'trial';
  if (data.trial && !data.trial.isExpired) return 'trial';
  if (sub && ['PAST_DUE', 'CANCELED', 'UNPAID'].includes(sub.status)) return 'blocked';
  if (data.trial?.isExpired) return 'blocked';
  return 'unknown';
};

export const SubscriptionProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, loading: restoringSession } = useAuth();
  const [data, setData] = useState<MySubscription | null>(null);
  const [blockInfo, setBlockInfo] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const lastFocusRefreshAt = useRef(0);

  // Semear no mount: sem isto, o primeiro `focus` (comum logo após o boot)
  // dispara um refresh redundante que pisca o loading no meio da interação.
  useEffect(() => {
    lastFocusRefreshAt.current = Date.now();
  }, []);

  // Chaves primitivas: `normalizeUser` do boot do AuthProvider gera um objeto
  // novo com os mesmos dados — sem isto, `refresh` reexecuta a cada boot e o
  // painel pisca em spinner (loading=true) no meio da UI.
  const userId = user?.id;
  const shopId = user?.barbershopId;

  const refresh = useCallback(async () => {
    // O usuário em cache pode chegar antes do token de acesso.
    if (restoringSession) return;
    // MASTER_ADMIN não tem barbearia — isento de assinatura
    if (!userId || !shopId) {
      setData(null);
      setBlockInfo(null);
      return;
    }
    setLoading(true);
    try {
      const result = await subscriptionsApi.me({ sharePending: true });
      setData(result);
      setBlockInfo(null);
    } catch (err) {
      if (err instanceof ApiError && err.isAccessBlocked) {
        setBlockInfo({ code: err.code, ...(err.data as Record<string, unknown>) });
      }
      // Outros erros (rede etc.): mantém estado anterior — o backend continua
      // sendo a fonte de verdade a cada request via ApiError/evento global.
    } finally {
      setLoading(false);
    }
  }, [restoringSession, userId, shopId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh]);

  useEffect(() => {
    const onFocus = () => {
      const now = Date.now();
      if (now - lastFocusRefreshAt.current < 60_000) return;
      lastFocusRefreshAt.current = now;
      void refresh();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  const value = useMemo(
    () => ({
      data,
      accessState: blockInfo
        ? blockInfo.reason === 'CARD_REQUIRED'
          ? ('needs_card' as const)
          : ('blocked' as const)
        : deriveAccessState(data),
      loading,
      hasDashboard: deriveHasDashboard(data),
      blockInfo,
      refresh,
    }),
    [data, blockInfo, loading, refresh]
  );

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
};

export const useSubscription = () => {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error('useSubscription must be used within SubscriptionProvider');
  return ctx;
};
