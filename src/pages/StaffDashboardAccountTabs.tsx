import React, { lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  SettingsManager,
  AccountPrivacyPanel,
  DevicesPanel,
  ProfileAvatarSection,
  ProfileSettingsPanel,
} from '../features/settings';
import { SalonWhatsAppPanel } from '../features/settings/SalonWhatsAppPanel';
import { SupportPanel } from '../features/support';
import { ShopProfile } from '../features/shop';
import { useBarbershop } from '../contexts/BarbershopContext';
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
  const { loading: shopLoading } = useBarbershop();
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

      {activeTab === 'whatsapp' && isOwner && (
        <SalonWhatsAppPanel
          key={barbershopId}
          barbershopId={barbershopId || undefined}
          whatsapp={settings?.whatsapp ?? ''}
          onNotify={showToast}
          showNotifications={user?.role === 'OWNER'}
          onChangePhone={() => navigate('/app/settings?section=shop')}
        />
      )}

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

      {activeTab === 'profile' && (
        settings ? (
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
        ) : shopLoading && barbershopId ? (
          <div role="status" className="rounded-2xl border border-border bg-surface p-6 text-text-secondary">
            Carregando perfil do salão…
          </div>
        ) : user && !barbershopId ? (
          <section className="space-y-6 rounded-2xl border border-border bg-surface p-6">
            <div>
              <h1 className="text-xl font-bold text-text-primary">Meu perfil</h1>
              <p className="text-sm text-text-secondary">Gerencie seus dados e sua foto.</p>
            </div>
            <ProfileAvatarSection
              userId={user.id}
              userName={user.name}
              avatarUrl={user.avatarUrl}
              onAvatarUpdated={url => updateUserAvatar(url)}
              onNotify={showToast}
            />
            <ProfileSettingsPanel onNotify={showToast} />
          </section>
        ) : (
          <div role="alert" className="rounded-2xl border border-border bg-surface p-6">
            <h1 className="font-bold text-text-primary">Não foi possível carregar o perfil do salão</h1>
            <p className="mt-1 text-sm text-text-secondary">Verifique a conexão e tente novamente.</p>
            <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-text-primary hover:bg-surface-2">
              Tentar novamente
            </button>
          </div>
        )
      )}
    </>
  );
};
