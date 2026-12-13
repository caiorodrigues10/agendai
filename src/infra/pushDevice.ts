import { authStorage } from './authStorage';
import { notificationsApi } from './notificationsApi';

export type PushDeviceStatus =
  | 'ios-needs-install'
  | 'unsupported'
  | 'blocked'
  | 'unavailable'
  | 'enabled'
  | 'disabled';

export class PushDeviceError extends Error {}

function applicationServerKey(value: string) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const raw = atob((value + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, character => character.charCodeAt(0));
}

async function getManager() {
  const registration = await navigator.serviceWorker?.getRegistration();
  if (!registration?.active || !registration.pushManager) {
    throw new PushDeviceError('O aplicativo ainda não está pronto para receber notificações.');
  }
  return registration.pushManager;
}

function isIos() {
  const ua = navigator.userAgent ?? '';
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export async function getPushDeviceStatus(): Promise<PushDeviceStatus> {
  if (
    !navigator.serviceWorker ||
    typeof Notification === 'undefined' ||
    typeof PushManager === 'undefined'
  ) {
    return isIos() && !isStandalone() ? 'ios-needs-install' : 'unsupported';
  }
  if (Notification.permission === 'denied') return 'blocked';
  try {
    const manager = await getManager();
    const subscription = await manager.getSubscription();
    if (!subscription || Notification.permission !== 'granted') return 'disabled';
    return (await notificationsApi.isPushSubscriptionEnabled(subscription.endpoint))
      ? 'enabled'
      : 'disabled';
  } catch {
    return 'unavailable';
  }
}

export async function enablePush() {
  const revision = authStorage.getRevision();
  // Alguns navegadores exigem o pedido diretamente no gesto do usuário.
  const permission =
    Notification.permission === 'default'
      ? await Notification.requestPermission()
      : Notification.permission;
  if (permission !== 'granted') {
    throw new PushDeviceError('Permissão de notificação não concedida.');
  }

  const manager = await getManager();
  const publicKey = await notificationsApi.getPushPublicKey();
  if (!publicKey)
    throw new PushDeviceError('As notificações ainda não foram configuradas no servidor.');
  const previous = await manager.getSubscription();
  const subscription =
    previous ??
    (await manager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey(publicKey),
    }));
  try {
    const { keys } = subscription.toJSON();
    if (!keys?.p256dh || !keys.auth || revision !== authStorage.getRevision()) {
      throw new PushDeviceError('Não foi possível vincular este dispositivo à conta.');
    }
    await notificationsApi.savePushSubscription({
      endpoint: subscription.endpoint,
      keys: { p256dh: keys.p256dh, auth: keys.auth },
      userAgent: navigator.userAgent.slice(0, 500),
    });
  } catch (error) {
    if (!previous) await subscription.unsubscribe();
    throw error;
  }
}

async function revoke(subscription: PushSubscription, logoutToken?: string) {
  // A revogação local deve acontecer mesmo se o servidor estiver indisponível.
  const [local, remote] = await Promise.allSettled([
    subscription.unsubscribe(),
    notificationsApi.removePushSubscription(subscription.endpoint, logoutToken),
  ]);
  if (local.status === 'rejected' || !local.value) {
    throw new PushDeviceError(
      'Não foi possível desativar as notificações no navegador. Tente novamente.'
    );
  }
  if (remote.status === 'rejected') {
    throw new PushDeviceError(
      'Notificações desativadas no aparelho. O servidor não confirmou a remoção.'
    );
  }
}

export async function disablePush() {
  const manager = await getManager();
  const subscription = await manager.getSubscription();
  if (subscription) await revoke(subscription);
}

/** Só revoga após confirmar a troca de vínculo. Uma falha de rede mantém a assinatura. */
export async function verifyDeviceAccount(isOwner: boolean, signal: AbortSignal) {
  const revision = authStorage.getRevision();
  const isCurrent = () => !signal.aborted && revision === authStorage.getRevision();
  const registration = await navigator.serviceWorker?.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription || !isCurrent()) return;
  const enabled = isOwner && await notificationsApi.isPushSubscriptionEnabled(subscription.endpoint);
  if (!enabled && isCurrent()) await subscription.unsubscribe();
}

export async function disconnectPushOnLogout(token: string | null) {
  const registration = await navigator.serviceWorker?.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return;
  if (token) await revoke(subscription, token);
  else await subscription.unsubscribe();
}

export async function testPush() {
  const manager = await getManager();
  const subscription = await manager.getSubscription();
  if (!subscription || Notification.permission !== 'granted') {
    throw new PushDeviceError('Ative as notificações neste dispositivo antes de enviar um teste.');
  }
  const { sent, skipped } = await notificationsApi.sendPushTest(subscription.endpoint);
  if (skipped !== false || !(sent > 0)) {
    throw new PushDeviceError(
      'O teste não foi enviado. Desative e reative as notificações neste dispositivo.'
    );
  }
}
