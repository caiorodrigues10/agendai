/// <reference types="vitest/globals" />
import { queueReorderNotices } from './queueReorderNotices';
import type { QueueItem } from '../types';

const person = (id: string, whatsapp = '11999999999', status: QueueItem['status'] = 'waiting') =>
  ({ id, customerName: id, whatsapp, serviceId: 's', joinedAt: 1, status }) as QueueItem;

describe('queueReorderNotices', () => {
  const queue = [person('atendido', '11999999999', 'in_chair'), person('A'), person('B'), person('C')];

  it('avisa quem subiu e quem foi passado para trás', () => {
    const messages = queueReorderNotices(queue, 'C', 0, 'Salão').map(n => n.message);
    expect(messages).toEqual([
      'Olá C! Você passou à frente na fila do Salão. Você é o próximo!',
      'Olá A! Outro cliente passou à sua frente na fila do Salão. Sua nova posição é a 2ª.',
      'Olá B! Outro cliente passou à sua frente na fila do Salão. Sua nova posição é a 3ª.',
    ]);
  });

  it('não avisa quem ficou no mesmo lugar nem quem não tem telefone', () => {
    const list = [person('A'), person('B'), person('C', '00000000000')];
    expect(queueReorderNotices(list, 'C', 1)).toHaveLength(1);
    expect(queueReorderNotices(list, 'A', 0)).toEqual([]);
  });
});