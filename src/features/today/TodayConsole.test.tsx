import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TodayConsole } from './TodayConsole';

const services = [
  { id: 'unha', name: 'Esmaltação', area: 'NAILS', avgTimeMinutes: 40 },
  { id: 'cilios', name: 'Cílios', area: 'LASH', avgTimeMinutes: 60 },
];
const queue = [
  { id: '1', customerName: 'Emily Ferreira', serviceId: 'unha', status: 'waiting' },
  { id: '2', customerName: 'Sofia Silva', serviceId: 'cilios', status: 'waiting' },
];

vi.mock('../shop', () => ({ ShopFloorControls: () => null }));
vi.mock('./TodayAgenda', () => ({ TodayAgenda: () => null }));
vi.mock('./QuickEntry', () => ({ QuickEntry: () => null }));
vi.mock('../../contexts/BarbershopContext', () => ({
  useBarbershop: () => ({
    services,
    settings: { businessSegment: 'NAIL_STUDIO', operationMode: 'HYBRID' },
    isShopOpen: () => true,
  }),
}));
vi.mock('../../contexts/BarbershopFiltersContext', () => ({
  useBarbershopFilters: () => ({ barbershopId: 'shop' }),
}));
vi.mock('../../contexts/SchedulingContext', () => ({
  useScheduling: () => ({ queue, appointments: [], completedCount: 0, refreshAppointments: vi.fn(), loadAvailability: vi.fn() }),
}));
vi.mock('../../hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermission: () => true, isOwnerOrAdmin: true }),
}));
vi.mock('../../infra/serviceAreasApi', async importOriginal => ({
  ...(await importOriginal<typeof import('../../infra/serviceAreasApi')>()),
  serviceAreasApi: { get: () => Promise.resolve({ data: { areas: [] } }) },
}));

describe('TodayConsole com mais de uma modalidade', () => {
  it('abre uma aba por categoria e entrega a escolhida para a fila', () => {
    const queueList = vi.fn((area: string) => <p>fila:{area || 'todas'}</p>);
    render(
      <TodayConsole queueList={queueList} resetKey={0} onJoin={vi.fn()} onOpen={vi.fn()} onNotify={vi.fn()} />
    );
    expect(screen.queryByRole('button', { name: /Outros/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Cílios e sobrancelha/ }));
    expect(screen.getByText('fila:LASH')).toBeTruthy();
    expect(screen.getByText('60 min')).toBeTruthy();
  });
});
