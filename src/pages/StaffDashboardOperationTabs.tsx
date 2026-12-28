import React, { lazy, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QueueCapacityBanner } from '../features/queue';
import { ClientsTab } from '../features/clients';
import { DemandAlertBanner } from '../features/finance';
import { StaffAppointmentsPanel } from '../features/appointments/StaffAppointmentsPanel';
import { ActivationChecklist, FirstAccessGuides, OnboardingChecklist } from '../features/onboarding';
import { ErrorBoundary } from '../components/infra/ErrorBoundary';
import { supportsQueue } from '../utils/operationMode';
import { productsApi } from '../infra/productsApi';
import { TodayConsole } from '../features/today/TodayConsole';
import type { StaffDashboardTabGroupProps } from './StaffDashboardTabProps';

const ProductsHub = lazy(() =>
  import('../features/products/ProductsHub').then(m => ({ default: m.ProductsHub })),
);

const LowStockBanner: React.FC = () => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    productsApi
      .listProducts({ lowStock: 'true', limit: 1, page: 1 })
      .then(res => setCount(res.meta.total))
      .catch(() => undefined);
  }, []);
  if (!count) return null;
  return (
    <div className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm text-text-primary">
      {count} produto(s) abaixo do estoque mínimo. A venda continua liberada.
    </div>
  );
};

const StaffDashboardOverviewTab: React.FC<StaffDashboardTabGroupProps> = ({
  activeTab,
  dashboard,
}) => {
  const {
    user, settings, barbershopId, hasDashboard, isOwnerOrAdmin, operationMode,
    openPanelArea, navigateTab, onJoinQueue, queueList, joinedCount, peopleWaiting, showToast,
  } = dashboard;
  const navigate = useNavigate();
  const isOwner = user?.role === 'OWNER' || user?.role === 'MASTER_ADMIN';
  if (activeTab !== 'overview') return null;

  return (
    <div className="space-y-4">
      <TodayConsole
        queueList={queueList}
        resetKey={joinedCount}
        onJoin={onJoinQueue}
        onOpen={openPanelArea}
        onNotify={showToast}
      />
      {dashboard.setupLoaded && user?.role === 'OWNER' && barbershopId && settings && (
        <FirstAccessGuides
          barbershopId={barbershopId}
          businessSegment={settings?.businessSegment ?? null}
          onlyWhatsApp={dashboard.setupClosed}
          onNavigate={navigateTab}
          onConfigureWhatsApp={() => navigate('/app/settings?section=whatsapp')}
        />
      )}
      {/* Avisos e sugestões ficam depois do que o dia exige (agenda/fila). */}
      {supportsQueue(operationMode) && (
        <QueueCapacityBanner
          barbershopId={barbershopId}
          waiting={peopleWaiting}
          onNavigate={navigateTab}
          canConfigure={isOwner}
        />
      )}
      <DemandAlertBanner />
      {hasDashboard && isOwnerOrAdmin && <LowStockBanner />}
      {dashboard.setupPending && isOwner && settings && barbershopId && (
        <ActivationChecklist barbershopId={barbershopId} onNavigate={navigateTab} />
      )}
    </div>
  );
};

const StaffDashboardAppointmentsTab: React.FC<StaffDashboardTabGroupProps> = ({
  activeTab,
  dashboard,
}) => {
  const { user, settings, barbershopId, navigateTab, onOnboardingCompleted, showToast } =
    dashboard;
  return (
    <>
      {activeTab === 'onboarding' && user && barbershopId && (
        <OnboardingChecklist
          barbershopId={barbershopId}
          shopName={settings?.shopName || ''}
          onNavigate={navigateTab}
          onCompleted={onOnboardingCompleted}
          onDone={() =>
            void Promise.resolve(onOnboardingCompleted()).then(() => navigateTab('overview'))
          }
        />
      )}
      {activeTab === 'appointments' && <StaffAppointmentsPanel onNotify={showToast} onJoin={dashboard.onJoinQueue} resetKey={dashboard.joinedCount} />}
    </>
  );
};

const StaffDashboardProductsTab: React.FC<StaffDashboardTabGroupProps> = ({
  activeTab,
  dashboard,
}) => {
  const { hasDashboard, showToast } = dashboard;
  if (activeTab !== 'products' || !hasDashboard) return null;
  return (
    <ProductsHub
      onNotify={(message, type) => showToast(message, type === 'error' ? 'error' : 'success')}
    />
  );
};

const StaffDashboardClientsTab: React.FC<StaffDashboardTabGroupProps> = ({
  activeTab,
  dashboard,
}) => {
  const {
    user, settings, services, staff, hasDashboard, isOwnerOrAdmin, hasPermission,
    availability, bookAppointment, showToast,
  } = dashboard;
  const isOwner = user?.role === 'OWNER' || user?.role === 'MASTER_ADMIN';
  if (activeTab !== 'clients') return null;
  if (!settings) {
    return (
      <div className="text-center py-12 bg-surface rounded-xl border border-border border-dashed">
        <p className="text-text-muted">Carregando configurações do estabelecimento...</p>
      </div>
    );
  }

  return (
    <ErrorBoundary variant="section">
      <ClientsTab
        services={services}
        staff={staff}
        settings={settings}
        canAnalytics={hasDashboard && (isOwnerOrAdmin || hasPermission('CRM_ANALYTICS_VIEW'))}
        canCampaigns={isOwnerOrAdmin || hasPermission('CRM_CAMPAIGNS_MANAGE')}
        canCancelSale={user?.role === 'MASTER_ADMIN' || user?.role === 'OWNER'}
        showUpgradeHint={isOwner && !hasDashboard}
        availability={availability}
        onBook={async d => {
          await bookAppointment(d);
          showToast('Agendamento confirmado');
        }}
        onNotify={showToast}
      />
    </ErrorBoundary>
  );
};

/** Grupo Operação do tabRegistry: Hoje, onboarding, agenda, clientes e produtos. */
export const StaffDashboardOperationTabs: React.FC<StaffDashboardTabGroupProps> = props => (
  <>
    <StaffDashboardOverviewTab {...props} />
    <StaffDashboardAppointmentsTab {...props} />
    <StaffDashboardProductsTab {...props} />
    <StaffDashboardClientsTab {...props} />
  </>
);
