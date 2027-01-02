import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BarbershopFiltersContext } from '../../contexts/BarbershopFiltersContext';
import { serviceAreasApi } from '../../infra/serviceAreasApi';
import { MemberAreas, useTeamAreas } from './MemberAreas';

const data = { areas: [{ area: 'HAIR' }, { area: 'LASH' }], staff: [{ id: 'u1', name: 'Ana', areas: [] }] };
vi.mock('../../infra/serviceAreasApi', () => ({
  AREA_LABELS: { HAIR: 'Cabelo', LASH: 'Cílios' },
  serviceAreasApi: { get: vi.fn(), saveStaff: vi.fn() },
}));

const Row = () => <MemberAreas team={useTeamAreas(1)} memberId="u1" />;

describe('MemberAreas', () => {
  it('salva a modalidade marcada', async () => {
    vi.mocked(serviceAreasApi.get).mockResolvedValue({ success: true, data } as never);
    vi.mocked(serviceAreasApi.saveStaff).mockResolvedValue({ success: true, data } as never);
    render(
      <BarbershopFiltersContext.Provider value={{ barbershopId: 'shop' } as never}>
        <Row />
      </BarbershopFiltersContext.Provider>,
    );
    fireEvent.click(await screen.findByLabelText('Cílios'));
    await waitFor(() => expect(serviceAreasApi.saveStaff).toHaveBeenCalledWith('shop', 'u1', ['LASH']));
  });
});
