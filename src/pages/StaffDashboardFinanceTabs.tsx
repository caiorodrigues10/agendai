import React, { lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppointmentReportPanel } from '../features/finance/components/AppointmentReportPanel';
import { canAccessTab } from '../config/tabRegistry';
import { ErrorBoundary } from '../components/infra/ErrorBoundary';
import type { StaffDashboardTabGroupProps } from './StaffDashboardTabProps';

const CashPanel = lazy(() =>
  import('../features/finance/components/CashPanel').then(m => ({ default: m.CashPanel })),
);
const FinancialDashboard = lazy(() =>
  import('../features/finance/components/FinancialDashboard').then(m => ({
    default: m.FinancialDashboard,
  })),
);
const OwnerFinancialPanel = lazy(() =>
  import('../features/finance/components/OwnerFinancialPanel').then(m => ({
    default: m.OwnerFinancialPanel,
  })),
);
const ProfitEnginePanel = lazy(() =>
  import('../features/finance/components/ProfitEnginePanel').then(m => ({
    default: m.ProfitEnginePanel,
  })),
);
const GoalsPanel = lazy(() =>
  import('../features/goals/GoalsPanel').then(m => ({ default: m.GoalsPanel })),
);
const RecommendationsPanel = lazy(() =>
  import('../features/recommendations/RecommendationsPanel').then(m => ({
    default: m.RecommendationsPanel,
  })),
);
const InvoicesHub = lazy(() =>
  import('../features/invoices/InvoicesHub').then(m => ({ default: m.InvoicesHub })),
);

const StaffDashboardInvoicesTab: React.FC<StaffDashboardTabGroupProps> = ({
  activeTab,
  dashboard,
}) => {
  const { user, services, barbershopId, hasDashboard, showToast } = dashboard;
  if (activeTab !== 'invoices') return null;
  if (user?.role !== 'MASTER_ADMIN' && user?.role !== 'OWNER') return null;
  if (!canAccessTab('invoices', user.role, { hasDashboard, permissions: user.permissions })) {
    return null;
  }

  return (
    <div className="space-y-6">
      <ErrorBoundary variant="section">
        <InvoicesHub
          key={barbershopId}
          services={services}
          onNotify={(message, type) => showToast(message, type === 'error' ? 'error' : 'success')}
        />
      </ErrorBoundary>
    </div>
  );
};

const StaffDashboardReportsTab: React.FC<StaffDashboardTabGroupProps> = ({
  activeTab,
  dashboard,
}) => {
  const { user, services, staff, queue, barbershopId, businessSegment, deleteHistoryItem } =
    dashboard;
  if (activeTab !== 'reports' || !user) return null;
  const isOwner = user.role === 'OWNER' || user.role === 'MASTER_ADMIN';

  return (
    <ErrorBoundary variant="section">
      <div className="space-y-6">
        {businessSegment === 'BARBERSHOP' && barbershopId && isOwner && (
          <AppointmentReportPanel key={barbershopId} barbershopId={barbershopId} />
        )}
        <FinancialDashboard
          queueHistory={queue}
          services={services}
          currentUser={user}
          allStaff={staff}
          onDeleteHistoryItem={deleteHistoryItem}
        />
        <RecommendationsPanel />
      </div>
    </ErrorBoundary>
  );
};

const StaffDashboardFinanceTab: React.FC<StaffDashboardTabGroupProps> = ({
  activeTab,
  dashboard,
}) => {
  const navigate = useNavigate();
  const { user, hasDashboard, isOwnerOrAdmin, financeView } = dashboard;
  if (activeTab !== 'finance') return null;
  if (!canAccessTab('finance', user?.role, { hasDashboard, permissions: user?.permissions })) {
    return null;
  }

  return (
    <div className="space-y-6">
      <nav
        aria-label="Tarefas financeiras"
        className="flex flex-wrap gap-2 rounded-2xl border border-border bg-surface p-3"
      >
        {[
          ['summary', 'Resumo'],
          ['cash', 'Caixa'],
          ['goals', 'Metas'],
        ]
          .filter(([view]) => view === 'summary' || isOwnerOrAdmin)
          .map(([view, label]) => (
            <button
              key={view}
              type="button"
              onClick={() => navigate(`/app/finance?view=${view}`)}
              className={`min-h-10 rounded-xl px-3 text-sm font-semibold transition-colors ${
                financeView === view
                  ? 'bg-accent/15 text-accent'
                  : 'text-text-secondary hover:bg-bg hover:text-text-primary'
              }`}
            >
              {label}
            </button>
          ))}
      </nav>
      <ErrorBoundary variant="section">
        {financeView === 'summary' && <OwnerFinancialPanel />}
      </ErrorBoundary>
      {isOwnerOrAdmin && (
        <>
          {financeView === 'cash' && (
            <ErrorBoundary variant="section">
              <CashPanel />
            </ErrorBoundary>
          )}
          {financeView === 'goals' && (
            <ErrorBoundary variant="section">
              <GoalsPanel />
            </ErrorBoundary>
          )}
        </>
      )}
    </div>
  );
};

const StaffDashboardProfitTab: React.FC<StaffDashboardTabGroupProps> = ({
  activeTab,
  dashboard,
}) => {
  const { user, barbershopId, hasDashboard, isOwnerOrAdmin } = dashboard;
  if (activeTab !== 'profit' || !barbershopId) return null;
  if (!canAccessTab('profit', user?.role, { hasDashboard, permissions: user?.permissions })) {
    return null;
  }

  return (
    <ErrorBoundary variant="section">
      <ProfitEnginePanel barbershopId={barbershopId} readOnly={!isOwnerOrAdmin} />
    </ErrorBoundary>
  );
};

/** Relatórios, financeiro (resumo/caixa/metas), notas fiscais e lucro. */
export const StaffDashboardFinanceTabs: React.FC<StaffDashboardTabGroupProps> = props => (
  <>
    <StaffDashboardInvoicesTab {...props} />
    <StaffDashboardReportsTab {...props} />
    <StaffDashboardFinanceTab {...props} />
    <StaffDashboardProfitTab {...props} />
  </>
);
