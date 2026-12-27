import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LuBriefcase, LuTicket, LuListTodo, LuUsers, LuBuilding2, LuActivity,
  LuShield, LuCreditCard, LuGift, LuRefreshCcw, LuChevronLeft, LuMenu, LuLogOut,
  LuLayoutDashboard, LuTarget, LuUserCog, LuMessageCircle, LuLayers, LuChartNoAxesCombined
} from 'react-icons/lu';
import { useAuth } from '../../contexts/AuthContext';
import { ThemeToggle } from '../../components/infra/ThemeToggle';
import { AdminSelects } from './AdminSelects';
import { AdminTables } from './AdminTables';
import { AdminTabBar } from './AdminTabBar';
import './admin.css';
import './admin-ui.css';
import { INTERNAL_PERMISSIONS, hasInternalPermission, type InternalPermission } from '../../utils/internalPermissions';

const NAV_ITEMS: {
  to: string;
  icon: React.ComponentType<{ size?: number }>;
  label: string;
  permission: InternalPermission;
}[] = [
  { to: '/master/overview', icon: LuLayoutDashboard, label: 'Visão geral', permission: INTERNAL_PERMISSIONS.DASHBOARD_READ },
  { to: '/master/traffic', icon: LuChartNoAxesCombined, label: 'Tráfego', permission: INTERNAL_PERMISSIONS.TRAFFIC_READ },
  { to: '/master/work', icon: LuBriefcase, label: 'Meu trabalho', permission: INTERNAL_PERMISSIONS.DASHBOARD_READ },
  { to: '/master/tickets', icon: LuTicket, label: 'Atendimento', permission: INTERNAL_PERMISSIONS.SUPPORT_MANAGE },
  { to: '/master/tasks', icon: LuListTodo, label: 'Tarefas', permission: INTERNAL_PERMISSIONS.SUPPORT_MANAGE },
  { to: '/master/team', icon: LuUsers, label: 'Equipe', permission: INTERNAL_PERMISSIONS.TEAM_MANAGE },
  { to: '/master/users', icon: LuUserCog, label: 'Usuários', permission: INTERNAL_PERMISSIONS.USERS_MANAGE },
  { to: '/master/accounts', icon: LuBuilding2, label: 'Contas', permission: INTERNAL_PERMISSIONS.ACCOUNTS_MANAGE },
  { to: '/master/segments', icon: LuLayers, label: 'Segmentos', permission: INTERNAL_PERMISSIONS.DASHBOARD_READ },
  { to: '/master/operations', icon: LuActivity, label: 'Operação', permission: INTERNAL_PERMISSIONS.OPERATIONS_READ },
  { to: '/master/audit', icon: LuShield, label: 'Auditoria', permission: INTERNAL_PERMISSIONS.AUDIT_READ },
  { to: '/master/fiscal', icon: LuCreditCard, label: 'Saúde fiscal', permission: INTERNAL_PERMISSIONS.FINANCE_READ },
  { to: '/master/billing', icon: LuCreditCard, label: 'Faturamento', permission: INTERNAL_PERMISSIONS.FINANCE_READ },
  { to: '/master/referrals', icon: LuGift, label: 'Indicações', permission: INTERNAL_PERMISSIONS.REFERRALS_READ },
  { to: '/master/crm', icon: LuRefreshCcw, label: 'Manutenção do CRM', permission: INTERNAL_PERMISSIONS.DASHBOARD_READ },
  { to: '/master/engagement', icon: LuTarget, label: 'Engajamento', permission: INTERNAL_PERMISSIONS.DASHBOARD_READ },
  { to: '/master/whatsapp', icon: LuMessageCircle, label: 'WhatsApp', permission: INTERNAL_PERMISSIONS.WHATSAPP_READ },
];

