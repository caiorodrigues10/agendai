import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { postsApi, type PostMedia } from '../../infra/postsApi';
import { GalleryManager } from './GalleryManager';

vi.mock('../../infra/postsApi', async importOriginal => {
  const actual = await importOriginal<typeof import('../../infra/postsApi')>();
  return {
    ...actual,
    postsApi: {
      ...actual.postsApi,
      listMedia: vi.fn(),
      uploadMedia: vi.fn(),
      updateMedia: vi.fn(),
      deleteMedia: vi.fn(),
    },
  };
});

vi.mock('../../contexts/BarbershopFiltersContext', () => ({
  useBarbershopFilters: () => ({ barbershopId: 'shop-1' }),
}));

const mockedPostsApi = vi.mocked(postsApi);

const PHOTO_A: PostMedia = {
  id: 'media-a',
  url: 'https://cdn.example.com/a.png',
  mimeType: 'image/png',
  size: 1000,
  createdAt: '2026-10-01T12:00:00.000Z',
  inGallery: true,
};
const PHOTO_B: PostMedia = { ...PHOTO_A, id: 'media-b', url: 'https://cdn.example.com/b.png' };

function fileInput(): HTMLInputElement {
  return document.querySelector('input[type="file"]') as HTMLInputElement;
}

function pngFile(name = 'foto.png') {
  return new File([new Uint8Array(16)], name, { type: 'image/png' });
}

/** Escolhe os arquivos e confirma o envio no modal de revisão. */
async function confirmUpload() {
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar' }));
  return dialog;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedPostsApi.listMedia.mockResolvedValue([]);
});

