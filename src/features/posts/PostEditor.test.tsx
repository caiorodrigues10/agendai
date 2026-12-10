import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { PostEditor, type PostEditorProps } from './PostEditor';
import { PostPreviewBox } from './PostPreviewBox';
import { postsApi, type DesignCatalog, type PostDesign, type PostMedia } from '../../infra/postsApi';
import { optimizeImageIfNeeded } from './optimizeImage';

vi.mock('../../infra/postsApi', async importOriginal => {
  const actual = await importOriginal<typeof import('../../infra/postsApi')>();
  return {
    ...actual,
    postsApi: {
      ...actual.postsApi,
      listDesigns: vi.fn(),
      previewDesign: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      publish: vi.fn(),
      uploadMedia: vi.fn(),
      deleteMedia: vi.fn(),
      listMedia: vi.fn(),
    },
  };
});

vi.mock('./optimizeImage', async importOriginal => {
  const actual = await importOriginal<typeof import('./optimizeImage')>();
  // Por padrão é identidade (comportamento original); testes específicos
  // sobrescrevem para simular a otimização de fotos grandes.
  return { ...actual, optimizeImageIfNeeded: vi.fn(async (file: File) => file) };
});

const mockedPostsApi = vi.mocked(postsApi);
const mockedOptimize = vi.mocked(optimizeImageIfNeeded);

const design: PostDesign = {
  key: 'barbershop-ouro-escuro',
  version: 1,
  layoutId: 'ouro-escuro',
  variant: {
    paletteId: 'dourado',
    fontPair: 'anton-barlow',
    motif: 'lines',
    photoTreatment: 'full',
    density: 'full',
  },
  slots: {},
  editable: {
    businessName: { maxChars: 120, canHide: true, canMove: true },
    headline: { maxChars: 200, canHide: false, canMove: true },
    services: { maxChars: 500, canHide: true, canMove: true },
  },
  vocabulary: {},
  heroIcon: 'scissors',
  thumbnailUrl: null,
  commercialBlocks: ['services', 'price'],
};

const catalog: DesignCatalog = {
  segment: 'BARBERSHOP',
  designs: [design],
  etag: '"etag-1"',
  advertisingRestricted: false,
  icons: ['scissors'],
};

function renderEditor(overrides: Partial<PostEditorProps> = {}) {
  const props: PostEditorProps = {
    post: null,
    barbershopId: 'barber1',
    userId: 'user1',
    mediaLibrary: [],
    onClose: vi.fn(),
    onSaved: vi.fn(),
    showToast: vi.fn(),
    onMediaUploaded: vi.fn(),
    ...overrides,
  };
  render(<PostEditor {...props} />);
  return props;
}

/** Abre o editor Design v3 pulando a tela de objetivo. */
async function openEditor(overrides: Partial<PostEditorProps> = {}) {
  const props = renderEditor(overrides);
  fireEvent.click(await screen.findByText('Divulgar serviço'));
  await screen.findByRole('heading', { name: 'Conteúdo' });
  return props;
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  mockedPostsApi.listDesigns.mockResolvedValue(catalog);
  mockedPostsApi.previewDesign.mockResolvedValue({
    imageUrl: 'data:image/jpeg;base64,preview',
    warnings: [],
    suggestions: {},
    width: 540,
  });
  mockedPostsApi.create.mockResolvedValue({ id: 'post-1' } as never);
  mockedPostsApi.update.mockResolvedValue({ id: 'post-1' } as never);
});

describe('PostEditor — fluxo exclusivo do Design v3', () => {
  it('pede o objetivo e abre somente o gerador de estilos', async () => {
    renderEditor();

    expect(screen.getByText('Qual o objetivo do post?')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Selecionar modelo' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Divulgar serviço'));
    expect(await screen.findByRole('heading', { name: 'Conteúdo' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Estilos do segmento' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Selecionar modelo' })).not.toBeInTheDocument();
  });

  it('oferece acesso à prévia também no celular', async () => {
    await openEditor();
    const toggle = screen.getByText('Ver prévia do post');
    expect(toggle.closest('details')).toHaveClass('lg:hidden');
    expect(toggle.tagName).toBe('SUMMARY');
  });

  it('não oferece agendamento nem upload de vídeo', async () => {
    await openEditor();
    expect(screen.queryByRole('button', { name: 'Agendar publicação' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Data e horário da publicação')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Agendar' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rascunho' })).toBeInTheDocument();
    expect(document.querySelector('input[type="file"][accept*="video"]')).toBeNull();
  });

  it('permite escolher o formato manualmente', async () => {
    await openEditor();
    fireEvent.click(screen.getByRole('button', { name: /Story/ }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Story/ }).className).toContain('border-accent');
    });
    expect(screen.getByRole('button', { name: /Retrato/ }).className).not.toContain('border-accent');
  });

  it('bloqueia a rolagem da página e fecha primeiro o seletor ao pressionar Escape', async () => {
    const previous = document.body.style.overflow;
    const props = await openEditor();
    expect(screen.getByRole('dialog', { name: 'Editor de publicação' })).toHaveAttribute('aria-modal', 'true');
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.click(screen.getByRole('button', { name: 'Escolher foto da biblioteca' }));
    await screen.findByRole('dialog', { name: 'Escolher foto' });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Escolher foto' })).not.toBeInTheDocument();
    expect(props.onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(previous).not.toBeUndefined();
  });
});