export const AdminLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const [sidebarPath, setSidebarPath] = useState<string | null>(null);
  const location = useLocation();
  const sidebarOpen = sidebarPath === location.pathname;
  const setSidebarOpen = (open: boolean) => setSidebarPath(open ? location.pathname : null);
  const navItems = NAV_ITEMS.filter((item) =>
    hasInternalPermission(user?.internalPermissions, item.permission),
  );

  const current = NAV_ITEMS.find((item) => location.pathname.startsWith(item.to));
  const section = location.pathname.split('/')[2] ?? '';

  // No celular o menu sobe de baixo: arrastar o topo para baixo fecha.
  const swipeY = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { swipeY.current = e.touches[0].clientY; };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (swipeY.current !== null && e.changedTouches[0].clientY - swipeY.current > 60) setSidebarOpen(false);
    swipeY.current = null;
  };

  // Menu lateral aberto também fecha pelo teclado (Escape), já que o fundo
  // clicável sozinho não alcança quem navega sem mouse.
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSidebarPath(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  return (
    <div className="admin-shell flex h-dvh bg-bg text-text-primary overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm motion-safe:animate-[admin-fade_0.2s_ease-out] md:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed z-50 left-0 flex flex-col bg-surface border-border max-md:bottom-0 max-md:w-full max-md:max-h-[88dvh] max-md:rounded-t-3xl max-md:border-t md:top-0 md:h-dvh md:w-60 md:border-r
          transform transition-[transform,visibility] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] md:visible
          md:relative md:translate-x-0
          ${sidebarOpen ? 'admin-drawer-open max-md:shadow-2xl' : 'invisible max-md:translate-y-full md:-translate-x-full'}
        `}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Brand */}
          <div aria-hidden="true" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="flex h-5 shrink-0 touch-none items-center justify-center md:hidden">
            <span className="h-1 w-10 rounded-full bg-border-strong" />
          </div>
          <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="flex shrink-0 items-center justify-between h-14 px-4 border-b border-border max-md:touch-none">
            <NavLink to="/master/work" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center text-accent-fg font-bold text-sm">
                A
              </div>
              <span className="font-display font-bold text-sm">Agenda Já</span>
            </NavLink>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Fechar menu"
              className="md:hidden flex size-11 items-center justify-center rounded-lg hover:bg-surface-2"
            >
              <LuChevronLeft size={18} className="max-md:-rotate-90" />
            </button>
          </div>

          {/* Nav */}
          <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 max-md:grid max-md:grid-cols-3 max-md:content-start max-md:gap-2 md:space-y-0.5">
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center transition-colors max-md:min-h-20 max-md:flex-col max-md:justify-center max-md:gap-2 max-md:rounded-2xl max-md:border max-md:border-border max-md:px-1 max-md:text-center max-md:text-xs md:gap-3 md:rounded-lg md:px-3 md:py-2 md:text-sm ${
                    isActive
                      ? 'bg-accent/10 text-accent font-medium'
                      : 'text-text-secondary hover:bg-surface-2 hover:text-text-primary'
                  }`
                }
              >
                <Icon size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          {/* User footer */}
          <div className="shrink-0 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center text-accent font-bold text-xs">
                {user?.name?.charAt(0)?.toUpperCase() ?? 'A'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">{user?.name}</p>
                <p className="text-2xs text-text-muted truncate">{user?.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <button
                onClick={logout}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs text-text-secondary hover:bg-surface-2 hover:text-danger transition-colors"
              >
                <LuLogOut size={14} />
                Sair
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center h-12 px-4 border-b border-border bg-surface/50 backdrop-blur-sm shrink-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menu"
            className="md:hidden -ml-2 mr-2 flex size-11 items-center justify-center rounded-lg hover:bg-surface-2"
          >
            <LuMenu size={18} />
          </button>
          {/* Rótulo fixo do layout: o h1 de cada tela fica no conteúdo (Outlet). */}
          <p className="min-w-0 truncate text-sm font-medium text-text-secondary">
            Painel Interno
            {current && <span className="text-text-primary md:hidden"> · {current.label}</span>}
          </p>
        </header>

        {/* Content */}
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div key={section} className="admin-page p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:p-6 md:pb-[calc(1.5rem+env(safe-area-inset-bottom))] max-w-7xl mx-auto">
            <React.Suspense fallback={<div role="status" className="min-h-48 animate-pulse rounded-xl bg-surface p-6 text-text-muted">Carregando conteúdo…</div>}>
              <Outlet />
            </React.Suspense>
          </div>
        </main>
        <AdminTabBar items={navItems} menuOpen={sidebarOpen} onMenu={() => setSidebarOpen(true)} />
      </div>
      <AdminSelects />
      <AdminTables />
    </div>
  );
};

export default AdminLayout;
