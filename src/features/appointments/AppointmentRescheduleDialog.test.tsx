import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppointmentRescheduleDialog } from './AppointmentRescheduleDialog';
import { BarbershopContext } from '../../contexts/BarbershopContext';

const reschedule = vi.fn().mockResolvedValue(undefined);
vi.mock('../../contexts/SchedulingContext', () => ({
  useScheduling: () => ({ rescheduleAppointment: reschedule }),
}));
vi.mock('../../infra/schedulingApi', () => ({
  schedulingApi: {
    getRescheduleSlots: vi.fn().mockResolvedValue([{ time: '15:00', staffId: 's1' }]),
  },
}));

const appointment = {
  id: 'a1', serviceId: 'sv1', staffId: 's1', customerName: 'Ana', whatsapp: '11999990000',
  date: '2099-01-10', time: '10:00', status: 'confirmed',
} as never;

describe('AppointmentRescheduleDialog', () => {
  it('lista só quem atende a modalidade', async () => {
    const value = { services: [{ id: 'sv1', area: 'LASH' }] } as never;
    const staff = [
      { id: 's1', name: 'Carla', serviceAreas: ['HAIR'] },
      { id: 's2', name: 'Dani', serviceAreas: ['LASH'] },
    ] as never;
    render(
      <BarbershopContext.Provider value={value}>
        <AppointmentRescheduleDialog appointment={appointment} staff={staff} onClose={vi.fn()} />
      </BarbershopContext.Provider>,
    );
    await screen.findByRole('button', { name: '15:00' });
    expect(screen.queryByRole('option', { name: 'Carla' })).toBeNull();
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('s2');
  });

  it('envia o novo horário e oferece aviso por WhatsApp', async () => {
    render(<AppointmentRescheduleDialog appointment={appointment} staff={[]} onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: '15:00' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar novo horário' }));
    await waitFor(() =>
      expect(reschedule).toHaveBeenCalledWith('a1', { date: '2099-01-10', time: '15:00', staffId: 's1' }),
    );
    expect(await screen.findByRole('link', { name: 'Avisar pelo WhatsApp' })).toBeTruthy();
  });
});
