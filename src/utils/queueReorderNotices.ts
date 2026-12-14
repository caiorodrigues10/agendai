import type { QueueItem } from '../types';

export interface ReorderNotice {
  phone: string;
  barbershopId?: string;
  message: string;
}

/**
 * Avisos para quem mudou de lugar na espera: quem passou na frente e quem foi
 * passado. `insertAt` é a nova posição de quem foi arrastado (0 = próximo).
 */
export function queueReorderNotices(
  queue: QueueItem[],
  movedId: string,
  insertAt: number,
  shopName = 'estabelecimento'
): ReorderNotice[] {
  const before = queue.filter(item => item.status === 'waiting');
  const moved = before.find(item => item.id === movedId);
  if (!moved) return [];
  const after = before.filter(item => item.id !== movedId);
  after.splice(insertAt, 0, moved);

  return after.flatMap((item, index) => {
    const previous = before.indexOf(item);
    const phone = item.whatsapp.replace(/\D/g, '');
    // "00000000000" é o marcador de cliente cadastrado sem telefone.
    if (index === previous || phone.length < 10 || /^0+$/.test(phone)) return [];
    const change =
      index < previous
        ? 'Você passou à frente na fila'
        : 'Outro cliente passou à sua frente na fila';
    const place = index === 0 ? 'Você é o próximo!' : `Sua nova posição é a ${index + 1}ª.`;
    return [
      {
        phone,
        barbershopId: item.barbershopId,
        message: `Olá ${item.customerName}! ${change} do ${shopName}. ${place}`,
      },
    ];
  });
}