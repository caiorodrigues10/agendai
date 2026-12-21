import React from 'react';
import { Button } from '../../components/ui/Button';
import { ModalShell } from '../../components/patterns/ModalShell';
import {
  LuBot as Bot,
  LuLoaderCircle as Loader2,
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
import { AssistantConnectPanel } from './AssistantConnectPanel';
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
    showBlockModal,
    prefs,
    catalog,
    logs,
    mergedPrefs,
    setShowBlockModal,
    setPrefsDraft,
    refreshStatus,
    handleBlock,
    handleUnblock,
    handleSavePrefs,
  } = bot;

  return (
    <div className="bg-surface border border-border rounded-xl p-5" data-testid="owner-bot-section">
      <div className="flex items-start justify-between gap-3 mb-1">
        <h3 className="text-lg font-bold text-text-primary flex items-center gap-2">
          <Bot size={18} /> Assistente no WhatsApp
        </h3>
        <button
          type="button"
          onClick={refreshStatus}
          className="text-text-muted hover:text-text-primary"
          aria-label="Atualizar estado do assistente"
        >
          <RefreshCw size={16} />
        </button>
      </div>
      <p className="text-xs text-text-muted mb-4">
        Fale com o assistente pelo WhatsApp para ver a agenda, agendar, cancelar, remarcar, fazer
        check-in e encerrar atendimentos — sem sair do aplicativo.
      </p>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Loader2 size={16} className="animate-spin" /> Consultando o assistente...
        </div>
      ) : (
        <>
          {!prefs?.blocked && (
            <AssistantConnectPanel status={status} barbershopId={barbershopId} onRefresh={bot.loadStatus} onChangePhone={onChangePhone} />
          )}

          <BlockingSection
            blocked={Boolean(prefs?.blocked)}
            canBlock={Boolean(prefs)}
            busy={busy}
            onBlock={() => setShowBlockModal(true)}
            onUnblock={() => void handleUnblock()}
          />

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

      <ModalShell
        open={showBlockModal}
        title="Desconectar o WhatsApp?"
        titleId="owner-bot-block-title"
        role="alertdialog"
        loading={busy}
        onClose={() => setShowBlockModal(false)}
        body={
          <p className="text-sm text-text-secondary">
            O robô para de responder e de enviar avisos. Você pode reconectar quando quiser.
          </p>
        }
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setShowBlockModal(false)}
              className="ml-auto"
            >
              Cancelar
            </Button>
            <Button type="button" variant="danger" disabled={busy} onClick={() => void handleBlock()}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : null}
              Desconectar
            </Button>
          </>
        }
      />
    </div>
  );
};
