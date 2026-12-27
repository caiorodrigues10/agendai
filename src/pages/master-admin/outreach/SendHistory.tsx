import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type ManualSend } from '../../../infra/adminOutreachApi';
import { PAGE, ShowMore } from './ShowMore';

const STATUS: Record<ManualSend['status'], [string, string]> = {
  PENDING: ['Sem confirmação', 'text-warning'],
  SENT: ['Saiu, não chegou', 'text-warning'],
  DELIVERED: ['Chegou', ''],
  READ: ['Lida', ''],
  ERROR: ['Falhou', 'text-danger'],
  REPLY: ['Respondeu', ''],
  OPTOUT: ['Saiu da lista', ''],
};

const KIND = { send: 'Envio', test: 'Teste', followUp: 'Resposta de interesse', photo: 'Foto extra', recovered: 'Resposta recuperada' };

/** O WhatsApp não diz por que não chegou; depois de 1 h vale explicar o que pode ser. */
const stuck = (r: ManualSend) => r.status === 'SENT' && Date.now() - new Date(r.createdAt).getTime() > 3_600_000;

/** Últimos envios diretos, testes, respostas de interesse, respostas recuperadas e falhas de foto deste número. `refresh` muda quando há novidade no envio atual. */
export function SendHistory({ channel, refresh }: { channel: string; refresh: string }) {
  const [rows, setRows] = useState<ManualSend[]>([]);

  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    let current = true;
    const load = () => {
      if (document.hidden) return;
      api.history(channel || undefined, limit).then((data) => { if (current) setRows(data); }).catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 15_000);
    return () => { current = false; window.clearInterval(timer); };
  }, [channel, refresh, limit]);

  if (!rows.length) return null;
  return (
    <details className="text-sm">
      <summary className="min-h-11 cursor-pointer py-2 font-bold">Últimos envios ({rows.length})</summary>
      <ul className="max-h-64 space-y-2 overflow-y-auto">
        {rows.map((r) => {
          const [label, tone] = STATUS[r.status];
          return (
            <li key={r.id} className="rounded-xl bg-surface-2 p-3 motion-safe:animate-page-in">
              <span className="flex flex-wrap justify-between gap-x-3">
                <span className="break-all">{r.name ? `${r.name} · ` : ''}{r.phone}</span>
                <strong className={tone}>{label}</strong>
              </span>
              <span className="block text-xs text-text-muted">{KIND[r.kind ?? 'send']} · {new Date(r.createdAt).toLocaleString('pt-BR')}{r.error ? ` · ${r.error}` : ''}</span>
              {stuck(r) && <span className="block text-xs text-text-muted">Causa não informada pelo WhatsApp. Pode ser celular desligado, sem internet ou bloqueio.</span>}
            </li>
          );
        })}
      </ul>
      <ShowMore count={rows.length} limit={limit} onMore={() => setLimit(limit + PAGE)} />
    </details>
  );
}
