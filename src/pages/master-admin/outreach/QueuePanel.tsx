import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type OutreachOverview, type OutreachQueue } from '../../../infra/adminOutreachApi';
import { isValidPhone } from './phone';
import { useCategories } from './useCategories';
import { READY_MESSAGE } from './readyMessage';
import { card, input, secondary, type TabProps } from './shared';

const FOLLOW_UP = 'Que bom! 😊 Olha mais um pouco do AgendaJá. O primeiro mês é grátis, depois é só R$ 15 por mês:\nhttps://agendaja.dev.br/';
const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

function testText(kind: 'first' | 'followUp', settings: { firstMessage: string; followUpMessage: string }) {
  return kind === 'first' ? settings.firstMessage || READY_MESSAGE : settings.followUpMessage || FOLLOW_UP;
}

function countdown(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const mmss = `${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  return h ? `${h}h ${mmss}` : mmss;
}

function unavailable(overview: OutreachOverview, id: string) {
  return overview.paused || !overview.workerAlive || overview.instance.state !== 'open' || !id;
}

function validTest(overview: OutreachOverview, busy: boolean, category: string, phone: string) {
  return !busy && !overview.paused && !!category && overview.instance.state === 'open' && isValidPhone(phone);
}

function cycleReason(reason: string | null) {
  if (!reason) return null;
  if (reason === 'próximo envio') return 'Solicitação registrada. Aguardando o intervalo e a próxima confirmação da Evolution.';
  if (reason.includes('destinatário')) return 'O contato ainda está sendo confirmado pela Evolution. A fila tentará novamente.';
  if (reason.includes('falha transitória')) return 'A Evolution apresentou uma falha temporária. O contato voltou para a fila.';
  return reason;
}

export function QueuePanel({ canManage, busy, run, ask, overview, queue }: TabProps & { overview: OutreachOverview; queue: OutreachQueue | null }) {
  const { active } = useCategories();
  const [now, setNow] = useState(() => Date.now());
  const [phone, setPhone] = useState('');
  useEffect(() => {
    if (!queue?.nextAt) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(tick);
  }, [queue?.nextAt]);

  const test = (kind: 'first' | 'followUp') =>
    void run(async () => {
      const s = await api.settings(active.id);
      const message = testText(kind, s);
      await api.test(phone, kind, message, active.id);
    }, 'Teste enviado.');

  const next = queue?.upcoming[0];
  const blocked = unavailable(overview, active.id);
  const at = Date.parse(queue?.nextAt ?? '');
  const canTest = validTest(overview, busy, active.id, phone);

  return (
    <section className={card}>
      <h2 className="text-lg font-bold">Fila de envio</h2>
      {!queue && <p role="alert" className="text-sm text-warning">Fila indisponível. Atualize o painel.</p>}
      {queue && !queue.campaign && <p className="text-sm text-text-muted">Nenhuma campanha ligada em {active.name}.</p>}
      {queue?.campaign && (
        <>
          <p className="text-sm"><strong>{queue.campaign.name}</strong> · {queue.pending} pendentes</p>
          {blocked ? <p className="text-sm text-warning">Confira a conexão e os avisos no topo.</p>
            : overview.nextWindowAt ? <p className="text-sm">Próxima janela em {when(overview.nextWindowAt)}.</p>
            : !next ? <p className="text-sm text-text-muted">Sem contatos pendentes.</p>
            : at > now ? <p className="text-sm">Próxima verificação em <strong className="text-xl tabular-nums">{countdown(at - now)}</strong></p>
            : <p className="text-sm text-text-muted">Aguardando atualização da fila.</p>}
          {queue.reason && <p className="text-xs text-text-muted">Último ciclo · {cycleReason(queue.reason)}</p>}
          <div className="rounded-xl border border-border bg-surface-2/40 p-3 text-sm">
            <p className="font-bold">Como acompanhamos cada envio</p>
            <div className="mt-2 grid gap-2 text-xs text-text-muted sm:grid-cols-3">
              <p><strong className="block text-text-primary">1. Destinatário</strong>O número é conferido na Evolution antes do disparo.</p>
              <p><strong className="block text-text-primary">2. Aceite</strong>A mensagem precisa retornar um ID do provedor.</p>
              <p><strong className="block text-text-primary">3. Entrega</strong>O status posterior vem pelos eventos de atualização.</p>
            </div>
            <p className="mt-2 text-xs text-text-muted">A fila não deve tratar uma resposta sem confirmação como entrega concluída.</p>
          </div>
          {!blocked && next && <details>
          <summary className="cursor-pointer py-2 text-sm font-bold">Próximos contatos · previsão</summary>
          <ul className="space-y-1 text-sm">
            {queue.upcoming.map((c) => (
              <li key={c.id} className="flex justify-between gap-3"><span>{c.name || c.phone}</span><span className="text-text-muted">{when(c.eta)}</span></li>
            ))}
          </ul></details>}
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
                  <button type="button" className={secondary} disabled={busy} onClick={() => ask({ title: 'Tentar de novo', message: 'Confira no WhatsApp se a mensagem não chegou, para a pessoa não receber duas vezes.', run: async () => { await api.retry(c.id); } })}>Tentar de novo</button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {canManage && (
        <details className="space-y-3 border-t border-border pt-3">
          <summary className="cursor-pointer py-2 text-sm font-bold">Testar mensagem</summary>
          <input className={`${input} max-w-xs`} inputMode="tel" aria-label="Seu número para teste" placeholder="11912345678" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondary} disabled={!canTest} onClick={() => test('first')}>Enviar primeira mensagem</button>
            <button type="button" className={secondary} disabled={!canTest} onClick={() => test('followUp')}>Enviar resposta de interesse</button>
          </div>
          <p className="text-xs text-text-muted">Usa o conteúdo salvo em {active.name}. O teste não consome a cota diária.</p>
        </details>
      )}
    </section>
  );
}
