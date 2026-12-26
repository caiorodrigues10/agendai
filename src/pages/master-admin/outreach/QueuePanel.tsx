import React, { useCallback, useEffect, useState } from 'react';
import { adminOutreachApi as api, type OutreachQueue } from '../../../infra/adminOutreachApi';
import { READY_MESSAGE } from './readyMessage';
import { card, input, secondary, type TabProps } from './shared';

const FOLLOW_UP = 'Que bom! 😊 Olha mais um pouco do AgendaJá. O primeiro mês é grátis, depois é só R$ 15 por mês:\nhttps://agendaja.dev.br/';
const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

function countdown(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const mmss = `${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  return h ? `${h}h ${mmss}` : mmss;
}

export function QueuePanel({ canManage, busy, run, ask }: TabProps) {
  const [queue, setQueue] = useState<OutreachQueue | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [phone, setPhone] = useState('');

  const load = useCallback(() => {
    api.queue().then((q) => { setQueue(q); setFailed(false); }).catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    load();
    const refresh = window.setInterval(load, 15_000);
    const tick = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => { window.clearInterval(refresh); window.clearInterval(tick); };
  }, [load]);

  const test = (kind: 'first' | 'followUp') =>
    void run(async () => {
      const s = await api.settings();
      const message = kind === 'first'
        ? (s.overrideCampaigns && s.firstMessage) || READY_MESSAGE
        : s.followUpMessage || FOLLOW_UP;
      await api.test(phone, kind, message);
    }, 'Teste enviado.');

  const next = queue?.upcoming[0];

  return (
    <section className={card}>
      <h2 className="text-lg font-bold">Fila de envio</h2>
      {failed && <p role="alert" className="text-sm text-danger">Não foi possível atualizar a fila.</p>}
      {queue && !queue.campaign && <p className="text-sm text-text-muted">Nenhuma campanha enviando agora.</p>}
      {queue?.campaign && (
        <>
          {next && queue.nextAt ? (
            <p>Próximo envio em <strong className="text-2xl tabular-nums">{countdown(Date.parse(queue.nextAt) - now)}</strong> para {next.name || next.phone}</p>
          ) : (
            <p className="text-sm text-text-muted">{next ? 'Calculando o próximo envio…' : 'Aguardando novos contatos.'}</p>
          )}
          <p className="text-xs text-text-muted">{queue.pending} na fila{queue.reason ? `. Situação: ${queue.reason}` : ''}. Os horários são previsões.</p>
          <ul className="space-y-1 text-sm">
            {queue.upcoming.map((c) => (
              <li key={c.id} className="flex justify-between gap-3"><span>{c.name || c.phone}</span><span className="text-text-muted">{when(c.eta)}</span></li>
            ))}
          </ul>
        </>
      )}
      {queue && queue.failures.length > 0 && (
        <>
          <h3 className="text-sm font-bold">Falharam (últimos {queue.failures.length})</h3>
          <ul className="space-y-2 text-sm">
            {queue.failures.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{c.name || c.phone}<span className="block break-all text-xs text-danger">{c.error}</span></span>
                {canManage && (
                  <button type="button" className={secondary} disabled={busy} onClick={() => ask({ title: 'Tentar de novo', message: 'Confira no WhatsApp se a mensagem não chegou, para a pessoa não receber duas vezes.', run: async () => { await api.retry(c.id); load(); } })}>Tentar de novo</button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {canManage && (
        <>
          <h3 className="text-sm font-bold">Testar no seu número</h3>
          <input className={`${input} max-w-xs`} inputMode="tel" aria-label="Seu número para teste" placeholder="11912345678" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondary} disabled={busy || phone.length < 10} onClick={() => test('first')}>Enviar primeira mensagem</button>
            <button type="button" className={secondary} disabled={busy || phone.length < 10} onClick={() => test('followUp')}>Enviar resposta de interesse</button>
          </div>
          <p className="text-xs text-text-muted">Usa o que está salvo no painel.</p>
        </>
      )}
    </section>
  );
}
