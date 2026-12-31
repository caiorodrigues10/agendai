import React from 'react';
import {
  LuBot as Bot,
  LuRefreshCw as RefreshCw,
} from 'react-icons/lu';
import {
  ActionLogsPanel,
  BlockingSection,
  CapabilitiesList,
  CatalogPanel,
  PreferencesPanel,
  RecentActionsList,
} from './OwnerBotPanels';
import { ExtraNumbersPanel } from './ExtraNumbersPanel';
import { AssistantConnectPanel } from './AssistantConnectPanel';
import { AssistantLoading } from './AssistantLoading';
import { useOwnerBotSection } from './useOwnerBotSection';

/**
 * Seção "Assistente no WhatsApp".
 *
 * O dono fala com o assistente pelo número cadastrado no estabelecimento,
 * que é reconhecido automaticamente.
 */
export const OwnerBotSection: React.FC<{
  barbershopId: string;
  onNotify: (message: string, type: 'success' | 'error') => void;
  onChangePhone?: () => void;
}> = ({ barbershopId, onNotify, onChangePhone }) => {
  const bot = useOwnerBotSection(barbershopId, onNotify);
  const {
    status,
    loading,
    busy,
    error,
    prefs,
    catalog,
    logs,
    mergedPrefs,
    setPrefsDraft,
    refreshStatus,
    handleUnblock,
    handleSavePrefs,
  } = bot;

  return (
    <div className="bg-surface rounded-xl p-4" data-testid="owner-bot-section">
      <div className="flex items-start justify-between gap-3 mb-1">
        <h3 className="text-lg font-bold text-text-primary flex items-center gap-2">
          <Bot size={18} /> Assistente no WhatsApp
        </h3>
        <button
          type="button"
          onClick={refreshStatus}
          className="flex min-h-11 min-w-11 items-center justify-center text-text-muted hover:text-text-primary"
          aria-label="Atualizar estado do assistente"
        >
          <RefreshCw size={16} />
        </button>
      </div>


      {loading ? (
        <AssistantLoading />
      ) : (
        <>
          {status && <AssistantConnectPanel
            status={status}
            barbershopId={barbershopId}
            onRefresh={bot.loadStatus}
            onChangePhone={onChangePhone}
          />}

          <ExtraNumbersPanel
            barbershopId={barbershopId}
            onNotify={onNotify}
            onChange={() => void bot.loadStatus()}
          />

          {prefs?.blocked && (
            <BlockingSection busy={busy} onUnblock={() => void handleUnblock()} />
          )}

          {status?.highlights?.length ? <CapabilitiesList highlights={status.highlights} /> : null}

          {status?.recentActions?.length ? (
            <RecentActionsList actions={status.recentActions} />
          ) : null}

          {mergedPrefs && (
            <PreferencesPanel
              prefs={mergedPrefs}
              onPatch={setPrefsDraft}
              onSave={() => void handleSavePrefs()}
              disabled={busy}
            />
          )}

          {catalog && <CatalogPanel catalog={catalog} botPhone={status?.botPhone} />}

          {logs && logs.length > 0 && <ActionLogsPanel logs={logs} />}
        </>
      )}

      {error && (
        <p className="mt-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}

    </div>
  );
};
