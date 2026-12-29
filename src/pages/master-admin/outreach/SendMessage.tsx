import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type OutreachSettings } from '../../../infra/adminOutreachApi';
import { isValidPhone } from './phone';
import { READY_MESSAGE } from './readyMessage';
import { SendHistory } from './SendHistory';
import { card, input, primary, secondary, type TabProps } from './shared';
import { useCategories } from './useCategories';
import { useDelivery, type Notice } from './useDelivery';

const FOLLOW_UP = 'Que bom! 😊 Olha mais um pouco do AgendaJá. O primeiro mês é grátis, depois é só R$ 15 por mês:\nhttps://agendaja.dev.br/';
const TONES: Record<Notice['tone'], string> = { wait: 'border-border', ok: 'border-accent bg-accent/10', warn: 'border-warning text-warning', bad: 'border-danger text-danger' };

/** Prévia: primeira opção de cada {a|b} e o nome, se houver. */
const preview = (text: string, name: string) => {
  const first = name.trim().split(/\s+/)[0] ?? '';
  return (first ? text.replace(/\{\{\s*nome\s*\}\}/gi, first) : text.replace(/[ \t]*\{\{\s*nome\s*\}\}/gi, ''))
    .replace(/\{\{\s*link\s*\}\}/gi, 'https://agendaja.dev.br/')
    .replace(/\{([^{}|]+)\|[^{}]*\}/g, '$1');
};

export function SendMessage({ busy, ask }: Pick<TabProps, 'busy' | 'ask'>) {
  const { list, active, channel } = useCategories();
  const [chosen, setChosen] = useState('');
  const category = channel || chosen || active.id || 'global';
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [force, setForce] = useState(false);
  const [recent, setRecent] = useState(false);
  const [sending, setSending] = useState(false);
  const [loaded, setLoaded] = useState<{ category: string; settings: OutreachSettings } | null>(null);
  const { notice, follow, fail } = useDelivery();

  useEffect(() => {
    let current = true;
    const read = () => { api.settings(category).then((settings) => { if (current) setLoaded({ category, settings }); }).catch(() => undefined); };
    read();
    // A prévia acompanha o que for salvo na aba Mensagens, sem recarregar a página.
    window.addEventListener('outreach:settings-saved', read);
    return () => { current = false; window.removeEventListener('outreach:settings-saved', read); };
  }, [category]);

  const settings = loaded?.category === category ? loaded.settings : null;
  const message = settings?.firstMessage || READY_MESSAGE;
  const disabled = busy || sending || !settings || !isValidPhone(phone);

  const dispatch = async (task: () => Promise<{ providerId: string | null }>) => {
    setSending(true);
    try {
      const { providerId } = await task();
      if (providerId) void follow(providerId, category);
      else fail('Sem confirmação. Confira no WhatsApp.');
    } catch (e) {
      const text = e instanceof Error ? e.message : 'Não foi possível enviar.';
      if (text.includes('já recebeu')) setRecent(true);
      fail(text);
    } finally {
      setSending(false);
    }
  };
  // Lê as mensagens de novo na hora do envio, para pegar o que acabou de ser salvo.
  const latest = () => api.settings(category);
  const test = (kind: 'first' | 'followUp') => dispatch(async () => {
    const s = await latest();
    return api.test(phone, kind, kind === 'first' ? s.firstMessage || READY_MESSAGE : s.followUpMessage || FOLLOW_UP, category);
  });
  const send = () => ask({
    title: 'Enviar mensagem?',
    message: `A mensagem de ${list.find((c) => c.id === category)?.name ?? category} será enviada para ${phone}.`,
    run: async () => { void dispatch(async () => api.send({ phone, name: name.trim(), category, message: (await latest()).firstMessage || READY_MESSAGE, force })); },
  });

  return (
    <section className={card}>
      <h2 className="text-lg font-bold">Enviar mensagem</h2>
      {!channel && (
        <label className="block text-sm">Categoria
          <select className={input} value={category} onChange={(e) => { setChosen(e.target.value); setRecent(false); setForce(false); }}>
            {list.map((c) => <option key={c.id} value={c.id}>{c.name}{c.ownNumber ? ' (número próprio)' : ''}</option>)}
          </select>
        </label>
      )}
      <input className={input} inputMode="tel" aria-label="Número do WhatsApp" placeholder="(11) 91234-5678" value={phone} onChange={(e) => { setPhone(e.target.value); setRecent(false); setForce(false); }} />
      <input className={input} aria-label="Nome (opcional)" placeholder="Nome (opcional)" maxLength={160} value={name} onChange={(e) => setName(e.target.value)} />
      {settings && (
        <div className="space-y-2 rounded-xl bg-surface-2 p-3 text-sm">
          {settings.secondImage && <img src={settings.secondImage} alt="Segunda foto que vai junto" className="h-24 w-24 rounded-lg object-cover" />}
          {settings.firstImage && <img src={settings.firstImage} alt="Foto que vai junto" className="h-24 w-24 rounded-lg object-cover" />}
          <p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words">{preview(message, name)}</p>
        </div>
      )}
      {recent && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} />
          Enviar mesmo assim
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} disabled={disabled} onClick={send}>{sending ? 'Enviando…' : 'Enviar mensagem'}</button>
        <button type="button" className={secondary} disabled={disabled} onClick={() => void test('first')}>Testar</button>
        <button type="button" className={secondary} disabled={disabled} onClick={() => void test('followUp')}>Testar resposta de interesse</button>
      </div>
      {notice && <p role="status" className={`rounded-xl border p-3 text-sm font-bold ${TONES[notice.tone]}`}>{notice.text}</p>}
      <p className="text-xs text-text-muted">Enviar salva o contato. Testar não salva o contato. O envio manual não tem limite diário, mas entra na contagem do dia da categoria. A entrega acompanhada é a da primeira parte da mensagem.</p>
      <SendHistory channel={channel} refresh={`${sending}|${notice?.text ?? ''}`} />
    </section>
  );
}
