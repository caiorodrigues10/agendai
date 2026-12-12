import React, { useEffect, useState } from 'react';
import { LuBell, LuBellOff, LuLoaderCircle, LuSend } from 'react-icons/lu';
import { notificationsApi } from '../../infra/notificationsApi';

function base64ToBytes(value: string) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const raw = atob((value + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, character => character.charCodeAt(0));
}

export const PushNotificationsPanel: React.FC<{ onNotify: (message: string, type: 'success' | 'error') => void }> = ({ onNotify }) => {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void navigator.serviceWorker?.ready.then(async registration => {
      const subscription = await registration.pushManager.getSubscription();
      if (active) { setSupported('Notification' in window && 'PushManager' in window); setEnabled(Boolean(subscription)); }
    });
    return () => { active = false; };
  }, []);
  const toggle = async () => {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      if (enabled) {
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) { await notificationsApi.removePushSubscription(subscription.endpoint); await subscription.unsubscribe(); }
        setEnabled(false); onNotify('Notificações push desativadas neste dispositivo.', 'success'); return;
      }
      if (await Notification.requestPermission() !== 'granted') throw new Error('Permissão de notificação não concedida.');
      const publicKey = await notificationsApi.getPushPublicKey();
      if (!publicKey) throw new Error('Push ainda não está configurado no servidor.');
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey) });
      await notificationsApi.savePushSubscription(subscription); setEnabled(true);
      onNotify('Notificações push ativadas neste dispositivo.', 'success');
    } catch (error) { onNotify(error instanceof Error ? error.message : 'Não foi possível ativar as notificações.', 'error'); }
    finally { setBusy(false); }
  };
  const test = async () => { setBusy(true); try { await notificationsApi.sendPushTest(); onNotify('Notificação de teste enviada.', 'success'); } catch { onNotify('Não foi possível enviar a notificação de teste.', 'error'); } finally { setBusy(false); } };
  return <section className="space-y-3 rounded-2xl border border-border bg-surface p-4">
    <div className="flex items-start gap-3">{enabled ? <LuBell className="mt-0.5 text-accent" size={20} /> : <LuBellOff className="mt-0.5 text-text-muted" size={20} />}<div className="min-w-0 flex-1"><h3 className="font-bold text-text-primary">Notificações no dispositivo</h3><p className="text-sm text-text-secondary">Receba novos agendamentos, remarcações e cancelamentos mesmo com o PWA fechado.</p></div></div>
    {!supported && <p className="text-sm text-text-secondary">Instale o Agenda Já como aplicativo para ativar notificações neste dispositivo.</p>}
    {supported && <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void toggle()} className="min-h-11 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg disabled:opacity-50">{busy ? <LuLoaderCircle className="animate-spin" /> : enabled ? 'Desativar neste dispositivo' : 'Ativar notificações'}</button>{enabled && <button type="button" disabled={busy} onClick={() => void test()} className="min-h-11 rounded-xl border border-border px-4 text-sm font-bold text-text-primary"><LuSend className="mr-2 inline" size={16} />Enviar teste</button>}</div>}
  </section>;
};
