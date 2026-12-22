import React, { useEffect, useState } from 'react';
import { WhatsAppAiSection } from './WhatsAppAiSection';
import { apiClient } from '../../infra/apiClient';
import { authStorage } from '../../infra/authStorage';
import { SalonWhatsAppConnection } from './SalonWhatsAppConnection';

interface SalonBot {
  enabled: boolean;
  ownerPhone: string;
  guestPhone: string;
  connected: boolean;
}

const ANIMATION = `
@media (prefers-reduced-motion: no-preference) {
  .sb-msg { animation: sb-in 7s ease-out infinite both; }
  .sb-msg:nth-child(2) { animation-delay: 1.2s; }
  .sb-msg:nth-child(3) { animation-delay: 2.4s; }
}
@keyframes sb-in { 0% { opacity: 0; transform: translateY(10px) } 8%, 80% { opacity: 1; transform: none } 90%, 100% { opacity: 0 } }
`;

export const SalonBotSection: React.FC<{ barbershopId: string; whatsapp?: string }> = ({ barbershopId, whatsapp = '' }) => {
  const [live, setLive] = useState<boolean | null>(null);
  const [data, setData] = useState<SalonBot | null>(null);
  const [message, setMessage] = useState('');
  const [aiMessage, setAiMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const url = `/api/barbershops/${barbershopId}/owner-bot/salon-bot`;

  const call = async (method: 'GET' | 'PUT', body?: object) => {
    const res = await apiClient<{ data: SalonBot }>(url, method, body, authStorage.getAccessToken() || '');
    return res.data;
  };

  useEffect(() => {
    call('GET').then(setData).catch(() => setMessage('Não foi possível carregar o bot do salão.'));
  }, [barbershopId]);

  const save = async (enabled: boolean) => {
    if (!data) return;
    setSaving(true);
    setMessage('');
    try {
      setData(await call('PUT', { enabled, ownerPhone: data.ownerPhone, guestPhone: data.guestPhone || null }));
      setMessage(enabled ? 'Bot ligado. Mande "menu" para o número do salão.' : 'Bot desligado.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  const field = (key: 'ownerPhone' | 'guestPhone', label: string, hint: string) => (
    <label className="block text-sm font-semibold text-text-primary">
      {label}
      <input
        type="tel"
        inputMode="tel"
        placeholder="(11) 91234-5678"
        value={data?.[key] ?? ''}
        onChange={e => setData(current => current && { ...current, [key]: e.target.value })}
        className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-2 text-text-primary"
      />
      <span className="mt-1 block text-xs font-normal text-text-muted">{hint}</span>
    </label>
  );

  const connected = live ?? data?.connected ?? false;
  const hasNumber = Boolean(data?.ownerPhone.trim() || data?.guestPhone.trim());

  return (
    <>
    <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <style>{ANIMATION}</style>
      <div>
        <h3 className="text-lg font-bold text-text-primary">Seu número como atendente automático</h3>
        <p className="text-sm text-text-secondary">
          O WhatsApp conectado do salão passa a responder como o número do AgendaJá, só para duas pessoas.
        </p>
      </div>
      <div aria-hidden="true" className="flex min-h-[10rem] max-w-xs flex-col gap-2 rounded-2xl bg-bg p-3 text-sm">
        <p className="sb-msg self-end rounded-2xl bg-accent px-3 py-2 text-accent-fg">menu</p>
        <p className="sb-msg self-start rounded-2xl bg-surface px-3 py-2 text-text-primary">Olá! Posso mostrar a agenda ou marcar um horário.</p>
        <p className="sb-msg self-end rounded-2xl bg-accent px-3 py-2 text-accent-fg">agenda de hoje</p>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-text-secondary">
        <li>Conecte o WhatsApp do salão (QR Code ou código), logo abaixo.</li>
        <li>Cadastre ao menos um número: o do dono ou o de outra pessoa.</li>
        <li>Ligue o bot e, do número cadastrado, mande "menu" para o salão.</li>
      </ol>
      <p className="text-xs text-text-muted">
        O dono pode usar o próprio número conectado: é só escrever "menu" na conversa consigo mesmo.
        Os clientes continuam sendo atendidos como antes.
      </p>
      <SalonWhatsAppConnection barbershopId={barbershopId} whatsapp={whatsapp} embedded onConnectedChange={setLive} />
      {data && (
        <>
          {field('ownerPhone', 'Número do dono', 'Acesso completo, como no bot do AgendaJá.')}
          {field('guestPhone', 'Mais um número (não é dono)', 'Opcional. Só vê e marca a agenda.')}
          {!connected && <p className="text-sm text-text-secondary">Conecte o WhatsApp do salão para ligar o bot.</p>}
          {!hasNumber && <p className="text-sm text-text-secondary">Informe ao menos um número para ligar o bot.</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving || !hasNumber || !connected}
              onClick={() => save(true)}
              className="rounded-xl bg-accent px-4 py-2 font-bold text-accent-fg disabled:opacity-50"
            >
              {data.enabled ? 'Salvar números' : 'Ligar bot'}
            </button>
            {data.enabled && (
              <button type="button" disabled={saving} onClick={() => save(false)} className="rounded-xl border border-border px-4 py-2 font-bold text-text-primary">
                Desligar bot
              </button>
            )}
          </div>
        </>
      )}
      <p role="status" className="text-sm text-text-primary">{message}</p>
    </section>
    <WhatsAppAiSection barbershopId={barbershopId} onNotify={text => setAiMessage(text)} />
    <p role="status" className="text-sm text-text-primary">{aiMessage}</p>
    </>
  );
};
