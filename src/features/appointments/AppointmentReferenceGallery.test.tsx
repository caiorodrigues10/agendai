import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppointmentReferenceGallery } from './AppointmentReferenceGallery';
import { referenceImagesApi, type ReferenceImageItem } from '../../infra/referenceImagesApi';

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

function image(overrides: Partial<ReferenceImageItem> = {}): ReferenceImageItem {
  return {
    id: 'img-1',
    appointmentId: 'appt-1',
    caption: 'unha quebrada',
    width: 800,
    height: 800,
    bytes: 1024,
    format: 'jpeg',
    status: 'ATTACHED',
    createdAt: new Date().toISOString(),
    url: 'https://res.cloudinary.com/demo/image/authenticated/s--abc--/referencia.jpg?sig=1',
    urlExpiresAt: new Date(Date.now() + 300_000).toISOString(),
    ...overrides,
  };
}

beforeEach(() => {
  listMock.mockReset();
  removeMock.mockReset().mockResolvedValue(undefined);
});

it('lista as imagens com URL assinada e abre o lightbox', async () => {
  const user = userEvent.setup();
  listMock.mockResolvedValue([image(), image({ id: 'img-2', caption: null })]);

  render(<AppointmentReferenceGallery appointmentId="appt-1" canDelete />);

  await waitFor(() => expect(listMock).toHaveBeenCalledWith('appt-1'));
  expect(await screen.findAllByTestId('reference-gallery-thumb')).toHaveLength(2);

  await user.click(screen.getAllByTestId('reference-gallery-thumb')[0]);
  const lightbox = await screen.findByTestId('reference-gallery-lightbox');
  expect(lightbox).toBeInTheDocument();
  expect(screen.getByText('unha quebrada')).toBeVisible();
  expect(screen.getByTestId('reference-gallery-download')).toHaveAttribute(
    'href',
    'https://res.cloudinary.com/demo/image/authenticated/s--abc--/referencia.jpg?sig=1'
  );
});

it('não renderiza nada quando o agendamento não tem imagens', async () => {
  listMock.mockResolvedValue([]);

  render(<AppointmentReferenceGallery appointmentId="appt-1" />);

  await waitFor(() => expect(listMock).toHaveBeenCalled());
  expect(screen.queryByTestId('reference-gallery')).not.toBeInTheDocument();
});

it('só o dono remove a imagem (LGPD) e a lista é atualizada', async () => {
  const user = userEvent.setup();
  listMock.mockResolvedValue([image()]);

  render(<AppointmentReferenceGallery appointmentId="appt-1" canDelete />);

  await user.click(await screen.findByTestId('reference-gallery-thumb'));
  await user.click(screen.getByTestId('reference-gallery-delete'));

  await waitFor(() => expect(removeMock).toHaveBeenCalledWith('appt-1', 'img-1'));
  await waitFor(() =>
    expect(screen.queryByTestId('reference-gallery-thumb')).not.toBeInTheDocument()
  );
});

it('funcionário (não dono) vê as imagens mas não tem o botão de remover', async () => {
  const user = userEvent.setup();
  listMock.mockResolvedValue([image()]);

  render(<AppointmentReferenceGallery appointmentId="appt-1" canDelete={false} />);

  await user.click(await screen.findByTestId('reference-gallery-thumb'));
  expect(screen.getByTestId('reference-gallery-lightbox')).toBeInTheDocument();
  expect(screen.queryByTestId('reference-gallery-delete')).not.toBeInTheDocument();
});
