import React, { useState } from 'react';
import {
  LuDoorClosed as DoorClosed,
  LuDoorOpen as DoorOpen,
  LuRotateCcw as RotateCcw,
  LuBan as Ban,
  LuListChecks as ListChecks,
  LuClock as Clock,
} from 'react-icons/lu';
import { useBarbershop } from '../../contexts/BarbershopContext';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { getErrorMessage } from '../../utils/errorMessage';
import { supportsQueue } from '../../utils/operationMode';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import type { ManualShopStatus, OpeningMode } from '../../types';

function statusCopy(open: boolean, reason?: string, queueClosed?: boolean) {
  if (queueClosed && open) return { title: 'Aberto · fila encerrada', detail: 'Ninguém mais entra na fila hoje. Quem já está continua sendo atendido.' };
  if (open) return { title: 'Aberto agora', detail: reason === 'MANUAL_OPEN' ? 'Aberto manualmente até o fim do dia.' : 'Seguindo o horário da agenda.' };
  if (reason === 'MANUAL_MODE_NOT_OPENED') return { title: 'Fechado', detail: 'Modo somente manual: o salão só abre quando você apertar “Abrir salão”.' };
  if (reason === 'MANUAL_CLOSED') return { title: 'Fechado agora', detail: 'Permanece fechado até você reabrir.' };
  if (reason === 'EXCEPTION') return { title: 'Fechado hoje', detail: 'Data de fechamento no calendário.' };
  return { title: 'Fechado agora', detail: 'Fora do horário de funcionamento.' };
}

interface ShopFloorControlsProps {
  variant?: 'full' | 'compact';
  onNotify?: (message: string, type: 'success' | 'error') => void;
}

