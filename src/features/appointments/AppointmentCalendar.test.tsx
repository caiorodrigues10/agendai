import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppointmentCalendar } from './AppointmentCalendar';
import { services, settings, staff } from './storyFixtures';
import { formatDateISO } from '../../utils/schedulingUtils';
import type { Appointment } from '../../types';

vi.mock('./AppointmentBookingModal', () => ({ AppointmentBookingModal: () => null }));

vi.mock('../../infra/barbershopApi', () => ({
  barbershopApi: { getWhatsAppStatus: vi.fn() },
}));

vi.mock('../../infra/notificationsApi', () => ({
  notificationsApi: { getPreferences: vi.fn() },
}));

const appointment: Appointment = {
  id: 'appointment-test',
  customerName: 'Cliente de teste',
  whatsapp: '11999999999',
  serviceId: services[0].id,
  staffId: staff[0].id,
  date: formatDateISO(new Date()),
  time: '10:00',
  createdAt: Date.now(),
  status: 'confirmed',
};

function chooseToday() {
  const day = document.querySelector<HTMLButtonElement>('.ag-calendar .rdp-selected .rdp-day_button');
  expect(day).not.toBeNull();
  fireEvent.click(day!);
}

it('preserves the appointment on failure and blocks duplicate confirmation while pending', async () => {
  const user = userEvent.setup();
  let finish: () => void = () => {};
  const cancel = vi
    .fn()
    .mockRejectedValueOnce(new Error('Falha ao cancelar'))
    .mockImplementationOnce(
      () =>
        new Promise<void>(resolve => {
          finish = resolve;
        })
    );
  render(
    <AppointmentCalendar
      appointments={[appointment]}
      services={services}
      staff={staff}
      settings={{ ...settings, schedule: settings.schedule.map(day => ({ ...day, isOpen: true })) }}
      occupancy={[]}
      onBook={vi.fn()}
      onCancel={cancel}
      onCheckIn={vi.fn()}
      onNoShow={vi.fn()}
    />
  );
  chooseToday();
  await user.click(screen.getAllByRole('button', { name: /Cliente de teste/ })[0]);
  await user.click(screen.getByRole('button', { name: 'Cancelar agendamento' }));
  const cancelDialog = await screen.findByRole('dialog', { name: 'Cancelar agendamento' });
  await user.click(
    within(cancelDialog).getByRole('button', { name: 'Cancelar agendamento' })
  );
  expect(await screen.findByText('Falha ao cancelar')).toBeVisible();
  expect(screen.getByRole('dialog', { name: 'Cliente de teste' })).toBeInTheDocument();
  await user.click(
    within(cancelDialog).getByRole('button', { name: 'Cancelar agendamento' })
  );
  expect(screen.getByRole('button', { name: 'Cancelando…' })).toBeDisabled();
  await user.keyboard('{Escape}');
  expect(cancelDialog).toBeInTheDocument();
  expect(cancel).toHaveBeenCalledTimes(2);
  await act(async () => finish());
  expect(screen.queryByRole('dialog', { name: 'Cancelar agendamento' })).not.toBeInTheDocument();
  expect(screen.queryByRole('dialog', { name: 'Cliente de teste' })).not.toBeInTheDocument();
});

it('asks for an optional reason and forwards it to the cancellation', async () => {
  const user = userEvent.setup();
  const cancel = vi.fn().mockResolvedValue(undefined);
  render(
    <AppointmentCalendar
      appointments={[appointment]}
      services={services}
      staff={staff}
      settings={{ ...settings, schedule: settings.schedule.map(day => ({ ...day, isOpen: true })) }}
      occupancy={[]}
      onBook={vi.fn()}
      onCancel={cancel}
      onCheckIn={vi.fn()}
      onNoShow={vi.fn()}
    />
  );
  chooseToday();
  await user.click(screen.getAllByRole('button', { name: /Cliente de teste/ })[0]);
  await user.click(screen.getByRole('button', { name: 'Cancelar agendamento' }));
  const cancelDialog = await screen.findByRole('dialog', { name: 'Cancelar agendamento' });

  const reason = within(cancelDialog).getByRole('textbox', { name: /Motivo/i });
  expect(reason).toHaveAttribute('maxlength', '300');
  expect(within(cancelDialog).getByText('0/300 caracteres')).toBeInTheDocument();

  await user.type(reason, 'Profissional indisponível');
  await user.click(
    within(cancelDialog).getByRole('button', { name: 'Cancelar agendamento' })
  );

  expect(cancel).toHaveBeenCalledWith('appointment-test', 'Profissional indisponível');
  await act(async () => {});
  expect(screen.queryByRole('dialog', { name: 'Cancelar agendamento' })).not.toBeInTheDocument();
});
