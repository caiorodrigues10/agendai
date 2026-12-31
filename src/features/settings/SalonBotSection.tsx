import React, { useEffect, useState } from 'react';
import { apiClient } from '../../infra/apiClient';
import { authStorage } from '../../infra/authStorage';
import { registeredPhone } from '../../utils/phoneDisplay';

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

export const SalonBotSection: React.FC<{ barbershopId: string; whatsapp?: string; whatsappConnected?: boolean | null }> = ({ barbershopId, whatsapp = '', whatsappConnected = null }) => {
  const [data, setData] = useState<SalonBot | null>(null);
  const [message, setMessage] = useState('');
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
        className="mt-1 min-h-11 w-full rounded-xl border border-border bg-bg px-3 py-2 text-text-primary"
      />
      <span className="mt-1 block text-xs font-normal text-text-muted">{hint}</span>
    </label>
  );

  const connected = whatsappConnected ?? data?.connected ?? false;
  const hasNumber = Boolean(phones.ownerPhone.trim() || phones.guestPhone.trim());

  return (
    <section className="space-y-4 rounded-xl bg-surface p-4">
      <p className="text-sm text-text-secondary">
        Autorize até dois números para consultar a agenda pelo WhatsApp do salão.
        Depois de ligar o bot, envie “menu” para o salão. Se usar o próprio número,
        envie na conversa com você mesmo.
      </p>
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
  );
};
