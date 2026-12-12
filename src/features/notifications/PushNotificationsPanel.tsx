import React, { useState } from 'react';
import { LuBell, LuBellOff, LuLoaderCircle, LuSend } from 'react-icons/lu';
import { notificationsApi } from '../../infra/notificationsApi';
import { usePushSubscription, type PushStatus } from './usePushSubscription';

const HINTS: Partial<Record<PushStatus, string>> = {
  'ios-needs-install':
    'No iPhone/iPad, abra o menu Compartilhar do Safari, toque em "Adicionar à Tela de Início" e abra o Agenda Já pelo ícone. Depois volte aqui para ativar (iOS 16.4 ou superior).',
  unsupported: 'Este navegador não suporta notificações push. Instale o Agenda Já como aplicativo ou use o Chrome/Edge/Safari atualizado.',
  denied: 'As notificações estão bloqueadas para o Agenda Já. Libere nas configurações do navegador ou do aparelho e recarregue esta página.',
};

export const PushNotificationsPanel: React.FC<{ onNotify: (message: string, type: 'success' | 'error') => void }> = ({ onNotify }) => {
  const { status, busy, enable, disable } = usePushSubscription();
  const [testing, setTesting] = useState(false);
  const enabled = status === 'on';
  const canToggle = status === 'on' || status === 'off';

  const toggle = async () => {
    try {
      if (enabled) {
        await disable();
        onNotify('Notificações push desativadas neste dispositivo.', 'success');
      } else {
        await enable();
        onNotify('Notificações push ativadas neste dispositivo.', 'success');
      }
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Não foi possível alterar as notificações.', 'error');
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      await notificationsApi.sendPushTest();
      onNotify('Notificação de teste enviada.', 'success');
    } catch {
      onNotify('Não foi possível enviar a notificação de teste.', 'error');
    } finally {
      setTesting(false);
    }
  };

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        {enabled ? <LuBell className="mt-0.5 text-accent" size={20} /> : <LuBellOff className="mt-0.5 text-text-muted" size={20} />}
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-text-primary">Notificações no dispositivo</h3>
          <p className="text-sm text-text-secondary">
            Receba novos agendamentos, remarcações, cancelamentos e clientes na fila mesmo com o aplicativo fechado. A ativação vale só para este aparelho.
          </p>
        </div>
      </div>
      {HINTS[status] && <p className="text-sm text-text-secondary">{HINTS[status]}</p>}
      {canToggle && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || testing}
            onClick={() => void toggle()}
            className="min-h-11 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg disabled:opacity-50"
          >
            {busy ? <LuLoaderCircle className="animate-spin" /> : enabled ? 'Desativar neste dispositivo' : 'Ativar notificações'}
          </button>
          {enabled && (
            <button
              type="button"
              disabled={busy || testing}
              onClick={() => void test()}
              className="min-h-11 rounded-xl border border-border px-4 text-sm font-bold text-text-primary disabled:opacity-50"
            >
              <LuSend className="mr-2 inline" size={16} />
              Enviar teste
            </button>
          )}
        </div>
      )}
    </section>
  );
};