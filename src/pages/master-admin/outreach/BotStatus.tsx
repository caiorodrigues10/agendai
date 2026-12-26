import React from 'react';
import type { OutreachOverview } from '../../../infra/adminOutreachApi';
import { useCategories } from './useCategories';
import { card } from './shared';

export function BotStatus({ overview, onConnect }: { overview: OutreachOverview; onConnect: () => void }) {
  const { active } = useCategories();
  const connected = overview.instance.state === 'open';
  const label = { open: 'Conectado', close: 'Desconectado', connecting: 'Conectando', unreachable: 'Sem confirmação' }[overview.instance.state];
  const problems = [
    overview.instance.state === 'unreachable' && 'O Evolution não respondeu. Aguarde a verificação automática antes de parear novamente.',
    overview.instance.state === 'close' && 'WhatsApp desconectado. Abra Conexão para reconectar.',
    !overview.workerAlive && 'o processo de envio está parado no servidor',
    overview.paused && 'os envios estão pausados na plataforma',
    overview.webhookOk === false && 'as respostas não estão chegando (clique em "Reativar o recebimento de respostas" na etapa Conectar)',
    connected && overview.webhookOk == null && 'não foi possível confirmar se as respostas chegam',
  ].filter(Boolean);
  const stats = [
    ['Enviados hoje', overview.sentToday + ' / ' + overview.limits.dailyLimit],
    ['Categoria ativa', active.name],
    ['Novos na categoria', active.id ? active.newCount ?? 0 : '—'],
  ];
  return (
    <div className={card + ' bg-surface'}>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(([label, value]) => <div key={label} className="min-w-0">
          <p className="text-xs text-text-muted">{label}</p>
          <p className="mt-1 break-words text-base font-bold tabular-nums sm:text-lg">{value}</p>
        </div>)}
        <button type="button" onClick={onConnect} className="text-left">
          <span className="block text-xs text-text-muted">WhatsApp</span>
          <strong className={`mt-1 block text-base ${connected ? 'text-accent' : 'text-warning'}`}>{label}</strong>
        </button>
      </div>
      {problems.length > 0 && <p role="alert" className="border-t border-border pt-3 text-sm text-warning">{problems.join(' · ')}</p>}
      {overview.lastInboundAt && <p className="text-xs text-text-muted">Última resposta recebida em {new Date(overview.lastInboundAt).toLocaleString('pt-BR')}</p>}
      {Boolean(overview.photoFailures) && (
        <p role="alert" className="text-sm text-danger">{overview.photoFailures} foto(s) extra(s) falharam ao enviar nas últimas 24h.</p>
      )}
    </div>
  );
}
