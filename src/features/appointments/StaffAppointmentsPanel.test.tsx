/// <reference types="vitest/globals" />
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { StaffAppointmentsPanel } from './StaffAppointmentsPanel';

const permissions = vi.hoisted(() => ({ isOwnerOrAdmin: false, hasPermission: vi.fn() }));
const scheduling = vi.hoisted(() => ({
  loading: false,
  appointments: [],
  appointmentsState: 'ready',
  refreshAppointments: vi.fn(),
  loadAvailability: vi.fn(),
}));

vi.mock('../../contexts/SchedulingContext', () => ({ useScheduling: () => scheduling }));
vi.mock('../../contexts/BarbershopContext', () => ({
  useBarbershop: () => ({ staff: [], services: [], settings: {} }),
}));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user' } }) }));
vi.mock('../../contexts/BarbershopFiltersContext', () => ({
  useBarbershopFilters: () => ({ barbershopId: 'shop' }),
}));
vi.mock('../../hooks/usePermissions', () => ({ usePermissions: () => permissions }));
vi.mock('./AppointmentCalendar', () => ({
  AppointmentCalendar: (props: {
    initialDate?: string;
    openBookingFromShortcut: boolean;
    onCloseBookingShortcut: () => void;
    onDateChange: (date: string) => void;
  }) => (
    <div>
      <span>{props.initialDate ?? 'Mês'}</span>
      {props.openBookingFromShortcut && <button onClick={props.onCloseBookingShortcut}>Fechar</button>}
      <button onClick={() => props.onDateChange('2032-03-01')}>Dia seguinte</button>
    </div>
  ),
}));

function CurrentRoute() {
  const { search } = useLocation();
  return <output>{search}</output>;
}

function openAgenda(params: string) {
  render(
    <MemoryRouter initialEntries={['/app/appointments?' + params]}>
      <StaffAppointmentsPanel onNotify={vi.fn()} />
      <CurrentRoute />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  permissions.isOwnerOrAdmin = false;
});

it('usa uma data local válida e atualiza agenda e disponibilidade juntas', () => {
  openAgenda('date=2032-02-29&novo=1');
  expect(screen.getByText('2032-02-29')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Fechar' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Dia seguinte' }));
  expect(scheduling.refreshAppointments).toHaveBeenCalledWith('2032-03-01');
  expect(scheduling.loadAvailability).toHaveBeenCalledWith('2032-03-01');
});

it.each(['2031-02-29', '2026-12-31T10:00', 'invalida', ''])('ignora a data inválida %s', date => {
  openAgenda('date=' + date);
  expect(screen.getByText(new Intl.DateTimeFormat('en-CA').format(new Date()))).toBeInTheDocument();
});

it('remove apenas o atalho ao fechar o agendamento autorizado', () => {
  permissions.isOwnerOrAdmin = true;
  openAgenda('date=2032-02-29&novo=1');
  fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
  expect(screen.getByRole('status')).toHaveTextContent('?date=2032-02-29');
  expect(screen.queryByRole('button', { name: 'Fechar' })).not.toBeInTheDocument();
});
