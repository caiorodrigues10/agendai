import React from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { LuLoader } from 'react-icons/lu';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { useBarbershop } from '../../contexts/BarbershopContext';
import { canAccessTab, DASHBOARD_GATED_TAB_IDS, FEATURE_FLAG_GATED_TAB_IDS, getDefaultTab, isTabFeatureFlagEnabled } from '../../config/tabRegistry';
import { AccessDenied } from './AccessDenied';

/**
 * Guarda de rota por papel/permissão para as abas do painel.
 *
 * Antes desta guarda, abrir uma URL direta de uma aba proibida montava a
 * página e só depois um redirect in-page a escondia — com dados sensíveis
 * carregando em paralelo. Aqui o componente nem monta: quem não pode,
 * recebe AccessDenied. O backend continua sendo a autoridade
 * (requirePermission nas rotas); isto apenas impede vazamento visual.
 *
 * Decisões, nesta ordem:
 * 1. Assinatura ainda carregando → aguarda (não decide com `hasDashboard`
 *    incerto; se a assinatura falhar, `deriveHasDashboard(null)` deixa
 *    passar e o paywall real é o 403 da API).
 * 2. Feature flag (aba de módulo desligado, ex.: `posts` com
 *    `VITE_POSTS_ENABLED` desligado) → redireciona para a aba padrão.
 *    Não é "acesso negado": o módulo simplesmente não existe para este
 *    build, então o usuário é levado ao início (nada de tela de erro).
 * 3. Papel/permissão (`canAccessTab`) → AccessDenied.
 * 4. Paywall (aba de `DASHBOARD_GATED_TAB_IDS` sem plano Pro) → redireciona
 *    para o mesmo destino de upgrade do StaffDashboard, sem a mensagem de
 *    "fale com o dono do salão".
 *
 * O gate de segmento entra junto do papel/permissão: uma aba que não existe
 * para aquele tipo de negócio (config/segmentGate) também é negada aqui — a
 * API nega os endpoints dedicados correspondentes.
 */
export const TabGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  const { hasDashboard, data, loading: subscriptionLoading } = useSubscription();
  const { settings } = useBarbershop();
  const segment = settings?.businessSegment ?? null;
  const location = useLocation();
  const { tab } = useParams<{ tab: string }>();
  const routeTab = tab ?? location.pathname.split('/')[2];

  // PrivateRoute (ancora a rota /app/:tab) já trata loading e ausência de usuário.
  if (loading || !user) return <>{children}</>;

  if (subscriptionLoading && !data) {
    return (
      <div role="status" className="min-h-[60dvh] flex items-center justify-center text-accent">
        <LuLoader className="animate-spin" size={40} />
      </div>
    );
  }

  // Feature flag: a aba não existe neste build → vai para a aba padrão.
  // Verificado ANTES do papel/permissão para não cair em "Acesso denied".
  // O gate avalia SÓ a flag: com o módulo ligado, a negação por papel/permissão
  // continua mostrando "Acesso negado" como antes.
  if (tab && FEATURE_FLAG_GATED_TAB_IDS.includes(tab) && !isTabFeatureFlagEnabled(tab)) {
    const operationMode = settings?.operationMode ?? 'HYBRID';
    return <Navigate to={`/app/${getDefaultTab(user.role, operationMode, { segment })}`} replace />;
  }

  // Links antigos da aba Fila abrem a tela Hoje.
  if (routeTab === 'queue') return <Navigate to="/app/overview" replace />;

  const canAccess = canAccessTab(routeTab ?? 'overview', user.role, {
    hasDashboard: true,
    permissions: user.permissions,
  });
  if (!canAccess) return <AccessDenied attemptedTab={routeTab} />;
  if (routeTab && DASHBOARD_GATED_TAB_IDS.includes(routeTab) && !hasDashboard) {
    const operationMode = settings?.operationMode ?? 'HYBRID';
    return <Navigate to={`/app/${getDefaultTab(user.role, operationMode, { segment })}`} replace />;
  }

  return <>{children}</>;
};