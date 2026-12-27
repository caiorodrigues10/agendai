/** Nomes em português dos valores que a API devolve em código. */
const PRIORITY: Record<string, string> = { URGENT: 'Urgente', HIGH: 'Alta', NORMAL: 'Normal', LOW: 'Baixa' };
const CHANNEL: Record<string, string> = {
  WHATSAPP: 'WhatsApp', EMAIL: 'E-mail', PHONE: 'Telefone', OTHER: 'Outro', IN_APP: 'App do usuário',
};

export const priorityLabel = (value: string) => PRIORITY[value] ?? value;
export const channelLabel = (value: string) => CHANNEL[value] ?? value;
