import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppointmentCalendar } from './AppointmentCalendar';
import { referenceImagesApi } from '../../infra/referenceImagesApi';
import { schedule, services, settings, staff } from './storyFixtures';
import { formatDateISO } from '../../utils/schedulingUtils';
import type { Appointment, ReferenceImagesConfig, ShopSettings } from '../../types';

vi.mock('./AppointmentBookingModal', () => ({ AppointmentBookingModal: () => null }));
vi.mock('../../infra/referenceImagesApi', () => ({
  referenceImagesApi: {
    upload: vi.fn(),
    deletePending: vi.fn(),
    updatePendingCaption: vi.fn(),
    list: vi.fn(),
    remove: vi.fn(),
    getConfig: vi.fn(),
    updateSettings: vi.fn(),
  },
}));

const listMock = vi.mocked(referenceImagesApi.list);
const removeMock = vi.mocked(referenceImagesApi.remove);

const CONFIG: ReferenceImagesConfig = {
  enabled: true,
  segmentAvailable: true,
  ownerEnabled: null,
  label: 'Referências de unha',
  segmentLabel: 'Manicure e nails',
  maxImages: 5,
  maxBytes: 5 * 1024 * 1024,
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  allowedFormats: ['jpeg', 'png', 'webp'],
  maxCaptionLength: 140,
  maxDimension: 6000,
  privacyNotice: 'As imagens são vistas só pelo salão e apagadas depois do atendimento.',
  heicSupported: false,
};

function appointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'appt-1',
    customerName: 'Cliente de teste',
    whatsapp: '11999999999',
    serviceId: services[0].id,
    staffId: staff[0].id,
    date: formatDateISO(new Date()),
    time: '10:00',
    createdAt: Date.now(),
    status: 'confirmed',
    ...overrides,
  };
}

function renderCalendar(
  appointments: Appointment[],
  referenceImages: ReferenceImagesConfig | null,
  currentUserRole: 'OWNER' | 'EMPLOYEE' = 'OWNER',
  chooseDate = true
) {
  const shopSettings: ShopSettings = {
    ...settings,
    businessSegment: 'NAIL_STUDIO',
    schedule: schedule.map(day => ({ ...day, isOpen: true })),
    referenceImages,
  };
  render(
    <AppointmentCalendar
      appointments={appointments}
      services={services}
      staff={staff}
      settings={shopSettings}
      currentUserId={staff[0].id}
      currentUserRole={currentUserRole}
      occupancy={[]}
      onBook={vi.fn()}
      onCancel={vi.fn()}
      onCheckIn={vi.fn()}
      onNoShow={vi.fn()}
    />
  );
  if (chooseDate) {
    const day = document.querySelector<HTMLButtonElement>('.ag-calendar .rdp-selected .rdp-day_button');
    expect(day).not.toBeNull();
    fireEvent.click(day!);
  }
}

it('mostra o calendário antes dos agendamentos e revela o dia escolhido', () => {
  renderCalendar([appointment()], CONFIG, 'OWNER', false);
  expect(screen.getByRole('region', { name: 'Escolha o dia da agenda' })).toBeVisible();
  expect(screen.queryByRole('button', { name: /Cliente de teste/ })).not.toBeInTheDocument();

  const day = document.querySelector<HTMLButtonElement>('.ag-calendar .rdp-selected .rdp-day_button');
  expect(day).not.toBeNull();
  fireEvent.click(day!);
  expect(screen.getByRole('button', { name: /Cliente de teste/ })).toBeVisible();
});

beforeEach(() => {
  listMock.mockReset().mockResolvedValue([]);
  removeMock.mockReset().mockResolvedValue(undefined);
});

it('mostra o indicador discreto no card quando o agendamento tem imagens', () => {
  renderCalendar([appointment({ referenceImagesCount: 2 })], CONFIG);

  const indicator = screen.getByTestId('appointment-reference-indicator');
  expect(indicator).toHaveTextContent('2');
  expect(indicator).toHaveAttribute('title', '2 imagem(ns) de referência');
});

it('não mostra o indicador quando o agendamento não tem imagens', () => {
  renderCalendar([appointment({ referenceImagesCount: 0 })], CONFIG);

  expect(screen.queryByTestId('appointment-reference-indicator')).not.toBeInTheDocument();
});

it('carrega a galeria só quando o dono abre o agendamento', async () => {
  const user = userEvent.setup();
  renderCalendar([appointment({ referenceImagesCount: 1 })], CONFIG);

  expect(listMock).not.toHaveBeenCalled();

  await user.click(screen.getAllByRole('button', { name: /Cliente de teste/ })[0]);
  await waitFor(() => expect(listMock).toHaveBeenCalledWith('appt-1'));
});

it('não faz nenhuma chamada de rede quando o recurso está desligado e não há imagens', async () => {
  const user = userEvent.setup();
  renderCalendar([appointment({ referenceImagesCount: 0 })], {
    ...CONFIG,
    enabled: false,
    segmentAvailable: false,
  });

  await user.click(screen.getAllByRole('button', { name: /Cliente de teste/ })[0]);
  expect(listMock).not.toHaveBeenCalled();
});
