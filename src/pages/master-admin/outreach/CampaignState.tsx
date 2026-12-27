import { adminOutreachApi as api, type OutreachCampaign, type OutreachOverview, type OutreachQueue } from '../../../infra/adminOutreachApi';
import { primary, type TabProps } from './shared';
import { useCategories } from './useCategories';

export function ActivateCategory({ id, ask, busy, canManage }: Pick<TabProps, 'ask' | 'busy' | 'canManage'> & { id: string }) {
  const { active, list } = useCategories();
  if (!canManage || !active.id || active.id === id || list.find((c) => c.id === id)?.ownNumber) return null;
  const name = list.find((c) => c.id === id)?.name ?? id;
  return (
    <button type="button" className={primary} disabled={busy} onClick={() => ask({
      title: 'Ativar ' + name + '?',
      message: 'Os envios de ' + active.name + ' ficarão em espera. As campanhas ligadas de ' + name + ' poderão enviar mensagens no próximo ciclo da fila. Campanhas pausadas continuarão pausadas.',
      run: () => api.activate(id),
    })}>Ativar {name}</button>
  );
}

export const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', {
  day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
});

export function campaignState(c: OutreachCampaign, active: string, overview?: OutreachOverview, queue?: OutreachQueue | null) {
  if (c.status !== 'RUNNING') return null;
  if (!active) return 'Categoria não confirmada';
  if ((c.category ?? 'global') !== active) return 'Categoria inativa';
  if (overview?.paused) return 'Pausa geral';
  if (overview?.workerAlive === false) return 'Fila indisponível';
  if (overview?.instance.state === 'unreachable') return 'Aguardando Evolution';
  if (overview && overview.instance.state !== 'open') return 'Sem conexão';
  if (c.sendingCount) return 'Em processamento';
  if (overview && overview.sentToday >= overview.limits.dailyLimit) return 'Cota diária atingida';
  if (overview?.nextWindowAt) return 'Fora do horário';
  if (c.pendingCount === 0) return 'Aguardando contatos';
  if (queue?.campaign?.id === c.id) return queueState(queue.reason);
  return 'Na fila';
}

function queueState(reason: string | null) {
  if (reason?.startsWith('falha') || reason === 'erro inesperado') return 'Nova tentativa';
  return 'Na fila';
}
