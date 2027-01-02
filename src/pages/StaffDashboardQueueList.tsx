import React from 'react';
import {
  ClosedSalonJoinModal,
  QueueItemCard,
  ReturnToQueueModal,
  SortableQueue,
} from '../features/queue';
import { AddCustomerForm } from '../features/clients';
import { areaOfService, toGlobalInsertAt, type AreaTab } from '../features/shop/queueAreas';
import type { usePermissions } from '../hooks/usePermissions';
import type { useScheduling } from '../contexts/SchedulingContext';
import type { QueueItem, Service, ShopSettings, StaffMember } from '../types';
import { getErrorMessage } from '../utils/errorMessage';
import { ListSkeleton } from '../components/patterns/skeletons';
import { SectionError } from '../components/patterns/states/SectionError';
import { EmptyState } from '../components/ui/EmptyState';
import { StaleBanner } from '../components/patterns/states/StaleBanner';
import type { StaffDashboardToastType } from './StaffDashboardActions';

type Scheduling = ReturnType<typeof useScheduling>;

export interface StaffDashboardQueueListProps {
  /** Aba escolhida; `''` mostra a fila inteira. */
  area?: AreaTab;
  businessSegment?: string | null;
  queueState: Scheduling['queueState'];
  queueError: Scheduling['queueError'];
  queueStale: Scheduling['queueStale'];
  activeQueue: QueueItem[];
  refreshQueue: Scheduling['refreshQueue'];
  canManageQueue: boolean;
  services: Service[];
  shopName: string | undefined;
  barbershopId: string | null;
  staff: StaffMember[];
  currentUserId: string | undefined;
  clientId: Scheduling['clientId'];
  hasDashboard: boolean;
  isOwnerOrAdmin: boolean;
  hasPermission: ReturnType<typeof usePermissions>['hasPermission'];
  updateQueueStatus: Scheduling['updateQueueStatus'];
  leaveQueue: Scheduling['leaveQueue'];
  showToast: (message: string, type?: StaffDashboardToastType) => void;
  runDestructive: (
    action: () => Promise<unknown>,
    successMessage: string,
    successType?: 'success' | 'bot'
  ) => Promise<void>;
  onReturnToQueue: (item: QueueItem) => void;
  onAddDependent: (item: QueueItem) => void;
}

export const StaffDashboardQueueList: React.FC<StaffDashboardQueueListProps> = props => {
  const {
    queueState,
    queueError,
    queueStale,
    activeQueue,
    refreshQueue,
    canManageQueue,
    services,
    shopName,
    barbershopId,
    staff,
    currentUserId,
    clientId,
    hasDashboard,
    isOwnerOrAdmin,
    hasPermission,
    updateQueueStatus,
    leaveQueue,
    showToast,
    runDestructive,
    onReturnToQueue,
    onAddDependent,
    area = '',
    businessSegment,
  } = props;
  const visibleQueue = area
    ? activeQueue.filter(q => areaOfService(q.serviceId, services, businessSegment) === area)
    : activeQueue;
  const waitingIds = (list: QueueItem[]) => list.filter(q => q.status === 'waiting').map(q => q.id);
  const enableProductSales = hasDashboard && (isOwnerOrAdmin || hasPermission('RETAIL_SELL'));
  const canOverrideProductPrice = isOwnerOrAdmin || hasPermission('PRODUCTS_MANAGE');

  return (
    <>
      {queueStale && <StaleBanner onRefresh={() => void refreshQueue()} />}

      <div className="space-y-4">
        {queueState === 'loading' && activeQueue.length === 0 ? (
          <ListSkeleton rows={4} hasIcon />
        ) : queueState === 'error' && activeQueue.length === 0 ? (
          <SectionError
            message={queueError ?? 'Não foi possível carregar a fila.'}
            onRetry={() => void refreshQueue()}
          />
        ) : queueState === 'ready' && visibleQueue.length === 0 ? (
          <EmptyState title={area ? 'Nenhum cliente nesta fila.' : 'Nenhum cliente na fila.'} />
        ) : (
          <SortableQueue
            key={area || 'all'}
            items={visibleQueue}
            canReorder={canManageQueue}
            onMove={async (id, insertAt) => {
              await updateQueueStatus(id, 'waiting', {
                insertAt: area
                  ? toGlobalInsertAt(waitingIds(activeQueue), waitingIds(visibleQueue), id, insertAt)
                  : insertAt,
              });
              await refreshQueue();
            }}
            onError={err => {
              showToast(getErrorMessage(err, 'Não foi possível mudar a ordem.'), 'error');
              void refreshQueue();
            }}
            renderItem={(item, position) => (
              <QueueItemCard
                item={item}
                service={services.find(s => s.id === item.serviceId)}
                position={position}
                isAdmin={canManageQueue}
                shopName={shopName}
                barbershopId={barbershopId || item.barbershopId}
                staff={staff}
                currentUserId={currentUserId}
                enableProductSales={enableProductSales}
                canOverrideProductPrice={canOverrideProductPrice}
                isCurrentUser={item.customerId === clientId}
                onStatusChange={updateQueueStatus}
                onReturnToQueue={onReturnToQueue}
                onAddDependent={onAddDependent}
                onNotify={showToast}
                onLeaveQueue={id => {
                  void runDestructive(() => leaveQueue(id), 'Cliente removido.', 'bot');
                }}
              />
            )}
          />
        )}
      </div>
    </>
  );
};

export interface StaffDashboardQueueModalsProps {
  closedOpen: boolean;
  schedule: ShopSettings['schedule'];
  joiningClosedSalon: boolean;
  onAddWhileClosed: () => void;
  onOpenSettings: () => void;
  onCloseClosed: () => void;
  dependentResponsible: QueueItem | null;
  services: Service[];
  onAddDependent: (name: string, whatsapp: string, serviceId: string) => Promise<void>;
  onCancelDependent: () => void;
  returnToQueueItem: QueueItem | null;
  waitingQueue: QueueItem[];
  returningToQueue: boolean;
  onConfirmReturnToQueue: (insertAt: number) => Promise<void>;
  onCloseReturn: () => void;
}

export const StaffDashboardQueueModals: React.FC<StaffDashboardQueueModalsProps> = props => (
  <>
    <ClosedSalonJoinModal
      open={props.closedOpen}
      schedule={props.schedule}
      submitting={props.joiningClosedSalon}
      onAddAnyway={props.onAddWhileClosed}
      onOpenSettings={props.onOpenSettings}
      onClose={props.onCloseClosed}
    />
    {props.dependentResponsible && (
      <AddCustomerForm
        services={props.services}
        onJoin={props.onAddDependent}
        onCancel={props.onCancelDependent}
        isAdditionalPerson
      />
    )}
    {props.returnToQueueItem && (
      <ReturnToQueueModal
        item={props.returnToQueueItem}
        waiting={props.waitingQueue}
        services={props.services}
        submitting={props.returningToQueue}
        onConfirm={props.onConfirmReturnToQueue}
        onClose={props.onCloseReturn}
      />
    )}
  </>
);
