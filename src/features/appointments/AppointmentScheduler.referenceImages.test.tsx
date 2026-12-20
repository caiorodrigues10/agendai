import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppointmentScheduler } from './AppointmentScheduler';
import { referenceImagesApi } from '../../infra/referenceImagesApi';
import { schedule, services, settings, staff } from './storyFixtures';
import type { ReferenceImagesConfig, ShopSettings } from '../../types';

// O agendamento não depende de cotação/ofertas — a rede é zerada.
vi.mock('../offers/usePricingQuote', () => ({
  usePricingQuote: () => ({ quote: null, loading: false }),
}));
vi.mock('../../infra/offersApi', () => ({
  offersApi: { listPublicOffers: vi.fn().mockResolvedValue({ combos: [], promotions: [] }) },
}));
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

const uploadMock = vi.mocked(referenceImagesApi.upload);
const listMock = vi.mocked(referenceImagesApi.list);
const getConfigMock = vi.mocked(referenceImagesApi.getConfig);

const BASE_CONFIG: ReferenceImagesConfig = {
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

function settingsWith(referenceImages: ReferenceImagesConfig | null): ShopSettings {
  return {
    ...settings,
    businessSegment: 'NAIL_STUDIO',
    schedule: schedule.map(day => ({ ...day, isOpen: true })),
    referenceImages,
  };
}

function renderScheduler(shopSettings: ShopSettings, onBook = vi.fn()) {
  render(
    <AppointmentScheduler
      services={services}
      staff={staff}
      settings={shopSettings}
      occupancy={[]}
      availableSlots={['10:00']}
      barbershopId="11111111-1111-4111-8111-111111111111"
      onBook={onBook}
    />
  );
  return onBook;
}

async function chooseAvailableDay(user: ReturnType<typeof userEvent.setup>) {
  const day = screen.getAllByRole('button').find(button =>
    button.hasAttribute('data-day-card') ||
    (button.classList.contains('rdp-day_button') && !button.hasAttribute('disabled'))
  );
  expect(day).toBeDefined();
  await user.click(day!);
}

beforeEach(() => {
  uploadMock.mockReset();
  listMock.mockReset();
  getConfigMock.mockReset();
  if (!URL.createObjectURL) {
    URL.createObjectURL = vi.fn(() => 'blob:preview') as unknown as typeof URL.createObjectURL;
  }
  if (!URL.revokeObjectURL) {
    URL.revokeObjectURL = vi.fn() as unknown as typeof URL.revokeObjectURL;
  }
});

it('não renderiza o bloco e não faz nenhuma chamada de rede quando o recurso está desligado', () => {
  renderScheduler(
    settingsWith({ ...BASE_CONFIG, enabled: false, segmentAvailable: false })
  );

  expect(screen.queryByTestId('reference-images-uploader')).not.toBeInTheDocument();
  expect(screen.queryByText('Referências de unha')).not.toBeInTheDocument();
  expect(uploadMock).not.toHaveBeenCalled();
  expect(listMock).not.toHaveBeenCalled();
  expect(getConfigMock).not.toHaveBeenCalled();
});

it('não renderiza o bloco quando o salão não devolve config (fail-safe = desligado)', () => {
  renderScheduler(settingsWith(null));

  expect(screen.queryByTestId('reference-images-uploader')).not.toBeInTheDocument();
  expect(uploadMock).not.toHaveBeenCalled();
  expect(listMock).not.toHaveBeenCalled();
});

it('só mostra o formulário e o bloco de referências após escolher o dia', async () => {
  const user = userEvent.setup();
  renderScheduler(settingsWith(BASE_CONFIG));

  expect(screen.getByRole('heading', { name: 'Escolha o dia' })).toBeInTheDocument();
  expect(screen.queryByTestId('reference-images-uploader')).not.toBeInTheDocument();
  await chooseAvailableDay(user);
  expect(screen.getByTestId('reference-images-uploader')).toBeInTheDocument();
  expect(screen.getByText('Referências de unha')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Alterar dia' }));
  expect(screen.getByRole('heading', { name: 'Escolha o dia' })).toBeInTheDocument();
});

it('envia as imagens anexadas no payload do agendamento', async () => {
  const user = userEvent.setup();
  uploadMock.mockResolvedValue({
    id: 'img-1',
    uploadSessionId: 'session-1',
    uploadToken: 'token-1',
    caption: null,
    width: 800,
    height: 800,
    bytes: 1024,
    format: 'jpeg',
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  });
  const onBook = vi.fn().mockResolvedValue({ manageToken: 'tok' });
  renderScheduler(settingsWith(BASE_CONFIG), onBook);
  await chooseAvailableDay(user);

  await user.upload(
    screen.getByTestId('reference-images-file-input'),
    new File([new Uint8Array(64)], 'unha.jpg', { type: 'image/jpeg' })
  );
  await waitFor(() => expect(uploadMock).toHaveBeenCalledTimes(1));

  // Preenche o formulário mínimo.
  await user.click(screen.getByText('Corte + Barba'));
  await user.click(screen.getByRole('button', { name: '10:00' }));
  await user.type(screen.getByPlaceholderText('Seu nome completo'), 'Maria Souza');
  await user.type(screen.getByPlaceholderText('WhatsApp (11) 99999-9999'), '11999999999');
  await user.click(screen.getByRole('button', { name: /Confirmar Agendamento/i }));

  await waitFor(() => expect(onBook).toHaveBeenCalledTimes(1));
  expect(onBook.mock.calls[0][0]).toMatchObject({
    referenceImageIds: ['img-1'],
    referenceImageUploadSessionId: 'session-1',
  });
});

it('agenda sem imagens quando o upload falha (a imagem é opcional)', async () => {
  const user = userEvent.setup();
  uploadMock.mockRejectedValue(new Error('Não foi possível enviar a imagem agora.'));
  const onBook = vi.fn().mockResolvedValue({ manageToken: 'tok' });
  renderScheduler(settingsWith(BASE_CONFIG), onBook);
  await chooseAvailableDay(user);

  await user.upload(
    screen.getByTestId('reference-images-file-input'),
    new File([new Uint8Array(64)], 'unha.jpg', { type: 'image/jpeg' })
  );
  await waitFor(() => expect(screen.getByTestId('reference-images-error')).toBeInTheDocument());

  await user.click(screen.getByText('Corte + Barba'));
  await user.click(screen.getByRole('button', { name: '10:00' }));
  await user.type(screen.getByPlaceholderText('Seu nome completo'), 'Maria Souza');
  await user.type(screen.getByPlaceholderText('WhatsApp (11) 99999-9999'), '11999999999');
  await user.click(screen.getByRole('button', { name: /Confirmar Agendamento/i }));

  await waitFor(() => expect(onBook).toHaveBeenCalledTimes(1));
  expect(onBook.mock.calls[0][0].referenceImageIds).toBeUndefined();
});

it('mostra a recusa do servidor junto ao botão e permite nova tentativa', async () => {
  const user = userEvent.setup();
  const onBook = vi.fn()
    .mockRejectedValueOnce(new Error('Estabelecimento temporariamente indisponível'))
    .mockResolvedValueOnce({ manageToken: 'tok' });
  renderScheduler(settingsWith(null), onBook);
  await chooseAvailableDay(user);
  await user.click(screen.getByText('Corte + Barba'));
  await user.click(screen.getByRole('button', { name: '10:00' }));
  await user.type(screen.getByPlaceholderText('Seu nome completo'), 'Maria Souza');
  await user.type(screen.getByPlaceholderText('WhatsApp (11) 99999-9999'), '11999999999');
  await user.click(screen.getByRole('button', { name: /Confirmar Agendamento/i }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Estabelecimento temporariamente indisponível');
  expect(screen.queryByText('Agendamento Confirmado!')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /Confirmar Agendamento/i }));
  await waitFor(() => expect(onBook).toHaveBeenCalledTimes(2));
  expect(await screen.findByText('Agendamento Confirmado!')).toBeInTheDocument();
});
