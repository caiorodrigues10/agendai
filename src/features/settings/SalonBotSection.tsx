import React, { useEffect, useState } from 'react';
import { WhatsAppAiSection } from './WhatsAppAiSection';
import { apiClient } from '../../infra/apiClient';
import { authStorage } from '../../infra/authStorage';
import { registeredPhone } from '../../utils/phoneDisplay';
import { SalonWhatsAppConnection } from './SalonWhatsAppConnection';

interface SalonBot {
  enabled: boolean;
  ownerPhone: string;
  guestPhone: string;
  connected: boolean;
}

async function requestSalonBot(barbershopId: string, method: 'GET' | 'PUT', body?: object) {
  const res = await apiClient<{ data: SalonBot }>(
    `/api/barbershops/${barbershopId}/owner-bot/salon-bot`,
    method,
    body,
    authStorage.getAccessToken() || ''
  );
  return res.data;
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
  const [draft, setDraft] = useState<Partial<Pick<SalonBot, 'ownerPhone' | 'guestPhone'>>>({});
  const [confirmedPhone, setConfirmedPhone] = useState('');

  useEffect(() => {
    let active = true;
    requestSalonBot(barbershopId, 'GET')
      .then(next => {
        if (active) setData(next);
      })
      .catch(() => {
        if (active) setMessage('Não foi possível carregar o bot do salão.');
      });
    return () => { active = false; };
  }, [barbershopId]);

  // Um bot configurado apenas para um convidado deve continuar sem dono.
  const firstSetup = data && !data.enabled && !data.ownerPhone && !data.guestPhone;
  const suggestedOwner = firstSetup ? registeredPhone(whatsapp) : '';
  const phones = {
    ownerPhone: draft.ownerPhone ?? (suggestedOwner || data?.ownerPhone || ''),
    guestPhone: draft.guestPhone ?? data?.guestPhone ?? '',
  };
  const usesShopPhone = Boolean(suggestedOwner && registeredPhone(phones.ownerPhone) === suggestedOwner);
  const needsConfirmation = usesShopPhone && confirmedPhone !== suggestedOwner;

  const save = async (enabled: boolean) => {
    if (!data || (enabled && needsConfirmation)) return;
    setSaving(true);
    setMessage('');
    try {
      const saved = await requestSalonBot(barbershopId, 'PUT', {
        enabled,
        ownerPhone: phones.ownerPhone.replace(/\D/g, ''),
        guestPhone: phones.guestPhone.replace(/\D/g, '') || null,
      });
      setData(saved);
      setDraft({});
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
        value={draft[key] ?? (registeredPhone(phones[key]) || phones[key])}
        disabled={saving}
        onChange={e => {
          if (key === 'ownerPhone') setConfirmedPhone('');
          setDraft({ ...draft, [key]: e.target.value });
        }}
        className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-2 text-text-primary"
      />
      <span className="mt-1 block text-xs font-normal text-text-muted">{hint}</span>
    </label>
  );

  const connected = live ?? data?.connected ?? false;
  const hasNumber = Boolean(phones.ownerPhone.trim() || phones.guestPhone.trim());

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
          {field('ownerPhone', 'Número do dono', usesShopPhone
            ? 'Este é o WhatsApp do cadastro. Se for compartilhado, use seu número pessoal ou apague para liberar só o convidado.'
            : 'Acesso completo, como no bot do AgendaJá.')}
          {usesShopPhone && (
            <label className="flex min-h-11 items-center gap-3 text-sm text-text-primary">
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0 accent-accent"
                checked={!needsConfirmation}
                disabled={saving}
                onChange={e => setConfirmedPhone(e.target.checked ? suggestedOwner : '')}
              />
              Confirmo que {suggestedOwner} é meu e autorizo o acesso de dono pelo bot.
            </label>
          )}
          {field('guestPhone', 'Mais um número (não é dono)', 'Opcional. Só vê e marca a agenda.')}
          {!connected && <p className="text-sm text-text-secondary">Conecte o WhatsApp do salão para ligar o bot.</p>}
          {!hasNumber && <p className="text-sm text-text-secondary">Informe ao menos um número para ligar o bot.</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving || !hasNumber || !connected || needsConfirmation}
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
