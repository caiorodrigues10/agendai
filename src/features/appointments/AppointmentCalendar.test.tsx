import { act, waitFor, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppointmentCalendar } from './AppointmentCalendar';
import { services, settings, staff } from './storyFixtures';
import { addDays, formatDateISO } from '../../utils/schedulingUtils';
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

function renderAgenda(
  initialDate?: string,
  appointments: Appointment[] = [{ ...appointment, date: initialDate ?? appointment.date }],
  schedule = settings.schedule.map(day => ({ ...day, isOpen: true }))
) {
  const onDateChange = vi.fn();
  render(
    <AppointmentCalendar
      initialDate={initialDate}
      onDateChange={onDateChange}
      appointments={appointments}
      services={services}
      staff={staff}
      settings={{ ...settings, schedule }}
      occupancy={[]}
      onBook={vi.fn()}
      onCancel={vi.fn()}
      onCheckIn={vi.fn()}
      onNoShow={vi.fn()}
    />
  );
  return onDateChange;
}

it('sem data, exibe só o mês com botão Hoje e abre a grade ao tocar nele', () => {
  const onDateChange = renderAgenda();
  expect(screen.getByRole('region', { name: 'Escolha o dia da agenda' })).toBeVisible();
  expect(screen.queryByRole('button', { name: /Cliente de teste/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Hoje' }));
  expect(onDateChange.mock.calls).toEqual([[formatDateISO(new Date())]]);
  expect(screen.getByRole('button', { name: /Cliente de teste/ })).toBeVisible();
});

it('sincroniza a grade quando a data inicial muda (link/voltar) sem redisparar a carga', () => {
  const onDateChange = vi.fn();
  const dated = [{ ...appointment, date: '2026-12-31' }];
  const tree = (initialDate?: string) => (
    <AppointmentCalendar
      initialDate={initialDate}
      onDateChange={onDateChange}
      appointments={dated}
      services={services}
      staff={staff}
      settings={{ ...settings, schedule: settings.schedule.map(day => ({ ...day, isOpen: true })) }}
      occupancy={[]}
      onBook={vi.fn()}
      onCancel={vi.fn()}
      onCheckIn={vi.fn()}
      onNoShow={vi.fn()}
    />
  );
  const { rerender } = render(tree());
  expect(screen.queryByRole('button', { name: /Cliente de teste/ })).not.toBeInTheDocument();
  rerender(tree('2026-12-31'));
  expect(screen.getByRole('button', { name: /Cliente de teste/ })).toBeVisible();
  // A primeira data válida dispara no máximo a carga inicial já existente.
  expect(onDateChange.mock.calls).toEqual([['2026-12-31']]);
});

it('mantém o filtro por profissional ao trocar de dia', () => {
  renderAgenda();
  chooseToday();
  fireEvent.click(screen.getByRole('button', { name: 'Por profissional' }));
  fireEvent.click(screen.getByRole('button', { name: /Qualquer profissional/ }));
  fireEvent.click(screen.getByRole('button', { name: /Ana Souza/ }));
  expect(screen.getByRole('button', { name: /Ana Souza/ })).toHaveTextContent('Ana Souza');
  fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }));
  // A visão por profissional continua ativa no dia seguinte (sem remontar).
  expect(screen.getByRole('button', { name: 'Por profissional' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  expect(screen.getByText('Visão por profissional')).toBeInTheDocument();
});

it('consulta hoje novamente ao voltar de amanhã', () => {
  const onDateChange = renderAgenda();
  const today = new Date();
  expect(onDateChange).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: /Cliente de teste/ })).not.toBeInTheDocument();
  chooseToday();
  fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }));
  fireEvent.click(screen.getByRole('button', { name: 'Voltar para hoje' }));
  expect(onDateChange.mock.calls).toEqual([
    [formatDateISO(today)],
    [formatDateISO(addDays(today, 1))],
    [formatDateISO(today)],
  ]);
});

it('abre a grade na data inicial e acompanha a virada do ano ao avançar um dia', () => {
  const onDateChange = renderAgenda('2026-12-31');
  expect(onDateChange).toHaveBeenCalledWith('2026-12-31');
  expect(screen.getByRole('button', { name: /Cliente de teste/ })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }));
  expect(onDateChange).toHaveBeenLastCalledWith('2027-01-01');
  expect(screen.getByRole('grid', { name: /janeiro 2027/i })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Trocar dia' }));
  expect(screen.getByRole('region', { name: 'Escolha o dia da agenda' })).toHaveFocus();
  expect(screen.getAllByRole('grid')).toHaveLength(1);
  expect(onDateChange).toHaveBeenCalledTimes(2);
});

it('exibe a madrugada herdada de quinta mesmo sem expediente próprio na sexta', () => {
  const date = '2027-01-01';
  const schedule = settings.schedule.map((day, index) => ({
    ...day,
    isOpen: index === 4,
    openTime: '20:00',
    closeTime: '02:00',
  }));
  renderAgenda(date, [{ ...appointment, date, time: '00:30' }], schedule);
  expect(screen.getByRole('button', { name: /Cliente de teste/ })).toBeVisible();
  expect(screen.queryByText('Salão fechado neste dia.')).not.toBeInTheDocument();
});

it('preserva horários simultâneos e separa os profissionais de agendamentos sem vínculo', () => {
  renderAgenda(appointment.date, [
    appointment,
    { ...appointment, id: 'any', customerName: 'Sem preferência', staffId: 'any' },
    { ...appointment, id: 'legacy', customerName: 'Profissional removido', staffId: 'old' },
    { ...appointment, id: 'void', customerName: 'Cancelado', status: 'cancelled' },
    { ...appointment, id: 'other', customerName: 'Outro dia', date: '2025-01-01' },
  ]);
  expect(screen.getByText('Cliente de teste')).toBeVisible();
  expect(screen.getByText('Sem preferência')).toBeVisible();
  expect(screen.getByText('Profissional removido')).toBeVisible();
  expect(screen.queryByText('Cancelado')).not.toBeInTheDocument();
  expect(screen.queryByText('Outro dia')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Por profissional' }));
  expect(screen.queryByText('Cliente de teste')).not.toBeInTheDocument();
  expect(screen.getByText('Sem preferência')).toBeVisible();
  expect(screen.getByText('Profissional removido')).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Qualquer profissional' }));
  fireEvent.click(screen.getByRole('button', { name: /Ana Souza/ }));
  expect(screen.getByText('Cliente de teste')).toBeVisible();
  expect(screen.queryByText('Sem preferência')).not.toBeInTheDocument();
  expect(screen.queryByText('Profissional removido')).not.toBeInTheDocument();
});

it('preserves the appointment on failure and blocks duplicate confirmation while pending', async () => {
  const user = userEvent.setup();
  let finish!: () => void;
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
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cancelar agendamento' })).not.toBeInTheDocument());
});
