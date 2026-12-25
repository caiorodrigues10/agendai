import React from 'react';
import type { OutreachOverview } from '../../../infra/adminOutreachApi';
import { card } from './shared';

export function BotStatus({ overview }: { overview: OutreachOverview }) {
  const connected = overview.instance.state === 'open';
  const ok = connected && overview.workerAlive && !overview.paused && overview.webhookOk === true;
  const problems = [
    !connected && 'WhatsApp desconectado',
    !overview.workerAlive && 'o processo de envio está parado no servidor',
    overview.paused && 'os envios estão pausados na plataforma',
    overview.webhookOk === false && 'as respostas não estão chegando (clique em "Reativar o recebimento de respostas" na etapa Conectar)',
    overview.webhookOk == null && 'não foi possível confirmar se as respostas chegam',
  ].filter(Boolean);
  const running = connected && overview.workerAlive && !overview.paused;
  return (
    <div role="status" className={card}>
      <p className="flex items-center gap-2 font-bold">
        <span aria-hidden className={`h-3 w-3 rounded-full ${ok ? 'bg-green-500' : running ? 'bg-yellow-500' : 'bg-red-500'}`} />
        {ok ? 'Bot rodando' : running ? 'Bot enviando, mas verifique as respostas' : 'Bot parado'}
      </p>
      <p className="text-sm text-text-muted">
        {problems.length ? `Atenção: ${problems.join(', ')}.` : `${overview.runningCampaigns ?? 0} campanha(s) em envio, ${overview.sentToday} mensagem(ns) hoje.`}
      </p>
      <p className="text-xs text-text-muted">
        Última resposta recebida: {overview.lastInboundAt ? new Date(overview.lastInboundAt).toLocaleString('pt-BR') : 'nenhuma registrada'}.
      </p>
      {Boolean(overview.photoFailures) && (
        <p role="alert" className="text-sm text-danger">{overview.photoFailures} foto(s) extra(s) falharam ao enviar nas últimas 24h.</p>
      )}
    </div>
  );
}
