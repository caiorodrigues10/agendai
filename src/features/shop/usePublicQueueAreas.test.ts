import { renderHook, waitFor, act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { QueueItem, Service } from '../../types';
import { usePublicQueueAreas } from './usePublicQueueAreas';

const services = [
  { id: 'unha', avgTimeMinutes: 40 },
  { id: 'cilios', area: 'LASH', avgTimeMinutes: 90 },
] as Service[];
const queue = [
  { id: '1', serviceId: 'unha', status: 'waiting', customerId: 'ana' },
  { id: '2', serviceId: 'cilios', status: 'waiting', customerId: 'bia' },
] as QueueItem[];

describe('espera na página pública', () => {
  it('mostra a fila da própria cliente e troca pela aba', async () => {
    const { result } = renderHook(() =>
      usePublicQueueAreas(queue, services, 'NAIL_STUDIO', 'bia', null)
    );
    expect(result.current.tabs).toEqual(['NAILS', 'LASH']);
    expect(result.current.area).toBe('LASH');
    await waitFor(() => expect(result.current.insight?.estimatedWait).toBe('90 min'));

    act(() => result.current.setArea('NAILS'));
    await waitFor(() => expect(result.current.insight?.estimatedWait).toBe('40 min'));
  });
});
