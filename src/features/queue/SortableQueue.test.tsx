import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { QueueItem } from '../../types';
import { SortableQueue } from './SortableQueue';

const person = (id: string, status: QueueItem['status']): QueueItem => ({
  id,
  customerName: id,
  status,
  whatsapp: '',
  serviceId: 's',
  joinedAt: 0,
});

// O setup global simula o framer-motion sem o Reorder.
vi.unmock('framer-motion');

describe('SortableQueue', () => {
  it('salva a nova posição contando só quem está esperando', async () => {
    const onMove = vi.fn().mockResolvedValue(undefined);
    render(
      <SortableQueue
        items={[person('Caio', 'in_chair'), person('Ana', 'waiting'), person('Bia', 'waiting')]}
        canReorder
        renderItem={item => <span>{item.customerName}</span>}
        onMove={onMove}
        onError={vi.fn()}
      />
    );
    screen.getByRole('button', { name: /Mover Bia/ }).focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(onMove).toHaveBeenCalledWith('Bia', 0);
    expect(screen.queryByRole('button', { name: /Mover Caio/ })).toBeNull();
  });

  it('Subir e Descer movem o card sem arrastar', async () => {
    const onMove = vi.fn().mockResolvedValue(undefined);
    render(
      <SortableQueue
        items={[person('Ana', 'waiting'), person('Bia', 'waiting'), person('Caio', 'waiting')]}
        canReorder
        renderItem={item => <span>{item.customerName}</span>}
        onMove={onMove}
        onError={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: 'Subir Ana na fila' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Descer Caio na fila' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Subir Caio na fila' }));
    expect(onMove).toHaveBeenCalledWith('Caio', 1);
  });
});
