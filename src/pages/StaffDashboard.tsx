import React, { Suspense } from 'react';
import { UnverifiedAccountBanner } from '../components/UnverifiedAccountBanner';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../layouts/app/AppLayout';
import { Toast } from '../components/ui/Toast';
import { useAuth } from '../contexts/AuthContext';
import { useBarbershop } from '../contexts/BarbershopContext';
import { useScheduling } from '../contexts/SchedulingContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useBarbershopFilters } from '../contexts/BarbershopFiltersContext';
import { ListSkeleton } from '../components/patterns/skeletons';
import { usePermissions } from '../hooks/usePermissions';
import { ServiceAreas } from '../features/shop/ServiceAreas';
import { useOnboardingStatus } from '../hooks/useOnboardingStatus';
import {
  useStaffDashboardFeedback,
  useStaffDashboardQueueActions,
} from './StaffDashboardActions';
import { useStaffDashboardRouting } from './StaffDashboardRouting';
import { StaffDashboardQueueList, StaffDashboardQueueModals } from './StaffDashboardQueueList';
import { StaffDashboardOperationTabs } from './StaffDashboardOperationTabs';
import { StaffDashboardManagementTabs } from './StaffDashboardManagementTabs';
import { StaffDashboardFinanceTabs } from './StaffDashboardFinanceTabs';
import { StaffDashboardGrowthTabs } from './StaffDashboardGrowthTabs';
import { StaffDashboardAccountTabs } from './StaffDashboardAccountTabs';
import type { StaffDashboardTabContext } from './StaffDashboardTabProps';

