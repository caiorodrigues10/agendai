import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReferenceImageUploader } from './ReferenceImageUploader';
import { referenceImagesApi } from '../../infra/referenceImagesApi';
import type { ReferenceImagesConfig } from '../../types';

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
const deletePendingMock = vi.mocked(referenceImagesApi.deletePending);
const updateCaptionMock = vi.mocked(referenceImagesApi.updatePendingCaption);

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

function jpegFile(name = 'unha.jpg', bytes = 1024): File {
  return new File([new Uint8Array(bytes)], name, { type: 'image/jpeg' });
}

/**
 * Solta arquivos na área de arrastar.
 *
 * O seletor de arquivos filtra por `accept` (o browser não deixa escolher
 * HEIC), mas o **arrastar** não passa por esse filtro — por isso a validação
 * do formato precisa existir no front (e o teste cobre esse caminho).
 */
function dropFiles(element: HTMLElement, files: File[]) {
  const dataTransfer = {
    files,
    items: files.map(file => ({ kind: 'file', type: file.type, getAsFile: () => file })),
    types: ['Files'],
  };
  fireEvent.drop(element, { dataTransfer });
}

function uploadResult(overrides: Partial<Awaited<ReturnType<typeof referenceImagesApi.upload>>> = {}) {
  return {
    id: 'img-1',
    uploadSessionId: 'session-1',
    uploadToken: 'token-1',
    caption: null,
    width: 800,
    height: 800,
    bytes: 1024,
    format: 'jpeg',
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    ...overrides,
  };
}

beforeEach(() => {
  uploadMock.mockReset();
  deletePendingMock.mockReset().mockResolvedValue(undefined);
  updateCaptionMock.mockReset().mockResolvedValue(undefined);
  // jsdom não implementa object URLs.
  if (!URL.createObjectURL) {
    URL.createObjectURL = vi.fn(() => 'blob:preview') as unknown as typeof URL.createObjectURL;
  }
  if (!URL.revokeObjectURL) {
    URL.revokeObjectURL = vi.fn() as unknown as typeof URL.revokeObjectURL;
  }
});

it('usa o rótulo do segmento (nunca genérico) e mostra o aviso de privacidade', () => {
  render(
    <ReferenceImageUploader
      barbershopId="shop-1"
      config={CONFIG}
      channel="PUBLIC"
    />
  );
  expect(screen.getByText('Referências de unha')).toBeInTheDocument();
  expect(screen.queryByText('Referências')).not.toBeInTheDocument();
  expect(screen.getByTestId('reference-images-privacy')).toHaveTextContent(
    'As imagens são vistas só pelo salão'
  );
});

it('envia a imagem e notifica a seleção (ids + sessão de upload)', async () => {
  const user = userEvent.setup();
  const onSelectionChange = vi.fn();
  uploadMock.mockResolvedValue(uploadResult());

  render(
    <ReferenceImageUploader
      barbershopId="shop-1"
      config={CONFIG}
      channel="PUBLIC"
      onSelectionChange={onSelectionChange}
    />
  );

  await user.upload(screen.getByTestId('reference-images-file-input'), jpegFile());

  await waitFor(() => expect(uploadMock).toHaveBeenCalledTimes(1));
  expect(uploadMock.mock.calls[0][0]).toMatchObject({
    barbershopId: 'shop-1',
    channel: 'PUBLIC',
  });
  await waitFor(() =>
    expect(onSelectionChange).toHaveBeenCalledWith({
      ids: ['img-1'],
      uploadSessionId: 'session-1',
    })
  );
  expect(screen.getByText('Enviada ✓')).toBeInTheDocument();
});

it('reaproveita a sessão de upload nas imagens seguintes (sessão única)', async () => {
  const user = userEvent.setup();
  uploadMock
    .mockResolvedValueOnce(uploadResult({ id: 'img-1' }))
    .mockResolvedValueOnce(uploadResult({ id: 'img-2' }));

  render(
    <ReferenceImageUploader barbershopId="shop-1" config={CONFIG} channel="PUBLIC" />
  );

  await user.upload(screen.getByTestId('reference-images-file-input'), [
    jpegFile('a.jpg'),
    jpegFile('b.jpg'),
  ]);

  await waitFor(() => expect(uploadMock).toHaveBeenCalledTimes(2));
  // A segunda imagem continua a sessão da primeira.
  expect(uploadMock.mock.calls[0][0].uploadSessionId).toBeFalsy();
  expect(uploadMock.mock.calls[1][0]).toMatchObject({
    uploadSessionId: 'session-1',
    uploadToken: 'token-1',
  });
});

it('mostra erro claro e permite tentar de novo só na imagem que falhou', async () => {
  const user = userEvent.setup();
  uploadMock
    .mockRejectedValueOnce(new Error('Não foi possível enviar a imagem agora.'))
    .mockResolvedValueOnce(uploadResult({ id: 'img-2' }));

  render(
    <ReferenceImageUploader barbershopId="shop-1" config={CONFIG} channel="PUBLIC" />
  );

  await user.upload(screen.getByTestId('reference-images-file-input'), [
    jpegFile('a.jpg'),
    jpegFile('b.jpg'),
  ]);

  await waitFor(() => expect(screen.getByTestId('reference-images-error')).toBeInTheDocument());
  expect(screen.getByTestId('reference-images-error')).toHaveTextContent(
    'Não foi possível enviar a imagem agora.'
  );

  // A segunda imagem foi bem-sucedida — a falha é só da primeira.
  expect(screen.getByText('Enviada ✓')).toBeInTheDocument();

  await user.click(screen.getByTestId('reference-images-retry'));
  await waitFor(() => expect(uploadMock).toHaveBeenCalledTimes(3));
});