export const ShopFloorControls: React.FC<ShopFloorControlsProps> = ({
  variant = 'full',
  onNotify,
}) => {
  const { barbershopId } = useBarbershopFilters();
  const {
    settings,
    isShopOpen,
    isQueueClosed,
    setManualStatus,
    setQueueClosed,
    setOpeningMode,
  } = useBarbershop();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'open' | 'close' | 'auto' | 'queue' | null>(null);

  if (!barbershopId || !settings) return null;

  const open = isShopOpen();
  const queueClosed = isQueueClosed();
  const copy = statusCopy(open, settings.openState?.reason, queueClosed);
  const openingMode: OpeningMode = settings.openingMode ?? 'SCHEDULE';
  const manualStatus: ManualShopStatus = settings.manualStatus ?? 'AUTO';

  const run = async (key: string, action: () => Promise<void>, ok: string) => {
    setBusy(key);
    setConfirm(null);
    try {
      await action();
      onNotify?.(ok, 'success');
    } catch (err) {
      onNotify?.(getErrorMessage(err, 'Não foi possível atualizar o status do salão.'), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-border/80 bg-surface shadow-sm">
      <div className={`border-b border-border/70 px-5 py-5 ${open ? 'bg-success/[0.04]' : 'bg-danger/[0.04]'}`}>
        <div className="flex items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-[10px] font-black uppercase tracking-[0.18em] text-text-muted">Status do salão · agora</p>
          <h3 aria-live="polite" className={`text-lg font-bold ${open ? 'text-success' : 'text-danger'}`}>{copy.title}</h3>
          <p className="text-sm leading-relaxed text-text-secondary mt-1">{copy.detail}</p>
        </div>
        <span
          className={`shrink-0 text-2xs px-2.5 py-1 rounded-full font-bold uppercase tracking-wide border ${
            open ? 'bg-success/10 text-success border-success/30' : 'bg-danger/10 text-danger border-danger/30'
          }`}
        >
          {open ? 'Aberto' : 'Fechado'}
        </span>
        </div>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={
          confirm === 'open' ? 'Abrir salão?'
            : confirm === 'close' ? 'Fechar salão?'
              : confirm === 'auto' ? 'Voltar ao automático?'
                : queueClosed ? 'Reabrir fila?' : 'Encerrar fila?'
        }
        message={
          confirm === 'open' ? 'Clientes poderão entrar na fila.'
            : confirm === 'close' ? 'A fila pública e o status de hoje ficam bloqueados.'
              : confirm === 'auto' ? 'O horário da agenda volta a valer.'
                : queueClosed
                  ? 'Novos clientes poderão entrar na fila.'
                  : 'Quem já está continua; agendamentos seguem valendo.'
        }
        variant={confirm === 'close' ? 'danger' : 'default'}
        confirmLabel={
          confirm === 'open' ? 'Abrir'
            : confirm === 'close' ? 'Fechar'
              : confirm === 'auto' ? 'Voltar'
                : queueClosed ? 'Reabrir' : 'Encerrar'
        }
        loading={Boolean(busy)}
        onConfirm={() => {
          if (confirm === 'open') void run('open', () => setManualStatus('OPEN'), 'Salão aberto.');
          if (confirm === 'close') void run('close', () => setManualStatus('CLOSED'), 'Salão fechado.');
          if (confirm === 'auto') void run('auto', () => setManualStatus('AUTO'), 'Voltando ao horário automático.');
          if (confirm === 'queue') {
            void run(
              'queue',
              () => setQueueClosed(!queueClosed),
              queueClosed ? 'Fila reaberta.' : 'Fila encerrada por hoje.'
            );
          }
        }}
        onCancel={() => setConfirm(null)}
      />

      <div className="px-5 py-4">
      <p className="mb-2 text-[10px] font-black uppercase tracking-[0.16em] text-text-muted">Ações de hoje</p>
      <div className="flex flex-wrap gap-2">
        {open ? (
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => setConfirm('close')}
            className="inline-flex min-h-11 items-center gap-2 px-3 py-2 rounded-lg border border-danger/40 text-danger text-sm font-bold hover:bg-danger/10"
          >
            <DoorClosed size={16} /> Fechar salão agora
          </button>
        ) : (
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => setConfirm('open')}
            className="inline-flex min-h-11 items-center gap-2 px-3 py-2 rounded-lg bg-accent text-accent-fg text-sm font-bold"
          >
            <DoorOpen size={16} /> Abrir salão agora
          </button>
        )}
        {manualStatus !== 'AUTO' && (
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => setConfirm('auto')}
            className="inline-flex min-h-11 items-center gap-2 px-3 py-2 rounded-lg border border-border text-text-secondary text-sm font-bold hover:bg-surface-2"
          >
            <RotateCcw size={16} /> Voltar ao automático
          </button>
        )}
        {supportsQueue(settings.operationMode) && (
          <button
            type="button"
            disabled={Boolean(busy) || !open}
            onClick={() => setConfirm('queue')}
            className="inline-flex min-h-11 items-center gap-2 px-3 py-2 rounded-lg border border-border text-text-secondary text-sm font-bold hover:bg-surface-2 disabled:opacity-50"
          >
            {queueClosed ? <ListChecks size={16} /> : <Ban size={16} />}
            {queueClosed ? 'Reabrir fila' : 'Fechar fila'}
          </button>
        )}
      </div>
      </div>

      {variant === 'full' && (
        <div className="border-t border-border/70 px-5 py-5">
          <div className="mb-3 flex items-start justify-between gap-3">
          <div>
          <h4 className="flex items-center gap-2 text-sm font-bold text-text-primary">
            <Clock size={14} className="text-accent" /> Como o salão abre
          </h4>
          <p className="text-sm text-text-secondary mb-3">
            No modo automático, a agenda semanal abre sozinha. No modo manual, só abre quando você apertar o botão.
          </p>
          </div>
          <span className="shrink-0 rounded-full bg-accent/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-accent">Regra padrão</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                {
                  value: 'SCHEDULE' as const,
                  title: 'Automático pelo horário',
                  description: 'Abre e fecha conforme a agenda semanal.',
                },
                {
                  value: 'MANUAL' as const,
                  title: 'Somente quando eu abrir',
                  description: 'Nunca abre sozinho. Evita fila antes de você chegar.',
                },
              ] as const
            ).map(opt => {
              const active = openingMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={Boolean(busy) || active}
                  onClick={() =>
                    void run('mode', () => setOpeningMode(opt.value), 'Modo de abertura atualizado.')
                  }
                  className={`text-left rounded-xl border-2 p-3 transition-all ${
                    active ? 'border-accent bg-accent/10' : 'border-border bg-bg hover:border-accent/40'
                  }`}
                >
                  <span className="block text-sm font-bold text-text-primary">{opt.title}</span>
                  <span className="block text-2xs text-text-muted mt-1">{opt.description}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