describe('GalleryManager — galeria do perfil', () => {
  it('lista só as fotos da galeria (inGallery=true), mais recentes primeiro', async () => {
    mockedPostsApi.listMedia.mockResolvedValue([PHOTO_B, PHOTO_A]);
    render(<GalleryManager />);
    await waitFor(() =>
      expect(mockedPostsApi.listMedia).toHaveBeenCalledWith('shop-1', { inGallery: true })
    );
    const images = await screen.findAllByAltText('Foto da galeria do perfil');
    expect(images).toHaveLength(2);
    expect(images[0]).toHaveAttribute('src', PHOTO_B.url);
    expect(images[1]).toHaveAttribute('src', PHOTO_A.url);
    expect(screen.getByText('2 de 30 fotos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /enviar fotos/i })).toHaveClass('min-h-11');
    for (const remove of screen.getAllByRole('button', { name: 'Remover foto da galeria' })) {
      expect(remove).toHaveClass(
        'min-h-11',
        'min-w-11',
        'focus-visible:outline-focus',
        'motion-reduce:transition-none'
      );
    }
  });

  it('mostra estado vazio quando ainda não há fotos', async () => {
    render(<GalleryManager />);
    expect(await screen.findByText('Envie a primeira foto do seu salão')).toBeInTheDocument();
    expect(screen.getAllByText(/aparecem em Publicações no seu perfil/i).length).toBeGreaterThan(0);
    expect(screen.getByText('0 de 30 fotos')).toBeInTheDocument();
    // Um único botão de envio (sem checkbox e sem opções extras).
    expect(screen.getAllByRole('button', { name: /enviar fotos/i })).toHaveLength(1);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('mostra erro e permite tentar novamente quando a listagem falha', async () => {
    mockedPostsApi.listMedia.mockRejectedValueOnce(new Error('boom'));
    render(<GalleryManager />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /não foi possível carregar a galeria/i
    );
    mockedPostsApi.listMedia.mockResolvedValueOnce([PHOTO_A]);
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('1 de 30 fotos')).toBeInTheDocument();
  });

  it('envia a foto para a galeria (inGallery=true) e atualiza a grade', async () => {
    mockedPostsApi.uploadMedia.mockResolvedValueOnce(PHOTO_B);
    render(<GalleryManager />);
    await screen.findByText('Envie a primeira foto do seu salão');
    fireEvent.change(fileInput(), { target: { files: [pngFile()] } });
    // A escolha abre o modal de revisão (nome e preço opcionais).
    await confirmUpload();
    await waitFor(() =>
      expect(mockedPostsApi.uploadMedia).toHaveBeenCalledWith('shop-1', expect.any(File), {
        inGallery: true,
      })
    );
    expect(await screen.findByAltText('Foto da galeria do perfil')).toBeInTheDocument();
    expect(screen.getByText('Foto enviada para a galeria do perfil.')).toBeInTheDocument();
  });

  it('envia vários arquivos em sequência com progresso', async () => {
    mockedPostsApi.uploadMedia.mockResolvedValueOnce(PHOTO_A).mockResolvedValueOnce(PHOTO_B);
    render(<GalleryManager />);
    await screen.findByText('Envie a primeira foto do seu salão');
    fireEvent.change(fileInput(), { target: { files: [pngFile('1.png'), pngFile('2.png')] } });
    await confirmUpload();
    await waitFor(() => expect(mockedPostsApi.uploadMedia).toHaveBeenCalledTimes(2));
    expect(mockedPostsApi.uploadMedia.mock.calls.map(c => c[0])).toEqual(['shop-1', 'shop-1']);
    expect(
      await screen.findByText('2 fotos enviadas para a galeria do perfil.')
    ).toBeInTheDocument();
  });

  it('mostra a mensagem do backend quando a galeria está cheia', async () => {
    mockedPostsApi.uploadMedia.mockRejectedValueOnce(
      new Error('Sua galeria já tem 30 fotos. Remova uma foto para enviar outra.')
    );
    render(<GalleryManager />);
    await screen.findByText('Envie a primeira foto do seu salão');
    fireEvent.change(fileInput(), { target: { files: [pngFile()] } });
    await confirmUpload();
    expect(await screen.findByText(/galeria já tem 30 fotos/i)).toBeInTheDocument();
  });

  it('no modal dá para nomear e precificar a foto antes de enviar', async () => {
    mockedPostsApi.uploadMedia.mockResolvedValueOnce(PHOTO_B);
    render(<GalleryManager />);
    await screen.findByText('Envie a primeira foto do seu salão');
    fireEvent.change(fileInput(), { target: { files: [pngFile()] } });

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Enviar fotos')).toBeInTheDocument();
    const title = within(dialog).getByLabelText('Nome do serviço (opcional)');
    // O rótulo do campo inclui o prefixo "R$" do CurrencyInput.
    const price = within(dialog).getByLabelText(/Preço \(opcional\)/);
    expect(title).toHaveAttribute('maxlength', '120');
    // Nome e preço são independentes: ambos opcionais, nada obrigatório aqui.
    expect(within(dialog).getByText(/nome e preço são opcionais/i)).toBeInTheDocument();

    fireEvent.change(title, { target: { value: 'Corte + barba' } });
    // CurrencyInput trabalha em dígitos de centavos: 4500 = R$ 45,00.
    fireEvent.change(price, { target: { value: '4500' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar' }));

    await waitFor(() =>
      expect(mockedPostsApi.uploadMedia).toHaveBeenCalledWith('shop-1', expect.any(File), {
        inGallery: true,
        title: 'Corte + barba',
        priceCents: 4500,
      })
    );
    expect(await screen.findByText('Foto enviada para a galeria do perfil.')).toBeInTheDocument();
  });

  it('fecha o modal com Esc sem enviar nada', async () => {
    render(<GalleryManager />);
    await screen.findByText('Envie a primeira foto do seu salão');
    fireEvent.change(fileInput(), { target: { files: [pngFile()] } });
    const dialog = await screen.findByRole('dialog');

    fireEvent.keyDown(dialog, { key: 'Escape' });

    expect(await screen.findByText('Envie a primeira foto do seu salão')).toBeInTheDocument();
    expect(mockedPostsApi.uploadMedia).not.toHaveBeenCalled();
  });

  it('galeria cheia: avisa e recusa o envio antes de chamar a API', async () => {
    const full = Array.from({ length: 30 }, (_, index) => ({
      ...PHOTO_A,
      id: `media-${index}`,
      url: `https://cdn.example.com/${index}.png`,
    }));
    mockedPostsApi.listMedia.mockResolvedValue(full);
    render(<GalleryManager />);
    await screen.findByText('30 de 30 fotos');
    fireEvent.change(fileInput(), { target: { files: [pngFile()] } });

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/só cabem mais 0/i);
    expect(within(dialog).getByRole('button', { name: 'Enviar' })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar' }));
    expect(mockedPostsApi.uploadMedia).not.toHaveBeenCalled();
  });

  it('a grade mostra nome e preço na faixa da foto, fora do botão de excluir', async () => {
    mockedPostsApi.listMedia.mockResolvedValue([
      { ...PHOTO_A, title: 'Corte + barba', priceCents: 4500 },
    ]);
    render(<GalleryManager />);
    await screen.findByAltText('Foto da galeria do perfil');

    const strip = screen.getByTestId('photo-details-strip');
    expect(strip).toHaveTextContent('Corte + barba');
    expect(strip).toHaveTextContent('R$ 45,00');
    // O strip não pode cobrir o botão de remover.
    const trash = screen.getByRole('button', { name: 'Remover foto da galeria' });
    expect(strip).not.toContainElement(trash);
  });

  it('editar detalhes abre o modal com os dados e salva via updateMedia', async () => {
    mockedPostsApi.listMedia.mockResolvedValue([
      { ...PHOTO_A, title: 'Corte', priceCents: 4500 },
    ]);
    mockedPostsApi.updateMedia.mockResolvedValue({ ...PHOTO_A, title: 'Barba', priceCents: 6000 });
    render(<GalleryManager />);
    fireEvent.click(await screen.findByRole('button', { name: 'Editar detalhes da foto Corte' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Editar detalhes da foto' })).toBeInTheDocument();
    const title = within(dialog).getByLabelText('Nome do serviço (opcional)');
    expect(title).toHaveValue('Corte');
    fireEvent.change(title, { target: { value: 'Barba' } });
    // CurrencyInput: 6000 dígitos = R$ 60,00 → 6000 centavos.
    fireEvent.change(within(dialog).getByLabelText(/Preço \(opcional\)/), {
      target: { value: '6000' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(mockedPostsApi.updateMedia).toHaveBeenCalledWith('media-a', {
        title: 'Barba',
        priceCents: 6000,
      })
    );
    expect(await screen.findByText('Detalhes da foto salvos.')).toBeInTheDocument();
  });

  it('exclui a foto com confirmação e some da grade', async () => {
    mockedPostsApi.listMedia.mockResolvedValue([PHOTO_A]);
    mockedPostsApi.deleteMedia.mockResolvedValueOnce({ success: true });
    render(<GalleryManager />);
    await waitFor(() => expect(screen.getByText('1 de 30 fotos')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Remover foto da galeria' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /remover/i }));
    await waitFor(() => expect(mockedPostsApi.deleteMedia).toHaveBeenCalledWith('media-a'));
    expect(await screen.findByText('Foto removida da galeria do perfil.')).toBeInTheDocument();
  });
});
