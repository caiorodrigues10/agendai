import { useCallback, useEffect, useState } from 'react';
import { notificationsApi } from '../../infra/notificationsApi';

export type PushStatus =
  /** Ainda verificando o aparelho. */
  | 'loading'
  /** iPhone/iPad com o app aberto no Safari: o push só existe no app instalado (iOS 16.4+). */
  | 'ios-needs-install'
  /** Navegador sem Service Worker/Push/Notification. */
  | 'unsupported'
  /** O usuário bloqueou notificações nas configurações do navegador/sistema. */
  | 'denied'
  | 'off'
  | 'on';

function base64ToBytes(value: string) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const raw = atob((value + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

function isIos() {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function hasPushApis() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

async function readyRegistration(timeoutMs = 4000): Promise<ServiceWorkerRegistration | null> {
  // `ready` nunca resolve quando não há SW (ex.: `npm run dev`); não deixa a tela em "loading".
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
  ]);
}

export function usePushSubscription() {
  const [status, setStatus] = useState<PushStatus>('loading');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const set = (next: PushStatus) => active && setStatus(next);

    (async () => {
      if (!hasPushApis()) {
        set(isIos() && !isStandalone() ? 'ios-needs-install' : 'unsupported');
        return;
      }
      if (Notification.permission === 'denied') return set('denied');
      const registration = await readyRegistration();
      if (!registration) return set('unsupported');
      const subscription = await registration.pushManager.getSubscription();
      if (!subscription || Notification.permission !== 'granted') return set('off');
      set('on');
      // Re-sincroniza com o servidor: cobre troca de conta/salão, banco limpo e
      // assinatura renovada pelo navegador (o upsert é idempotente).
      void notificationsApi.savePushSubscription(subscription).catch(() => undefined);
    })().catch(() => set('unsupported'));

    return () => {
      active = false;
    };
  }, []);

  /** Deve ser chamado direto de um clique: o iOS exige gesto do usuário para pedir permissão. */
  const enable = useCallback(async () => {
    setBusy(true);
    try {
      // Pede a permissão ANTES de qualquer `await` de outra natureza (gesto do usuário).
      const permission = await Notification.requestPermission();
      if (permission === 'denied') {
        setStatus('denied');
        throw new Error('Notificações bloqueadas. Libere nas configurações do navegador ou do aparelho.');
      }
      if (permission !== 'granted') throw new Error('Permissão de notificação não concedida.');

      const registration = await readyRegistration(8000);
      if (!registration) throw new Error('O aplicativo ainda não está pronto para notificações. Recarregue e tente novamente.');
      const publicKey = await notificationsApi.getPushPublicKey();
      if (!publicKey) throw new Error('Push ainda não está configurado no servidor.');

      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: base64ToBytes(publicKey),
        }));
      await notificationsApi.savePushSubscription(subscription);
      setStatus('on');
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const registration = await readyRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await notificationsApi.removePushSubscription(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setStatus('off');
    } finally {
      setBusy(false);
    }
  }, []);

  return { status, busy, enable, disable };
}