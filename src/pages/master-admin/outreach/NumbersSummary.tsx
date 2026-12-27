import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type NumberSummary } from '../../../infra/adminOutreachApi';
import { card } from './shared';
import { useCategories } from './useCategories';

const situation = (n: NumberSummary) => {
  if (n.state === 'unreachable') return 'Sem resposta';
  if (n.state !== 'open') return 'Desconectado';
  if (n.pauseReason && !n.running) return 'Pausado';
  return n.running ? 'Enviando' : 'Conectado';
};

/** Todos os números numa tela, com alerta para o que parou. Atualiza a cada 15 s. */
export function NumbersSummary({ onChannel }: { onChannel: (channel: string) => void }) {
  const { list, channel } = useCategories();
  const [rows, setRows] = useState<NumberSummary[]>([]);
  const [stale, setStale] = useState(false);

  useEffect(() => {
    let current = true;
    const load = () => {
      if (document.hidden) return;
      api.numbers()
        .then((data) => { if (current) { setRows(data); setStale(false); } })
        .catch(() => { if (current) setStale(true); });
    };
    load();
    const timer = window.setInterval(load, 15_000);
    return () => { current = false; window.clearInterval(timer); };
  }, []);

  if (rows.length < 2) return null;
  const name = (id: string) => (id ? list.find((c) => c.id === id)?.name ?? id : 'Número principal');
  const down = rows.filter((n) => n.state !== 'open');

  return (
    <section className={card} aria-label="Resumo dos números">
      {down.length > 0 && (
        <p role="alert" className="rounded-xl border border-danger p-3 text-sm font-bold text-danger">
          Atenção: {down.map((n) => name(n.channel)).join(', ')} sem conexão. Abra o número e reconecte.
        </p>
      )}
      {stale && <p className="text-xs text-warning">Não foi possível atualizar o resumo. Os dados podem estar antigos.</p>}
      <ul className="flex snap-x gap-2 overflow-x-auto pb-1 sm:block sm:space-y-2">
        {rows.map((n) => (
          <li key={n.channel} className="w-[85%] shrink-0 snap-start sm:w-auto">
            <button type="button" onClick={() => onChannel(n.channel)} aria-current={channel === n.channel ? 'true' : undefined}
              className={`h-full w-full min-h-11 transition active:scale-[0.98] rounded-xl border px-3 py-2 text-left text-sm ${n.state !== 'open' || n.failures > 0 ? 'border-danger' : channel === n.channel ? 'border-accent' : 'border-border'}`}>
              <span className="flex flex-wrap items-center justify-between gap-x-4">
                <strong>{name(n.channel)}</strong>
                <span className={n.state !== 'open' ? 'font-bold text-danger' : ''}>{situation(n)}</span>
              </span>
              <span className="block text-xs text-text-muted">{n.pending} na fila · {n.sentToday} de {n.dailyLimit} hoje · {n.failures} {n.failures === 1 ? 'falha' : 'falhas'}</span>
              {n.pauseReason && !n.running && <span className="block text-xs text-warning">{n.pauseReason}</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
