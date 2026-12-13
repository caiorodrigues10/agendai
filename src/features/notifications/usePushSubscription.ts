import { useEffect, useState } from 'react';
import {
  disablePush,
  enablePush,
  getPushDeviceStatus,
  PushDeviceError,
  testPush,
  type PushDeviceStatus,
} from '../../infra/pushDevice';

export type PushStatus = PushDeviceStatus | 'loading';

const actions = {
  enable: { run: enablePush, success: 'Notificações push ativadas neste dispositivo.' },
  disable: { run: disablePush, success: 'Notificações push desativadas neste dispositivo.' },
  test: { run: testPush, success: 'Notificação de teste enviada.' },
};

type PushAction = keyof typeof actions;

export function usePushSubscription(
  onNotify: (message: string, type: 'success' | 'error') => void
) {
  const [status, setStatus] = useState<PushStatus>('loading');
  const [pending, setPending] = useState<PushAction | null>(null);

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

  const retry = async () => {
    setStatus('loading');
    setStatus(await getPushDeviceStatus());
  };

  return { status, pending, perform, retry };
}
