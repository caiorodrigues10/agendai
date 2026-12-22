/// <reference types="vitest/globals" />
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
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

function BackButton() {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)}>Voltar</button>;
}

function openAgenda(params: string) {
  render(
    <MemoryRouter initialEntries={['/app/appointments?' + params]}>
      <StaffAppointmentsPanel onNotify={vi.fn()} />
      <CurrentRoute />
      <BackButton />
    </MemoryRouter>
  );
}

function openAgendaHistory(entries: string[], initialIndex: number) {
  render(
    <MemoryRouter initialEntries={entries} initialIndex={initialIndex}>
      <StaffAppointmentsPanel onNotify={vi.fn()} />
      <CurrentRoute />
      <BackButton />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  permissions.isOwnerOrAdmin = false;
});

it('usa uma data local válida (bissexto) e atualiza agenda e disponibilidade uma vez por troca', () => {
  openAgenda('date=2032-02-29&novo=1');
  expect(screen.getByText('2032-02-29')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Fechar' })).not.toBeInTheDocument();
  // Link com data: exatamente uma atualização por recurso na abertura.
  expect(scheduling.refreshAppointments.mock.calls).toEqual([['2032-02-29']]);
  expect(scheduling.loadAvailability.mock.calls).toEqual([['2032-02-29']]);

  fireEvent.click(screen.getByRole('button', { name: 'Dia seguinte' }));
  // A troca sincroniza a URL preservando `novo=1` e carrega a nova data uma vez.
  expect(screen.getByRole('status')).toHaveTextContent('date=2032-03-01');
  expect(screen.getByRole('status')).toHaveTextContent('novo=1');
  expect(scheduling.refreshAppointments.mock.calls).toEqual([['2032-02-29'], ['2032-03-01']]);
  expect(scheduling.loadAvailability.mock.calls).toEqual([['2032-02-29'], ['2032-03-01']]);
});

it('sem data válida, abre o calendário sem forçar hoje nem carregar recursos', () => {
  openAgenda('');
  expect(screen.getByText('Mês')).toBeInTheDocument();
  expect(scheduling.refreshAppointments).not.toHaveBeenCalled();
  expect(scheduling.loadAvailability).not.toHaveBeenCalled();
});

it.each(['2031-02-29', '2026-12-31T10:00', 'invalida', ''])('ignora a data inválida %s', date => {
  openAgenda('date=' + date);
  expect(screen.getByText('Mês')).toBeInTheDocument();
  expect(scheduling.refreshAppointments).not.toHaveBeenCalled();
  expect(scheduling.loadAvailability).not.toHaveBeenCalled();
});

it('voltar restaura a data anterior da URL e recarrega só esse dia', () => {
  openAgendaHistory(
    ['/app/appointments?date=2032-02-29', '/app/appointments?date=2032-03-01'],
    1
  );
  expect(screen.getByText('2032-03-01')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
  expect(screen.getByText('2032-02-29')).toBeInTheDocument();
  expect(scheduling.refreshAppointments.mock.calls).toEqual([['2032-03-01'], ['2032-02-29']]);
  expect(scheduling.loadAvailability.mock.calls).toEqual([['2032-03-01'], ['2032-02-29']]);
});

it('remove apenas o atalho ao fechar o agendamento autorizado', () => {
  permissions.isOwnerOrAdmin = true;
  openAgenda('date=2032-02-29&novo=1');
  fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
  expect(screen.getByRole('status')).toHaveTextContent('?date=2032-02-29');
  expect(screen.queryByRole('button', { name: 'Fechar' })).not.toBeInTheDocument();
});
