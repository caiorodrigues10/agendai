import React from 'react';
import { AnimatePresence } from 'framer-motion';
import type { OperationMode, StaffMember } from '../../types';
import type { BusinessSegment } from '../../shared/segments';
import { useFeminineTheme } from '../../features/appearance/feminine';
import { Header } from './Header';
import { StaffNavigation } from './StaffNavigation';

export interface AppLayoutProps {
  user: StaffMember | null;
  logoUrl?: string;
  onLogin: () => void;
  onLogout: () => void;
  toast?: React.ReactNode;
  activeTab: string;
  userRole?: string;
  hasDashboard?: boolean;
  permissions?: string[];
  operationMode?: OperationMode;
  onboardingCompleted?: boolean;
  /** Segmento do estabelecimento — usado pelo gate genérico de segmento. */
  businessSegment?: BusinessSegment | null;
  onNavigate: (tabId: string) => void;
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  user,
  logoUrl,
  onLogin,
  onLogout,
  toast,
  activeTab,
  userRole,
  hasDashboard,
  permissions,
  operationMode,
  onboardingCompleted,
  businessSegment,
  onNavigate,
  children,
}) => {
  useFeminineTheme(user?.barbershopId, businessSegment);
  return (
  <div className="min-h-dvh bg-bg pb-[calc(7rem+env(safe-area-inset-bottom))] text-text-primary lg:pb-0">
    <a
      href="#main-content"
      className="sr-only fixed left-4 top-4 z-[90] rounded-lg bg-accent px-4 py-2 text-sm font-bold text-accent-fg focus:not-sr-only"
    >
      Pular para o conteúdo
    </a>
    <Header currentUser={user} onOpenLogin={onLogin} onLogout={onLogout} logoUrl={logoUrl} />
    <AnimatePresence>{toast}</AnimatePresence>
    <div className="mx-auto flex w-full max-w-7xl gap-6 px-3 py-6 sm:px-6 lg:px-8">
      <StaffNavigation
        activeTab={activeTab}
        userRole={userRole}
        hasDashboard={hasDashboard}
        permissions={permissions}
        operationMode={operationMode}
        onboardingCompleted={onboardingCompleted}
        businessSegment={businessSegment}
        onNavigate={onNavigate}
      />
      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1">
        {/* `key` por aba: cada troca reexecuta a entrada (opacidade + 8px). Só CSS, sem
            JS: termina em `transform: none`, então nada `fixed` do conteúdo é afetado. */}
        <div key={activeTab} className="animate-page-in space-y-6">
          {children}
        </div>
      </main>
    </div>
  </div>
  );
};