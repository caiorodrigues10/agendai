import React, { lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  SettingsManager,
  AccountPrivacyPanel,
  DevicesPanel,
  ProfileAvatarSection,
  ProfileSettingsPanel,
} from '../features/settings';
import { SupportPanel } from '../features/support';
import { ShopProfile } from '../features/shop';
import type { StaffDashboardTabGroupProps } from './StaffDashboardTabProps';

const OwnerSubscriptionPanel = lazy(() =>
  import('../features/subscription/OwnerSubscriptionPanel').then(m => ({
    default: m.OwnerSubscriptionPanel,
  })),
);

/** Configurações, ajuda, plano e perfil (grupo Conta). */
export const StaffDashboardAccountTabs: React.FC<StaffDashboardTabGroupProps> = ({
  activeTab,
  dashboard,
}) => {
  const navigate = useNavigate();
  const {
    user,
    settings,
    feed,
    barbershopId,
    showToast,
    setSettings,
    updateUserAvatar,
    deletePost,
    likePost,
    supportView,
  } = dashboard;
  const isOwner = user?.role === 'MASTER_ADMIN' || user?.role === 'OWNER';

  return (
    <>
      {activeTab === 'subscription' && isOwner && <OwnerSubscriptionPanel />}

      {activeTab === 'settings' && user && (
        <>
          {isOwner && settings ? (
            <SettingsManager
              settings={settings}
              barbershopId={barbershopId || undefined}
              onSave={async s => {
                await setSettings(s);
                showToast('Salvo!');
              }}
              onNotify={showToast}
              showNotifications={user.role === 'OWNER'}
              accountSection={
                <div className="space-y-6">
                  <ProfileAvatarSection
                    userId={user.id}
                    userName={user.name}
                    avatarUrl={user.avatarUrl}
                    onAvatarUpdated={url => updateUserAvatar(url)}
                    onNotify={showToast}
                  />
                  <ProfileSettingsPanel onNotify={showToast} />
                  <DevicesPanel />
                </div>
              }
            />
          ) : (
            <div className="space-y-8 animate-fade-in">
              <section className="space-y-4">
                <h2 className="text-lg font-bold text-text-primary">Conta</h2>
                <ProfileAvatarSection
                  userId={user.id}
                  userName={user.name}
                  avatarUrl={user.avatarUrl}
                  onAvatarUpdated={url => updateUserAvatar(url)}
                  onNotify={showToast}
                />
                <ProfileSettingsPanel onNotify={showToast} />
                <DevicesPanel />
              </section>
              {user.role === 'EMPLOYEE' && (
                <section className="space-y-4">
                  <h2 className="text-lg font-bold text-text-primary">Privacidade e dados</h2>
                  <AccountPrivacyPanel onNotify={showToast} />
                </section>
              )}
            </div>
          )}
        </>
      )}

      {activeTab === 'support' && (
        <SupportPanel
          view={supportView === 'new' ? 'new' : supportView ? 'detail' : 'list'}
          reportId={supportView && supportView !== 'new' ? supportView : null}
          onNavigate={destination => navigate(destination)}
        />
      )}

      {activeTab === 'profile' && settings && (
        <div className="@container">
          <ShopProfile
            settings={settings}
            posts={feed}
            currentUser={user}
            audience="staff"
            onDeletePost={deletePost}
            onLikePost={likePost}
            onNotify={showToast}
          />
        </div>
      )}
    </>
  );
};