describe('PostPreviewBox — formato', () => {
  it('preserva aspect ratio 9:16 com maxWidth limitado pela altura da tela', () => {
    const { container } = render(<PostPreviewBox format="story" previewUrl={null} />);
    const box = container.firstChild as HTMLElement;
    expect(box).toHaveClass('aspect-[9/16]');
    // `min(303.75px, …)`: a largura máxima nunca ultrapassa 303.75px e, em
    // tela baixa, encolhe mantendo 9:16 (303.75 / 540 = 0.5625).
    expect(box.style.maxWidth).toMatch(/^min\(303\.75px, calc\(/);
    expect(box.style.maxWidth).toContain('* 0.5625)');
    expect(box.style.maxHeight).toBe('540px');
  });

  it('usa object-contain na imagem de prévia', () => {
    render(<PostPreviewBox format="portrait" previewUrl="https://cdn.example.com/p.png" />);
    expect(screen.getByAltText('Prévia do post')).toHaveClass('object-contain');
  });
});

// ─── Biblioteca de fotos do Design v3 ───────────────────────────

const MEDIA_A: PostMedia = {
  id: 'media-a',
  url: 'https://cdn.example.com/a.png',
  mimeType: 'image/png',
  size: 1000,
  createdAt: '2026-10-01T12:00:00.000Z',
  inGallery: false,
};
const MEDIA_B: PostMedia = {
  id: 'media-b',
  url: 'https://cdn.example.com/b.png',
  mimeType: 'image/png',
  size: 1000,
  createdAt: '2026-10-02T12:00:00.000Z',
  inGallery: false,
};

function pngFile(name = 'foto.png', bytes = 16) {
  return new File([new Uint8Array(bytes)], name, { type: 'image/png' });
}

function imageInput() {
  return document.querySelector('input[type="file"][accept*="image/jpeg"]') as HTMLInputElement;
}

/**
 * Espelha o PostsManager: a biblioteca vive em estado e responde a
 * onMediaUploaded/onMediaRemoved (sem isso o efeito de reconciliação limpa o
 * id recém-enviado, já que a prop ficaria defasada).
 */
function MediaHarness({
  initial,
  editorProps,
}: {
  initial: PostMedia[];
  editorProps: Omit<PostEditorProps, 'mediaLibrary' | 'onMediaUploaded' | 'onMediaRemoved'>;
}) {
  const [library, setLibrary] = useState<PostMedia[]>(initial);
  return (
    <PostEditor
      {...editorProps}
      mediaLibrary={library}
      onMediaUploaded={media => setLibrary(previous => [media, ...previous])}
      onMediaRemoved={id => setLibrary(previous => previous.filter(item => item.id !== id))}
    />
  );
}

function renderHarness(initial: PostMedia[], overrides: Partial<PostEditorProps> = {}) {
  const props: Omit<PostEditorProps, 'mediaLibrary' | 'onMediaUploaded' | 'onMediaRemoved'> = {
    post: null,
    barbershopId: 'barber1',
    userId: 'user1',
    onClose: vi.fn(),
    onSaved: vi.fn(),
    showToast: vi.fn(),
    ...overrides,
  };
  render(<MediaHarness initial={initial} editorProps={props} />);
  return props;
}

async function openMediaPicker(overrides: Partial<PostEditorProps> = {}) {
  const props = await openEditor(overrides);
  fireEvent.click(screen.getByRole('button', { name: 'Escolher foto da biblioteca' }));
  return props;
}

async function openHarnessMediaPicker(initial: PostMedia[], overrides: Partial<PostEditorProps> = {}) {
  const props = renderHarness(initial, overrides);
  fireEvent.click(await screen.findByText('Divulgar serviço'));
  await screen.findByRole('heading', { name: 'Conteúdo' });
  fireEvent.click(screen.getByRole('button', { name: 'Escolher foto da biblioteca' }));
  return props;
}

describe('PostEditor — biblioteca de fotos', () => {
  it('limpa id órfão do rascunho e avisa quando a foto não está na biblioteca', async () => {
    localStorage.setItem(
      'agendai:post-draft:user1:barber1:new',
      JSON.stringify({
        version: 2,
        savedAt: Date.now(),
        objectiveId: 'fill-slots',
        format: 'portrait',
        postMode: 'both',
        type: 'haircut',
        content: '',
        primaryMediaId: 'ghost-id',
        designKey: design.key,
        designVersion: design.version,
      }),
    );
    const props = renderEditor();
    await screen.findByRole('heading', { name: 'Conteúdo' });

    await waitFor(() => {
      expect(props.showToast).toHaveBeenCalledWith(
        expect.stringMatching(/não está mais disponível/),
        'error',
      );
    });
  });

  it('mostra estado vazio acionável no picker quando não há fotos', async () => {
    await openMediaPicker();
    expect(await screen.findByText(/envie a primeira foto do seu salão/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^enviar foto$/i })).toBeInTheDocument();
    expect(screen.queryByText(/nenhuma foto na biblioteca/i)).not.toBeInTheDocument();
  });

  it('exibe diálogo acessível com role/aria-modal e fecha ao clicar no fundo', async () => {
    await openMediaPicker({ mediaLibrary: [MEDIA_A] });
    const dialog = await screen.findByRole('dialog', { name: 'Escolher foto' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: 'Fechar seletor de fotos' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar seletor de fotos' }));
    expect(screen.queryByRole('dialog', { name: 'Escolher foto' })).not.toBeInTheDocument();
  });

  it('seleciona foto da biblioteca no slot principal', async () => {
    await openMediaPicker({ mediaLibrary: [MEDIA_A, MEDIA_B] });
    const thumb = await screen.findByRole('button', { name: 'Foto 1' });
    expect(thumb).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(thumb);
    expect(screen.queryByRole('dialog', { name: 'Escolher foto' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Foto do post' })).toHaveTextContent('Foto 1');
  });

  it('mostra skeleton no picker enquanto mediaLoading está ativo', async () => {
    await openMediaPicker({ mediaLibrary: [MEDIA_A], mediaLoading: true });
    expect(screen.getByRole('dialog', { name: 'Escolher foto' })).toBeInTheDocument();
    expect(screen.getByLabelText('Carregando fotos')).toBeInTheDocument();
  });

  it('mostra erro de carregamento da biblioteca com botão de retry', async () => {
    const onRetryMedia = vi.fn();
    await openMediaPicker({ mediaLibrary: [], mediaError: true, onRetryMedia });
    expect(screen.getByRole('alert')).toHaveTextContent(/não foi possível carregar a biblioteca/i);
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(onRetryMedia).toHaveBeenCalled();
  });

  it('modal "Escolher foto" não tem checkbox, filtro de galeria nem estrela', async () => {
    await openMediaPicker({ mediaLibrary: [MEDIA_A, MEDIA_B] });
    await screen.findByRole('dialog', { name: 'Escolher foto' });
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Galeria' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Todas' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /galeria/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Foto 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Foto 2' })).toBeInTheDocument();
  });

  it('envia inGallery: false no upload (foto do post não vai para a galeria do perfil)', async () => {
    mockedPostsApi.uploadMedia.mockResolvedValueOnce(MEDIA_A);
    await openHarnessMediaPicker([]);
    fireEvent.change(imageInput(), { target: { files: [pngFile()] } });
    await waitFor(() =>
      expect(mockedPostsApi.uploadMedia).toHaveBeenCalledWith('barber1', expect.any(File), { inGallery: false }),
    );
  });

  it('exclui foto da biblioteca via diálogo de confirmação e limpa o slot', async () => {
    mockedPostsApi.deleteMedia.mockResolvedValue(undefined);
    const props = await openMediaPicker({ mediaLibrary: [MEDIA_A] });
    fireEvent.click(await screen.findByRole('button', { name: 'Foto 1' }));

    fireEvent.click(screen.getByRole('button', { name: 'Escolher foto da biblioteca' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remover foto 1 da biblioteca' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(/no post/i);
    fireEvent.click(screen.getByRole('button', { name: 'Remover' }));
    await waitFor(() => expect(mockedPostsApi.deleteMedia).toHaveBeenCalledWith('media-a'));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(props.showToast).toHaveBeenCalledWith('Foto removida da biblioteca.');
  });

  it('mostra mensagem amigável quando o upload falha', async () => {
    const props = await openMediaPicker();
    await screen.findByText(/envie a primeira foto/i);
    mockedPostsApi.uploadMedia.mockRejectedValueOnce(new Error('A imagem é muito grande. O limite é de 5 MB por arquivo.'));
    fireEvent.change(imageInput(), { target: { files: [pngFile()] } });
    await waitFor(() =>
      expect(props.showToast).toHaveBeenCalledWith(
        expect.stringMatching(/muito grande/i),
        'error',
      ),
    );
    const [message] = vi.mocked(props.showToast).mock.calls.at(-1)!;
    expect(message).not.toMatch(/^{|^</);
  });

  it('rejeita arquivo não suportado (gif) antes de chamar a API', async () => {
    const props = await openMediaPicker();
    await screen.findByText(/envie a primeira foto/i);
    const gif = new File([new Uint8Array(16)], 'anim.gif', { type: 'image/gif' });
    fireEvent.change(imageInput(), { target: { files: [gif] } });
    await waitFor(() =>
      expect(props.showToast).toHaveBeenCalledWith(
        expect.stringMatching(/formato inválido/i),
        'error',
      ),
    );
    expect(mockedPostsApi.uploadMedia).not.toHaveBeenCalled();
  });

  it('otimiza foto acima de 5 MB no navegador e envia o arquivo otimizado', async () => {
    const optimized = new File([new Uint8Array(32)], 'otimizada.jpg', { type: 'image/jpeg' });
    mockedOptimize.mockResolvedValueOnce(optimized);
    mockedPostsApi.uploadMedia.mockResolvedValueOnce(MEDIA_A);
    await openMediaPicker();
    await screen.findByText(/envie a primeira foto/i);
    const big = new File([new Uint8Array(6 * 1024 * 1024)], 'celular.png', { type: 'image/png' });
    fireEvent.change(imageInput(), { target: { files: [big] } });
    await waitFor(() => expect(mockedOptimize).toHaveBeenCalledWith(big));
    await waitFor(() =>
      expect(mockedPostsApi.uploadMedia).toHaveBeenCalledWith('barber1', optimized, { inGallery: false }),
    );
  });

  it('multi-upload: se uma falha, as outras sobem e o resumo lista o que falhou', async () => {
    mockedPostsApi.uploadMedia
      .mockResolvedValueOnce(MEDIA_A)
      .mockRejectedValueOnce(new Error('A imagem parece inválida ou corrompida.'))
      .mockResolvedValueOnce(MEDIA_B);
    const props = await openMediaPicker();
    await screen.findByText(/envie a primeira foto/i);
    fireEvent.change(imageInput(), { target: { files: [pngFile('1.png'), pngFile('2.png'), pngFile('3.png')] } });
    await waitFor(() => expect(mockedPostsApi.uploadMedia).toHaveBeenCalledTimes(3));
    await waitFor(() =>
      expect(props.showToast).toHaveBeenCalledWith(
        expect.stringMatching(/1 de 3 fotos não foram enviadas.*2\.png.*corrompida/i),
        'error',
      ),
    );
  });

  it('rejeita imagem com lado menor que 600px quando o navegador informa dimensões', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 500, height: 282, close: vi.fn() }));
    try {
      const props = await openMediaPicker();
      await screen.findByText(/envie a primeira foto/i);
      fireEvent.change(imageInput(), { target: { files: [pngFile('pequena.png')] } });
      await waitFor(() =>
        expect(props.showToast).toHaveBeenCalledWith(
          expect.stringMatching(/pelo menos 600px/),
          'error',
        ),
      );
      expect(mockedPostsApi.uploadMedia).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('envia 1 arquivo: fecha o picker e seleciona no slot', async () => {
    mockedPostsApi.uploadMedia.mockResolvedValueOnce(MEDIA_A);
    const props = await openHarnessMediaPicker([]);
    fireEvent.change(imageInput(), { target: { files: [pngFile()] } });
    await waitFor(() =>
      expect(mockedPostsApi.uploadMedia).toHaveBeenCalledWith('barber1', expect.any(File), { inGallery: false }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Escolher foto' })).not.toBeInTheDocument());
    expect(screen.getByRole('combobox', { name: 'Foto do post' })).toHaveTextContent('Foto 1');
    expect(props.onSaved).not.toHaveBeenCalled();
  });

  it('envia vários arquivos: contador "Enviando X de Y", picker aberto e seleção manual', async () => {
    let finishSecond!: (media: PostMedia) => void;
    mockedPostsApi.uploadMedia
      .mockResolvedValueOnce(MEDIA_A)
      .mockImplementationOnce(() => new Promise(resolve => { finishSecond = resolve; }));
    await openHarnessMediaPicker([]);
    fireEvent.change(imageInput(), { target: { files: [pngFile('1.png'), pngFile('2.png')] } });
    await waitFor(() => expect(screen.getAllByText('Enviando 2 de 2…').length).toBeGreaterThan(0));
    finishSecond(MEDIA_B);
    await waitFor(() => expect(mockedPostsApi.uploadMedia).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('dialog', { name: 'Escolher foto' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Foto 1' }));
    expect(screen.getByRole('combobox', { name: 'Foto do post' })).toHaveTextContent('Foto 1');
  });
});
