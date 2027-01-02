import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { serviceAreasApi } from '../../infra/serviceAreasApi';
import { ServiceAreas } from './ServiceAreas';

const title = 'Seu salão também oferece outros serviços?';
const open = () => render(<ServiceAreas prompt barbershopId="loja" segment="NAIL_STUDIO" />);

describe('convite de modalidades', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(serviceAreasApi, 'get').mockResolvedValue({ success: true, data: { areas: [], staff: [] } });
  });

  it('não volta depois de fechado', async () => {
    const first = open();
    await screen.findByText(title);
    fireEvent.click(screen.getByRole('button', { name: /fechar/i }));
    first.unmount();

    open();
    await waitFor(() => expect(serviceAreasApi.get).toHaveBeenCalledTimes(2));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(screen.queryByText(title)).toBeNull();
  });
});

describe('configuração de modalidades', () => {
  const week = [1].map(dayOfWeek => ({ dayOfWeek, isOpen: true, openTime: '09:00', closeTime: '18:00' }));

  it('reabre a janela e só salva com cada pessoa marcada', async () => {
    vi.spyOn(serviceAreasApi, 'get').mockResolvedValue({
      success: true,
      data: {
        areas: [
          { area: 'NAILS', schedule: week },
          { area: 'HAIR', schedule: week },
        ],
        staff: [
          { id: 'a', name: 'Camila', areas: [] },
          { id: 'b', name: 'Larissa', areas: ['NAILS'] },
        ],
      },
    });
    render(<ServiceAreas barbershopId="loja" segment="NAIL_STUDIO" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Configurar modalidades' }));

    const save = await screen.findByRole('button', { name: 'Salvar modalidades' });
    expect(save).toBeDisabled();
    expect(screen.getByText('Marque o que Camila atende.')).toBeInTheDocument();

    const camila = screen.getByRole('group', { name: 'Camila' });
    fireEvent.click(within(camila).getByLabelText('Cabelo'));
    expect(save).toBeEnabled();
  });

  it('na fila, mostra só o botão e abre a janela', async () => {
    vi.spyOn(serviceAreasApi, 'get').mockResolvedValue({ success: true, data: { areas: [], staff: [] } });
    render(<ServiceAreas compact barbershopId="loja" segment="NAIL_STUDIO" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Configurar modalidades' }));
    expect(await screen.findByRole('button', { name: 'Salvar modalidades' })).toBeInTheDocument();
  });
});
