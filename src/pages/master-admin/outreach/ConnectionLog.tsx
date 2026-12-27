import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type ConnectionEvent } from '../../../infra/adminOutreachApi';
import { card } from './shared';
import { PAGE, ShowMore } from './ShowMore';

/** Quando este número conectou e desconectou. `state` muda quando há novidade. */
export function ConnectionLog({ channel, state }: { channel: string; state: string }) {
  const [rows, setRows] = useState<ConnectionEvent[]>([]);

  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    let current = true;
    api.connectionLog(channel || undefined, limit).then((data) => { if (current) setRows(data); }).catch(() => undefined);
    return () => { current = false; };
  }, [channel, state, limit]);

  if (!rows.length) return null;
  return (
    <section className={card}>
      <h2 className="text-lg font-bold">Histórico de conexão</h2>
      <ul className="max-h-64 space-y-2 overflow-y-auto text-sm">
        {rows.map((r) => (
          <li key={r.at} className="rounded-xl bg-surface-2 p-2">
            <strong className={r.state === 'close' ? 'text-danger' : ''}>{r.state === 'open' ? 'Conectou' : 'Desconectou'}</strong>
            <span className="block text-xs text-text-muted">{new Date(r.at).toLocaleString('pt-BR')}{r.reason ? ` · ${r.reason}` : ''}</span>
          </li>
        ))}
      </ul>
      <ShowMore count={rows.length} limit={limit} onMore={() => setLimit(limit + PAGE)} />
    </section>
  );
}
