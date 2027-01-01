import React, { lazy } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { OwnerReferralsPanel } from '../features/referrals';
import { PublicLinkPanel } from '../features/showcase';
import { PageAppearancePanel } from '../features/appearance';
import { canAccessTab } from '../config/tabRegistry';
import { ErrorBoundary } from '../components/infra/ErrorBoundary';
import type { StaffDashboardTabGroupProps } from './StaffDashboardTabProps';

const PostsManager = lazy(() =>
  import('../features/posts/PostsManager').then(m => ({ default: m.PostsManager }))
);
const OrganizationsPanel = lazy(() =>
  import('../features/organizations/OrganizationsPanel').then(m => ({
    default: m.OrganizationsPanel,
  }))
);

/** Posts, minha página, indicações e unidades (grupo Divulgação). */
export const StaffDashboardGrowthTabs: React.FC<StaffDashboardTabGroupProps> = ({
  activeTab,
  dashboard,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, settings, barbershopId, hasDashboard, showToast, postsEnabled } = dashboard;
  const isOwner = user?.role === 'MASTER_ADMIN' || user?.role === 'OWNER';

  return (
    <>
      {activeTab === 'posts' &&
        postsEnabled &&
        canAccessTab('posts', user?.role, { hasDashboard, permissions: user?.permissions }) && (
          <PostsManager
            openNewPost={new URLSearchParams(location.search).get('novo') === '1'}
            onCloseNewPost={() => navigate('/app/posts', { replace: true })}
          />
        )}

      {activeTab === 'link' && isOwner && barbershopId && (
        <div className="space-y-6">
          <PublicLinkPanel
            barbershopId={barbershopId}
            operationMode={settings?.operationMode}
            shopName={settings?.shopName}
            businessSegment={settings?.businessSegment}
          />
          <PageAppearancePanel
            barbershopId={barbershopId}
            shopName={settings?.shopName}
            settings={settings}
            onNotify={showToast}
          />
        </div>
      )}

      {activeTab === 'referrals' && isOwner && <OwnerReferralsPanel onNotify={showToast} />}

      {activeTab === 'organizations' && isOwner && (
        <ErrorBoundary variant="section">
          <OrganizationsPanel />
        </ErrorBoundary>
      )}
    </>
  );
};
