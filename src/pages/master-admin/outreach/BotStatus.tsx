import React from 'react';
import type { OutreachOverview } from '../../../infra/adminOutreachApi';
import { card } from './shared';

export function BotStatus({ overview }: { overview: OutreachOverview }) {
  const connected = overview.instance.state === 'open';
  const ok = connected && overview.workerAlive && !overview.paused;
  const problems = [
    !connected && 'WhatsApp desconectado',
    !overview.workerAlive && 'o processo de envio está parado no servidor',
    overview.paused && 'os envios estão pausados na plataforma',
  ].filter(Boolean);
  return (
    <div role="status" className={card}>
      <p className="flex items-center gap-2 font-bold">
        <span aria-hidden className={`h-3 w-3 rounded-full ${ok ? 'bg-green-500' : 'bg-red-500'}`} />
        {ok ? 'Bot rodando' : 'Bot parado'}
      </p>
      <p className="text-sm text-text-muted">
        {problems.length ? `Atenção: ${problems.join(', ')}.` : `${overview.runningCampaigns ?? 0} campanha(s) em envio, ${overview.sentToday} mensagem(ns) hoje.`}
      </p>
    </div>
  );
}
