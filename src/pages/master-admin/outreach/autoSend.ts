import { adminOutreachApi as api } from '../../../infra/adminOutreachApi';
import { READY_MESSAGE } from './readyMessage';

/** Depois de salvar contatos: liga o envio se a categoria deles estiver rodando e sem campanha. */
export async function autoSend(category = 'global'): Promise<string> {
  const overview = await api.overview();
  if (overview.instance.state !== 'open') return 'Conecte o WhatsApp para o envio começar.';
  const active = (await api.categories()).find((c) => c.active);
  if (active && active.id !== category) return 'Contatos guardados. Eles serão enviados quando você rodar a categoria deles.';
  const { data: all } = await api.campaigns(1);
  const campaigns = all.filter((c) => (c.category ?? 'global') === category);
  if (campaigns.some((c) => c.status === 'RUNNING')) return 'Os novos contatos entram na campanha que já está ligada.';
  if (campaigns.some((c) => c.status === 'PAUSED')) return 'Há uma campanha pausada. Retome na aba Enviar.';
  if (!overview.leads.NEW) return 'Não há contatos novos para enviar.';
  const own = category === 'global' ? '' : (await api.settings(category)).firstMessage;
  const campaign = await api.create({ name: `Envio automático: ${active?.name ?? 'Barbearia'}`, message: own || READY_MESSAGE });
  try {
    await api.action(campaign.id, 'start');
  } catch (e) {
    await api.action(campaign.id, 'cancel');
    throw e;
  }
  return `Envio ligado: até ${overview.limits.dailyLimit} por dia.`;
}
