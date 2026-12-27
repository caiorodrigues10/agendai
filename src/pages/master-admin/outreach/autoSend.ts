import { adminOutreachApi as api } from '../../../infra/adminOutreachApi';
import { READY_MESSAGE } from './readyMessage';

/** Depois de salvar contatos: liga o envio se a categoria deles estiver rodando e sem campanha. */
export async function autoSend(category = 'global'): Promise<string> {
  const categories = await api.categories();
  const separate = categories.find((c) => c.id === category && c.ownNumber);
  const overview = await api.overview(...(separate ? [category] as const : []));
  if (overview.instance.state !== 'open') return 'Conecte o WhatsApp para o envio começar.';
  const active = separate ?? categories.find((c) => c.active);
  if (!active || active.id !== category) return 'Ative a categoria em Mensagens antes de iniciar o envio.';
  if (active.running) return 'Já existe uma campanha ligada nesta categoria. Acompanhe a fila em Campanhas.';
  if (active.paused) return 'Há uma campanha pausada. Retome em Campanhas.';
  if (!active.newCount) return 'Não há contatos novos nesta categoria.';
  const own = category === 'global' ? '' : (await api.settings(category)).firstMessage;
  const campaign = await api.create({ category, name: `Envio automático: ${active.name}`, message: own || READY_MESSAGE });
  await api.action(campaign.id, 'start');
  return `Envio ligado: até ${overview.limits.dailyLimit} por dia.`;
}
