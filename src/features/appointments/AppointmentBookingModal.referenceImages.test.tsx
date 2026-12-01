import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppointmentBookingModal } from './AppointmentBookingModal';
import { referenceImagesApi } from '../../infra/referenceImagesApi';
import { schedule, services, settings, staff } from './storyFixtures';
import type { ReferenceImagesConfig, ShopSettings } from '../../types';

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

const CONFIG: ReferenceImagesConfig = {
  enabled: true,
  segmentAvailable: true,
  ownerEnabled: null,
  label: 'Foto do seu pet',
  segmentLabel: 'Petshop',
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
    businessSegment: 'PETSHOP',
    schedule: schedule.map(day => ({ ...day, isOpen: true })),
    referenceImages,
  };
}

function renderModal(shopSettings: ShopSettings, onBook = vi.fn()) {
  render(
    <AppointmentBookingModal
      services={services}
      staff={staff}
      settings={shopSettings}
      occupancy={[]}
      barbershopId="11111111-1111-4111-8111-111111111111"
      onBook={onBook}
      onClose={vi.fn()}
    />
  );
  return onBook;
}

beforeEach(() => {
  uploadMock.mockReset();
  if (!URL.createObjectURL) {
    URL.createObjectURL = vi.fn(() => 'blob:preview') as unknown as typeof URL.createObjectURL;
  }
  if (!URL.revokeObjectURL) {
    URL.revokeObjectURL = vi.fn() as unknown as typeof URL.revokeObjectURL;
  }
});

it('não renderiza o bloco quando o recurso está desligado', () => {
  renderModal(settingsWith({ ...CONFIG, enabled: false }));

  expect(screen.queryByTestId('reference-images-uploader')).not.toBeInTheDocument();
});

it('renderiza o bloco no canal OWNER e envia as imagens no agendamento', async () => {
  const user = userEvent.setup();
  uploadMock.mockResolvedValue({
    id: 'img-owner',
    uploadSessionId: 'session-owner',
    uploadToken: 'token-owner',
    caption: null,
    width: 800,
    height: 800,
    bytes: 1024,
    format: 'jpeg',
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  });
  const onBook = vi.fn().mockResolvedValue(undefined);
  renderModal(settingsWith(CONFIG), onBook);

  expect(screen.getByTestId('reference-images-uploader')).toBeInTheDocument();
  expect(screen.getByText('Foto do seu pet')).toBeInTheDocument();

  await user.upload(
    screen.getByTestId('reference-images-file-input'),
    new File([new Uint8Array(64)], 'pet.jpg', { type: 'image/jpeg' })
  );
  await waitFor(() => expect(uploadMock).toHaveBeenCalledTimes(1));
  expect(uploadMock.mock.calls[0][0]).toMatchObject({ channel: 'OWNER' });

  await user.click(screen.getByText('Corte + Barba'));
  await user.click(screen.getByRole('button', { name: '09:00' }));
  await user.type(screen.getByPlaceholderText('Nome completo'), 'João Pet');
  await user.type(screen.getByPlaceholderText('WhatsApp (11) 99999-9999'), '11999999999');
  await user.click(screen.getByRole('button', { name: /Confirmar agendamento/i }));

  await waitFor(() => expect(onBook).toHaveBeenCalledTimes(1));
  expect(onBook.mock.calls[0][0]).toMatchObject({
    referenceImageIds: ['img-owner'],
    referenceImageUploadSessionId: 'session-owner',
  });
});
