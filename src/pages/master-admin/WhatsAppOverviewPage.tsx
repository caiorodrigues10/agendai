import React, { useEffect, useState } from 'react';
import { PlatformConnect } from './PlatformConnect';
import { WhatsAppTabs } from './WhatsAppTabs';
import { LuLoader } from 'react-icons/lu';
import {
  adminWhatsappApi,
  type WhatsAppInstanceState,
  type WhatsAppOverview,
} from '../../infra/adminWhatsappApi';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { SectionError } from '../../components/patterns/states/SectionError';

const pieceStatus = (state: WhatsAppInstanceState | null) => {
  if (state === 'open') return 'Conectado';
  if (state === 'connecting') return 'Conectando';
  if (state === 'unreachable') return 'Inacessível';
  if (state === 'close') return 'Desconectado';
  return 'Não configurado';
};

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Erro ao carregar';
}

export const WhatsAppOverviewPage: React.FC = () => {
  const [data, setData] = useState<WhatsAppOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState<Partial<WhatsAppOverview['globalSettings']> | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminWhatsappApi.overview();
      setData(res.data);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void (async () => {
      await Promise.resolve();
      await load();
    })();
  }, []);

  const requestChange = (patch: Partial<WhatsAppOverview['globalSettings']>) => {
    setPending(patch);
    setConfirmOpen(true);
  };

  const confirmChange = async () => {
    if (!pending || saving) return;
    if (reason.trim().length < 10) { setError('Motivo mínimo 10 caracteres'); return; }
    setSaving(true);
    try {
      await adminWhatsappApi.platformSettingsPut({ ...pending, reason: reason.trim() });
      setConfirmOpen(false);
      setPending(null);
      setReason('');
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) return <div role="status" className="p-6 text-text-muted"><LuLoader aria-hidden="true" className="animate-spin" />Carregando diagnóstico…</div>;
  if (error && !data) return <SectionError message={error} onRetry={() => void load()} />;
  if (!data) return null;

  const s = data.globalSettings;

  return (
    <div className="space-y-6">
      <WhatsAppTabs />
      <h1 className="text-xl font-bold">WhatsApp — Visão geral</h1>
      {error && <SectionError message={error} onRetry={() => void load()} />}
      <p className="text-sm text-text-muted">Última verificação: {new Date(data.generatedAt).toLocaleString('pt-BR')}</p>
      <button type="button" disabled={loading} onClick={() => void load()} className="min-h-11 rounded-lg border border-border px-4 text-sm disabled:opacity-50">{loading ? 'Atualizando diagnóstico…' : 'Atualizar diagnóstico'}</button>
      {(data.instances.platform.state === 'unreachable' || data.instances.ai.state === 'unreachable') && (
        <p role="status" className="rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm">
          O provedor de conexão do WhatsApp está indisponível. Confira o serviço Evolution e atualize o diagnóstico após restabelecer a conexão.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-xs font-bold uppercase text-text-muted">Atendente de IA</p>
          <p className="text-lg font-bold mt-1">{pieceStatus(data.instances.ai.state)}</p>
          <p className="text-xs text-text-muted">{data.instances.ai.name ?? 'não configurado'}</p>
          {data.instances.ai.error && (
            <p className="text-xs text-danger">{data.instances.ai.error}</p>
          )}
          <p className="text-xs text-text-muted mt-2">Salões com IA ligada: {data.counts.shopsWithAiEnabled}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-xs font-bold uppercase text-text-muted">Assistente do dono</p>
          <p className="text-lg font-bold mt-1">{pieceStatus(data.instances.platform.state)}</p>
          <p className="text-xs text-text-muted">{data.instances.platform.name ?? 'não configurado'}</p>
          {data.instances.platform.error && (
            <p className="text-xs text-danger">{data.instances.platform.error}</p>
          )}
          <p className="text-xs text-text-muted mt-2">Salões com assistente ligado: {data.counts.shopsWithOwnerBotEnabled}</p>
          <PlatformConnect connected={data.instances.platform.state === 'open'} onChange={load} />
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl p-4 space-y-3">
        <h2 className="font-bold">Chaves globais</h2>
        <div className="flex items-center justify-between">
          <span>IA globalmente ligada</span>
          <button
            className={`px-3 py-1 rounded ${s.aiGloballyEnabled ? 'bg-success text-white' : 'bg-border'}`}
            onClick={() => requestChange({ aiGloballyEnabled: !s.aiGloballyEnabled })}
          >
            {s.aiGloballyEnabled ? 'Ligada' : 'Desligada'}
          </button>
        </div>
        <div className="flex items-center justify-between">
          <span>Assistente do dono globalmente ligado</span>
          <button
            className={`px-3 py-1 rounded ${s.ownerBotGloballyEnabled ? 'bg-success text-white' : 'bg-border'}`}
            onClick={() => requestChange({ ownerBotGloballyEnabled: !s.ownerBotGloballyEnabled })}
          >
            {s.ownerBotGloballyEnabled ? 'Ligado' : 'Desligado'}
          </button>
        </div>
        <div className="flex items-center justify-between">
          <span>Envios de mensagens</span>
          <button
            className={`px-3 py-1 rounded ${s.outboundPaused ? 'bg-danger text-white' : 'bg-border'}`}
            onClick={() => requestChange({ outboundPaused: !s.outboundPaused })}
          >
            {s.outboundPaused ? 'Pausados — liberar envios' : 'Liberados — pausar envios'}
          </button>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl p-4">
        <h2 className="font-bold mb-2">Filas</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {Object.entries(data.queues).map(([name, queue]) => (
            <div key={name} className="rounded-xl border border-border p-4">
              <h3 className="font-semibold">{name === 'whatsapp' ? 'Mensagens' : name === 'whatsapp-ai' ? 'Atendente de IA' : name === 'owner-bot' ? 'Assistente do dono' : name}</h3>
              <dl className="mt-3 space-y-2 text-sm">
                {Object.entries(queue).map(([key, value]) => (
                  <div key={key} className="flex justify-between gap-3">
                    <dt>{({ available: 'Disponibilidade', wait: 'Aguardando', active: 'Em processamento', completed: 'Concluídas', failed: 'Falhas', delayed: 'Agendadas' } as Record<string, string>)[key] ?? key}</dt>
                    <dd>{typeof value === 'boolean' ? (value ? 'Disponível' : 'Indisponível') : String(value ?? '—')}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl p-4">
        <label className="text-sm" htmlFor="whatsapp-overview-reason">Motivo (mín. 10 caracteres)</label>
        <textarea
          id="whatsapp-overview-reason"
          className="w-full border border-border rounded p-2 text-sm bg-bg mt-1"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>

      <ConfirmDialog
        open={confirmOpen}
        loading={saving}
        title="Confirmar alteração global"
        message="Esta ação afeta toda a plataforma."
        confirmLabel="Confirmar"
        cancelLabel="Cancelar"
        onConfirm={confirmChange}
        onCancel={() => { if (!saving) { setConfirmOpen(false); setPending(null); } }}
      />
    </div>
  );
};
export default WhatsAppOverviewPage;
