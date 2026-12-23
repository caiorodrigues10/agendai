import React, { lazy } from 'react';
import { CatalogManager, ServiceManager } from '../features/catalog';
import { TeamManager } from '../features/team';
import { isModuleEnabled } from '../config/segmentGate';
import { ErrorBoundary } from '../components/infra/ErrorBoundary';
import type { StaffDashboardTabGroupProps } from './StaffDashboardTabProps';

const EquipmentPanel = lazy(() =>
  import('../features/equipment/EquipmentPanel').then(m => ({ default: m.EquipmentPanel })),
);
const OffersManager = lazy(() =>
  import('../features/offers/OffersManager').then(m => ({ default: m.OffersManager })),
);

/** Serviços, promoções, equipe e equipamentos (parte operacional da Gestão). */
export const StaffDashboardManagementTabs: React.FC<StaffDashboardTabGroupProps> = ({
  activeTab,
  dashboard,
}) => {
  const {
    user,
    services,
    staff,
    businessSegment,
    showToast,
    addService,
    editService,
    deleteService,
    updateTeam,
  } = dashboard;
  const isOwner = user?.role === 'MASTER_ADMIN' || user?.role === 'OWNER';

  return (
    <>
      {activeTab === 'services' && isOwner && (
        <div className="space-y-6">
          <ServiceManager
            services={services}
            onAdd={addService}
            onEdit={editService}
            onDelete={deleteService}
          />
          <CatalogManager />
        </div>
      )}

      {activeTab === 'offers' && isOwner && isModuleEnabled(businessSegment, 'offers') && (
        <div className="space-y-6">
          <ErrorBoundary variant="section">
            <OffersManager />
          </ErrorBoundary>
        </div>
      )}

      {activeTab === 'team' && isOwner && user && (
        <TeamManager
          key={dashboard.barbershopId}
          staff={staff}
          shopWhatsApp={dashboard.settings?.whatsapp}
          onUpdateTeam={async t => {
            await updateTeam(t);
            showToast('Equipe atualizada');
          }}
          currentAdminId={user.id}
        />
      )}

      {activeTab === 'equipment' && isOwner && <EquipmentPanel />}
    </>
  );
};