it('recusa HEIC com mensagem clara e não chama a API', async () => {
  const heic = new File([new Uint8Array(64)], 'foto.heic', { type: 'image/heic' });

  render(
    <ReferenceImageUploader barbershopId="shop-1" config={CONFIG} channel="PUBLIC" />
  );

  dropFiles(screen.getByTestId('reference-images-dropzone'), [heic]);

  expect(await screen.findByTestId('reference-images-local-error')).toHaveTextContent(
    /HEIC não é aceito/i
  );
  expect(uploadMock).not.toHaveBeenCalled();
});

it('recusa arquivo acima do limite de tamanho', async () => {
  const user = userEvent.setup();
  const big = jpegFile('grande.jpg', CONFIG.maxBytes + 1);

  render(
    <ReferenceImageUploader barbershopId="shop-1" config={CONFIG} channel="PUBLIC" />
  );

  await user.upload(screen.getByTestId('reference-images-file-input'), big);

  expect(await screen.findByTestId('reference-images-local-error')).toHaveTextContent(/5 MB/i);
  expect(uploadMock).not.toHaveBeenCalled();
});

it('respeita o limite de 5 imagens por agendamento', async () => {
  const user = userEvent.setup();
  uploadMock.mockImplementation(async () => uploadResult({ id: `img-${Math.random()}` }));

  render(
    <ReferenceImageUploader barbershopId="shop-1" config={CONFIG} channel="PUBLIC" />
  );

  await user.upload(screen.getByTestId('reference-images-file-input'), [
    jpegFile('1.jpg'),
    jpegFile('2.jpg'),
    jpegFile('3.jpg'),
    jpegFile('4.jpg'),
    jpegFile('5.jpg'),
  ]);
  await waitFor(() => expect(screen.getAllByTestId('reference-images-item')).toHaveLength(5));

  // O seletor some (limite atingido) e o aviso é explícito.
  expect(screen.queryByTestId('reference-images-file-input')).not.toBeInTheDocument();
  expect(screen.getByTestId('reference-images-limit')).toHaveTextContent(
    'Você já enviou o máximo de 5 imagens.'
  );
  expect(screen.getAllByTestId('reference-images-item')).toHaveLength(5);
});

it('recusa com mensagem clara uma imagem além do limite (arrastar)', async () => {
  const user = userEvent.setup();
  uploadMock.mockImplementation(async () => uploadResult({ id: `img-${Math.random()}` }));

  render(
    <ReferenceImageUploader barbershopId="shop-1" config={CONFIG} channel="PUBLIC" />
  );

  await user.upload(screen.getByTestId('reference-images-file-input'), [
    jpegFile('1.jpg'),
    jpegFile('2.jpg'),
    jpegFile('3.jpg'),
    jpegFile('4.jpg'),
    jpegFile('5.jpg'),
  ]);
  await waitFor(() => expect(screen.getAllByTestId('reference-images-item')).toHaveLength(5));

  // Arrastar mais uma (o seletor já sumiu) → recusa explícita.
  dropFiles(screen.getByTestId('reference-images-dropzone'), [jpegFile('6.jpg')]);
  expect(await screen.findByTestId('reference-images-local-error')).toHaveTextContent(
    'Você pode enviar no máximo 5 imagens.'
  );
  expect(screen.getAllByTestId('reference-images-item')).toHaveLength(5);
});

it('atualiza a legenda da imagem enviada', async () => {
  const user = userEvent.setup();
  uploadMock.mockResolvedValue(uploadResult());

  render(
    <ReferenceImageUploader barbershopId="shop-1" config={CONFIG} channel="PUBLIC" />
  );

  await user.upload(screen.getByTestId('reference-images-file-input'), jpegFile());
  await waitFor(() => expect(uploadMock).toHaveBeenCalled());

  const caption = screen.getByTestId('reference-images-caption');
  await user.type(caption, 'unha quebrada');
  await user.tab();

  await waitFor(() =>
    expect(updateCaptionMock).toHaveBeenCalledWith('shop-1', 'img-1', 'token-1', 'unha quebrada')
  );
});

it('remove a imagem pendente no servidor quando o cliente desiste', async () => {
  const user = userEvent.setup();
  uploadMock.mockResolvedValue(uploadResult());

  render(
    <ReferenceImageUploader barbershopId="shop-1" config={CONFIG} channel="PUBLIC" />
  );

  await user.upload(screen.getByTestId('reference-images-file-input'), jpegFile());
  await waitFor(() => expect(uploadMock).toHaveBeenCalled());

  await user.click(screen.getByTestId('reference-images-remove'));

  await waitFor(() =>
    expect(deletePendingMock).toHaveBeenCalledWith('shop-1', 'img-1', 'token-1')
  );
  await waitFor(() => expect(screen.queryByTestId('reference-images-item')).not.toBeInTheDocument());
});
