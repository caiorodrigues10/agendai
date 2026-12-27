import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type DeliveryStatus, type ManualSend } from '../../../infra/adminOutreachApi';

const STATUS: Record<DeliveryStatus, [string, string]> = {
  PENDING: ['Sem confirmação', 'text-warning'],
  SENT: ['Saiu, não chegou', 'text-warning'],
  DELIVERED: ['Chegou', ''],
  READ: ['Lida', ''],
  ERROR: ['Falhou', 'text-danger'],
};

const KIND = { send: 'Envio', test: 'Teste', followUp: 'Resposta de interesse', photo: 'Foto extra' };

/** Últimos envios diretos, testes, respostas de interesse e falhas de foto deste número. `refresh` muda quando há novidade no envio atual. */
export function SendHistory({ channel, refresh }: { channel: string; refresh: string }) {
  const [rows, setRows] = useState<ManualSend[]>([]);

  useEffect(() => {
    let current = true;
    const load = () => {
      if (document.hidden) return;
      api.history(channel || undefined).then((data) => { if (current) setRows(data); }).catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 15_000);
    return () => { current = false; window.clearInterval(timer); };
  }, [channel, refresh]);

  if (!rows.length) return null;
  return (
    <details className="text-sm">
      <summary className="min-h-11 cursor-pointer py-2 font-bold">Últimos envios ({rows.length})</summary>
      <ul className="max-h-64 space-y-2 overflow-y-auto">
        {rows.map((r) => {
          const [label, tone] = STATUS[r.status];
          return (
            <li key={r.id} className="rounded-xl bg-surface-2 p-2">
              <span className="flex flex-wrap justify-between gap-x-3">
                <span className="break-all">{r.name ? `${r.name} · ` : ''}{r.phone}</span>
                <strong className={tone}>{label}</strong>
              </span>
              <span className="block text-xs text-text-muted">{KIND[r.kind ?? 'send']} · {new Date(r.createdAt).toLocaleString('pt-BR')}{r.error ? ` · ${r.error}` : ''}</span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
