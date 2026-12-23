import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BarbershopProvider, useBarbershop } from './BarbershopContext';

const state = vi.hoisted(() => ({
  user: { role: 'OWNER', barbershopId: 'a' },
  filter: { barbershopId: 'a', setBarbershopId: vi.fn() },
  api: {
    getBarbershop: vi.fn(),
    listStaff: vi.fn(),
    updateBarbershop: vi.fn(),
    updateSchedule: vi.fn(),
    getSchedule: vi.fn(async () => []),
    listServices: vi.fn(async () => []),
    listFeed: vi.fn(async () => []),
  },
}));

vi.mock('./AuthContext', () => ({ useAuth: () => ({ user: state.user, loading: false }) }));
vi.mock('./BarbershopFiltersContext', () => ({ useBarbershopFilters: () => state.filter }));
vi.mock('../infra/barbershopApi', () => ({ barbershopApi: state.api }));

function Contacts() {
  const { settings, staff } = useBarbershop();
  return (
    <output>
      {settings?.whatsapp} / {staff[0]?.phone}
    </output>
  );
}

const view = () => (
  <BarbershopProvider>
    <Contacts />
  </BarbershopProvider>
);

describe('Contatos da unidade ativa', () => {
  beforeEach(() => {
    state.user = { role: 'OWNER', barbershopId: 'a' };
    state.filter.barbershopId = 'a';
  });

  it('ignora o retorno atrasado do salão anterior, inclusive os telefones da equipe', async () => {
    let finish!: (shop: { whatsapp: string }) => void;
    const pending = new Promise<{ whatsapp: string }>(resolve => {
      finish = resolve;
    });
    state.api.getBarbershop
      .mockReturnValueOnce(pending)
      .mockResolvedValueOnce({ whatsapp: '11911112222' });
    state.api.listStaff
      .mockResolvedValueOnce([{ id: 'a1', phone: '5517999998888' }])
      .mockResolvedValueOnce([{ id: 'b1', phone: '5511999998888' }]);
    const { rerender } = render(view());
    state.user = { role: 'OWNER', barbershopId: 'b' };
    rerender(view());
    expect(state.filter.setBarbershopId).toHaveBeenCalledWith('b');
    expect(state.api.getBarbershop).toHaveBeenCalledTimes(1);
    state.filter.barbershopId = 'b';
    rerender(view());
    const contacts = await screen.findByText('11911112222 / 5511999998888');
    await act(async () => {
      finish({ whatsapp: '17911112222' });
      await pending;
    });
    expect(contacts).toHaveTextContent('11911112222 / 5511999998888');
  });

  it('ignora a gravação e a atualização de equipe pendentes ao trocar de unidade', async () => {
    let finish!: () => void;
    const pending = new Promise<void>(resolve => {
      finish = resolve;
    });
    state.api.getBarbershop
      .mockResolvedValueOnce({ whatsapp: '11911112222' })
      .mockResolvedValueOnce({ whatsapp: '21911112222' });
    state.api.listStaff
      .mockResolvedValueOnce([{ id: 'a1', phone: '5511999998888' }])
      .mockImplementationOnce(async () => {
        await pending;
        return [{ id: 'a1', phone: '5511999997777' }];
      })
      .mockResolvedValueOnce([{ id: 'b1', phone: '5521999998888' }]);
    state.api.updateBarbershop.mockResolvedValueOnce({ whatsapp: '11911113333' });
    state.api.updateSchedule.mockReturnValueOnce(pending);
    const { result, rerender } = renderHook(() => useBarbershop(), { wrapper: BarbershopProvider });
    await waitFor(() => expect(result.current.settings?.whatsapp).toBe('11911112222'));
    const save = result.current.setSettings({
      ...result.current.settings!,
      whatsapp: '11911113333',
    });
    const team = result.current.updateTeam(result.current.staff);
    await waitFor(() => expect(state.api.listStaff).toHaveBeenCalledTimes(2));
    state.user = { role: 'OWNER', barbershopId: 'b' };
    state.filter.barbershopId = 'b';
    rerender();
    await waitFor(() => expect(result.current.settings?.whatsapp).toBe('21911112222'));
    await act(async () => {
      finish();
      await Promise.all([save, team]);
    });
    expect(result.current.settings?.whatsapp).toBe('21911112222');
    expect(result.current.staff[0].phone).toBe('5521999998888');
  });
});
