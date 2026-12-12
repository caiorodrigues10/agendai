import { useEffect, useState } from 'react';
import { LuBell, LuBellOff, LuSend } from 'react-icons/lu';
import { Button } from '../../components/ui/Button';
import {
  disablePush,
  enablePush,
  getPushDeviceStatus,
  PushDeviceError,
  testPush,
  type PushDeviceStatus,
} from '../../infra/pushDevice';

interface PushNotificationsPanelProps {
  onNotify: (message: string, type: 'success' | 'error') => void;
}

const actions = {
  enable: { run: enablePush, success: 'Notificações push ativadas neste dispositivo.' },
  disable: { run: disablePush, success: 'Notificações push desativadas neste dispositivo.' },
  test: { run: testPush, success: 'Notificação de teste enviada.' },
};

type PushAction = keyof typeof actions;

export function PushNotificationsPanel({ onNotify }: PushNotificationsPanelProps) {
  const [status, setStatus] = useState<PushDeviceStatus | 'loading'>('loading');
  const [pending, setPending] = useState<PushAction | null>(null);
  const enabled = status === 'enabled';
  const Bell = enabled ? LuBell : LuBellOff;

  useEffect(() => {
    if (pending) return;
    let active = true;
    const refresh = async () => {
      const current = await getPushDeviceStatus();
      if (active) setStatus(current);
    };
    void refresh();
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
    };
  }, [pending]);

  const perform = async (action: PushAction) => {
    setPending(action);
    try {
      await actions[action].run();
      onNotify(actions[action].success, 'success');
    } catch (error) {
      onNotify(
        error instanceof PushDeviceError
          ? error.message
          : 'Não foi possível concluir a operação. Verifique sua conexão e tente novamente.',
        'error'
      );
    } finally {
      setPending(null);
    }
  };

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        <Bell
          aria-hidden="true"
          className={`mt-0.5 shrink-0 ${enabled ? 'text-accent' : 'text-text-muted'}`}
          size={20}
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-text-primary">Notificações no dispositivo</h3>
          <p className="text-sm text-text-secondary">
            Receba novos agendamentos, remarcações e cancelamentos mesmo com o aplicativo fechado.
          </p>
        </div>
      </div>
      {status === 'loading' && (
        <p role="status" className="text-sm text-text-secondary">
          Verificando dispositivo…
        </p>
      )}
      {status === 'unsupported' && (
        <p className="text-sm text-text-secondary">
          Instale o Agenda Já como aplicativo ou use um navegador compatível com notificações.
        </p>
      )}
      {status === 'blocked' && (
        <p className="text-sm text-text-secondary">
          As notificações estão bloqueadas. Libere a permissão nas configurações do navegador ou do
          aparelho.
        </p>
      )}
      {status === 'unavailable' && (
        <>
          <p className="text-sm text-text-secondary">
            Não foi possível verificar as notificações neste dispositivo.
          </p>
          <Button variant="secondary" onClick={async () => setStatus(await getPushDeviceStatus())}>
            Tentar novamente
          </Button>
        </>
      )}
      {(enabled || status === 'disabled') && (
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={Boolean(pending)}
            loading={pending === 'enable' || pending === 'disable'}
            onClick={() => void perform(enabled ? 'disable' : 'enable')}
          >
            {enabled ? 'Desativar neste dispositivo' : 'Ativar notificações'}
          </Button>
          {enabled && (
            <Button
              variant="secondary"
              disabled={Boolean(pending)}
              loading={pending === 'test'}
              onClick={() => void perform('test')}
            >
              <LuSend aria-hidden="true" size={16} />
              Enviar teste
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
