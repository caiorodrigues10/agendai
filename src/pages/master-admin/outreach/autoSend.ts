import { adminOutreachApi as api } from '../../../infra/adminOutreachApi';
import { READY_MESSAGE } from './readyMessage';

/** Depois de salvar contatos: liga o envio se ainda não houver campanha ativa. */
export async function autoSend(): Promise<string> {
  const overview = await api.overview();
  if (overview.instance.state !== 'open') return 'Conecte o WhatsApp para o envio começar.';
  const { data: campaigns } = await api.campaigns(1);
  if (campaigns.some((c) => c.status === 'RUNNING')) return 'Os novos contatos entram na campanha que já está ligada.';
  if (campaigns.some((c) => c.status === 'PAUSED')) return 'Há uma campanha pausada. Retome na aba Enviar.';
  if (!overview.leads.NEW) return 'Não há contatos novos para enviar.';
  const campaign = await api.create({ name: 'Envio automático', message: READY_MESSAGE });
  await api.action(campaign.id, 'start');
  return `Envio ligado: até ${overview.limits.dailyLimit} por dia.`;
}
