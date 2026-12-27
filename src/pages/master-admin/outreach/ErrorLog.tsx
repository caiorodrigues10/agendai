import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type SystemError } from '../../../infra/adminOutreachApi';
import { card } from './shared';

const SOURCE: Record<string, string> = { servidor: 'Servidor', fila: 'Fila', banco: 'Banco de dados', redis: 'Redis', webhook: 'Webhook', evolution: 'Evolution' };

/** Erros técnicos de todos os números. Atualiza a cada 30 s. */
export function ErrorLog() {
  const [rows, setRows] = useState<SystemError[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    const load = () => {
      if (document.hidden) return;
      api.errors()
        .then((data) => { if (current) { setRows(data); setFailed(false); } })
        .catch(() => { if (current) setFailed(true); });
    };
    load();
    const timer = window.setInterval(load, 30_000);
    return () => { current = false; window.clearInterval(timer); };
  }, []);

  if (!rows.length && !failed) return null;
  return (
    <details className={card}>
      <summary className="min-h-11 cursor-pointer py-2 font-bold">Erros do sistema ({rows.length})</summary>
      {failed && <p role="alert" className="text-sm text-danger">Não foi possível consultar o servidor. A lista pode estar desatualizada.</p>}
      <ul className="max-h-80 space-y-2 overflow-y-auto text-sm">
        {rows.map((r) => (
          <li key={`${r.at}-${r.source}-${r.message}`} className="rounded-xl bg-surface-2 p-2">
            <strong>{SOURCE[r.source] ?? r.source}</strong>
            <span className="block break-all">{r.message}</span>
            <span className="block text-xs text-text-muted">{new Date(r.at).toLocaleString('pt-BR')}{r.count > 1 ? ` · ${r.count} vezes seguidas` : ''}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