export const StaffDashboard: React.FC = () => {
  const navigate = useNavigate();
  const openPanelArea = (destination: string) => {
    navigate(`/app/${destination}`);
    window.scrollTo(0, 0);
  };
  const navigateTab = (tab: string) => navigate(`/app/${tab}`);
  const { user, logout, updateUserAvatar, impersonationShop } = useAuth();
  const { hasPermission, isOwnerOrAdmin } = usePermissions();
  const { hasDashboard, accessState, loading: subscriptionLoading } = useSubscription();
  const {
    loading: shopLoading, services, settings, staff, feed, deletePost, likePost, setSettings,
    addService, editService, deleteService, updateTeam, isShopOpen,
  } = useBarbershop();
  const { barbershopId } = useBarbershopFilters();
  const {
    loading: schedulingLoading, queue, queueState, queueError, queueStale, availability, joinQueue, leaveQueue,
    updateQueueStatus, bookAppointment, deleteHistoryItem, clientId, refreshQueue,
  } = useScheduling();
  const { toast, setToast, showToast, runDestructive } = useStaffDashboardFeedback();
  const queueActions = useStaffDashboardQueueActions({
    isShopOpen, joinQueue, updateQueueStatus, showToast,
  });
  const isOnboardingRole = user?.role === 'OWNER' || user?.role === 'MASTER_ADMIN';
  const {
    status: onboardingStatus,
    loaded: onboardingLoaded,
    completed: onboardingCompleted,
    dismissed: onboardingDismissed,
    refresh: refreshOnboarding,
  } = useOnboardingStatus(isOnboardingRole ? barbershopId : null);
  // Concluiu ou pulou: nada mais sobre a configuração inicial aparece.
  const setupClosed = onboardingCompleted || onboardingDismissed;
  const setupPending = Boolean(onboardingStatus) && !setupClosed;
  const operationMode = settings?.operationMode ?? 'HYBRID';
  const businessSegment = settings?.businessSegment ?? null;
  const { supportView, financeView, activeTab, postsEnabled, handleOnboardingCompleted } =
    useStaffDashboardRouting({
      user, barbershopId, isOnboardingRole, onboardingStatus, onboardingLoaded,
      refreshOnboarding, hasDashboard, subscriptionLoading, accessState,
      operationMode, businessSegment, isOwnerOrAdmin,
    });

  const waitingForShop = shopLoading && !settings;
  const initialOverview = activeTab === 'overview' && (
    waitingForShop || (schedulingLoading && (queueState === 'idle' || queueState === 'loading')) ||
    (isOnboardingRole && barbershopId && !onboardingLoaded)
  );
  const activeQueue = queue.filter(q => q.status !== 'completed' && q.status !== 'cancelled');
  const peopleWaiting = activeQueue.filter(q => q.status === 'waiting').length;
  const canManageQueue = isOwnerOrAdmin || hasPermission('QUEUE_MANAGE');
  const dashboard: StaffDashboardTabContext = {
    user, updateUserAvatar, services, settings, staff, feed,
    addService, editService, deleteService, setSettings, updateTeam,
    deletePost, likePost, queue, availability, bookAppointment, deleteHistoryItem,
    barbershopId, hasDashboard, isOwnerOrAdmin, hasPermission,
    businessSegment, operationMode, showToast, openPanelArea, navigateTab,
    onJoinQueue: queueActions.handleJoinQueue,
    onOnboardingCompleted: handleOnboardingCompleted,
    setupProgress: onboardingStatus?.progress ?? 0,
    setupPending,
    setupClosed,
    setupLoaded: onboardingLoaded,
    queueList: area => (
      <StaffDashboardQueueList
        area={area} businessSegment={businessSegment}
        queueState={queueState} queueError={queueError} queueStale={queueStale}
        activeQueue={activeQueue} refreshQueue={refreshQueue} canManageQueue={canManageQueue}
        services={services} shopName={settings?.shopName} barbershopId={barbershopId}
        staff={staff} currentUserId={user?.id} clientId={clientId}
        hasDashboard={hasDashboard} isOwnerOrAdmin={isOwnerOrAdmin} hasPermission={hasPermission}
        updateQueueStatus={updateQueueStatus} leaveQueue={leaveQueue}
        showToast={showToast} runDestructive={runDestructive}
        onReturnToQueue={queueActions.setReturnToQueueItem}
        onAddDependent={queueActions.setDependentResponsible}
      />
    ),
    joinedCount: queueActions.joinedCount,
    peopleWaiting, financeView, supportView, postsEnabled,
  };

  return (
    <>
      {user?.role === 'OWNER' && (
        <ServiceAreas prompt barbershopId={barbershopId} segment={businessSegment} />
      )}
      <AppLayout
        user={user}
        logoUrl={settings?.logoUrl}
        onLogin={() => navigate('/login')}
        onLogout={() => {
          // Durante a visão temporária, "Sair" só encerra o impersonation e a
          // sessão do master continua viva: voltar para a conta inspecionada
          // em vez da landing pública.
          const shopId = impersonationShop?.id;
          logout();
          navigate(shopId ? `/master/accounts/${shopId}` : '/');
        }}
        toast={
          toast ? (
            <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
          ) : undefined
        }
        activeTab={activeTab}
        userRole={user?.role}
        hasDashboard={hasDashboard}
        permissions={user?.permissions}
        operationMode={operationMode}
        businessSegment={businessSegment}
        onboardingCompleted={setupClosed}
        onNavigate={openPanelArea}
      >
        <UnverifiedAccountBanner />
        {/* Tab Content */}
        {initialOverview || (waitingForShop && (activeTab === 'settings' || activeTab === 'whatsapp')) ? (
          <div role="status" aria-label="Carregando painel" className="space-y-4">
            <div className="h-56 rounded-2xl bg-surface motion-safe:animate-pulse" />
            <ListSkeleton rows={3} hasIcon />
          </div>
        ) : (
          <Suspense fallback={<ListSkeleton rows={5} hasIcon />}>
            <StaffDashboardOperationTabs activeTab={activeTab} dashboard={dashboard} />
            <StaffDashboardManagementTabs activeTab={activeTab} dashboard={dashboard} />
            <StaffDashboardFinanceTabs activeTab={activeTab} dashboard={dashboard} />
            <StaffDashboardGrowthTabs activeTab={activeTab} dashboard={dashboard} />
            <StaffDashboardAccountTabs activeTab={activeTab} dashboard={dashboard} />
          </Suspense>
        )}
      </AppLayout>

      <StaffDashboardQueueModals
        closedOpen={queueActions.showClosedSalonModal}
        schedule={settings?.schedule || []}
        joiningClosedSalon={queueActions.joiningClosedSalon}
        onAddWhileClosed={() => void queueActions.handleAddWhileClosed()}
        onOpenSettings={() => {
          queueActions.setShowClosedSalonModal(false);
          queueActions.setPendingJoin(null);
          navigate('/app/settings');
        }}
        onCloseClosed={() => {
          if (!queueActions.joiningClosedSalon) queueActions.setShowClosedSalonModal(false);
        }}
        dependentResponsible={queueActions.dependentResponsible}
        services={services}
        onAddDependent={queueActions.handleAddDependent}
        onCancelDependent={() => queueActions.setDependentResponsible(null)}
        returnToQueueItem={queueActions.returnToQueueItem}
        waitingQueue={queue.filter(
          q => q.status === 'waiting' && q.id !== queueActions.returnToQueueItem?.id
        )}
        returningToQueue={queueActions.returningToQueue}
        onConfirmReturnToQueue={queueActions.handleConfirmReturnToQueue}
        onCloseReturn={() => {
          if (!queueActions.returningToQueue) queueActions.setReturnToQueueItem(null);
        }}
      />
    </>
  );
};

export default StaffDashboard;
