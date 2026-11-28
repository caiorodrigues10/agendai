import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { postsApi, type DesignCatalog, type PostDesign } from '../../infra/postsApi';
import { ApiError } from '../../infra/apiClient';
import { PostEditor } from './PostEditor';
import type { FeedPost } from '../../types';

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
    },
  };
});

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
    promo: { maxChars: 80, canHide: true, canMove: true },
    validity: { maxChars: 40, canHide: true, canMove: true },
  },
  vocabulary: {},
  heroIcon: 'scissors',
  thumbnailUrl: null,
  commercialBlocks: ['services', 'price', 'promo', 'validity'],
};

const secondDesign: PostDesign = {
  ...design,
  key: 'barbershop-grafite',
  version: 2,
  layoutId: 'grafite',
};

function catalog(
  advertisingRestricted = false,
  designs: PostDesign[] = [design],
): DesignCatalog {
  return {
    segment: advertisingRestricted ? 'LAW_FIRM' : 'BARBERSHOP',
    designs: designs.map(item => ({
      ...item,
      commercialBlocks: advertisingRestricted ? ['services'] : item.commercialBlocks,
    })),
    etag: '"etag-1"',
    advertisingRestricted,
    icons: ['scissors'],
  };
}

function draft() {
  localStorage.setItem(
    'agendai:post-draft:user1:barber1:new',
    JSON.stringify({
      version: 2,
      savedAt: Date.now(),
      objectiveId: 'fill-slots',
      // Campos legados podem existir em rascunhos v2; são ignorados na leitura.
      templateKey: 'agenda-aberta',
      paletteKey: 'brand',
      title: 'Título legado',
      ctaText: 'CTA legado',
      secondaryMediaId: 'media-old',
      priceItems: [{ name: 'Corte', price: '45' }],
      businessName: 'Salão legado',
      format: 'portrait',
      postMode: 'both',
      type: 'announcement',
      content: 'Legenda',
      primaryMediaId: null,
      designKey: design.key,
      designVersion: design.version,
      designContent: {
        headline: 'Mensagem do rascunho',
        whatsapp: null,
        address: '   ',
      },
      designOverrides: {
        colors: { accent: '#ffaa00' },
        textScale: 1.1,
      },
    }),
  );
}

function renderEditor(post: FeedPost | null = null) {
  const props: Parameters<typeof PostEditor>[0] = {
    post,
    barbershopId: 'barber1',
    userId: 'user1',
    mediaLibrary: [],
    onClose: vi.fn(),
    onSaved: vi.fn(),
    showToast: vi.fn(),
    onMediaUploaded: vi.fn(),
  };
  render(<PostEditor {...props} />);
  return props;
}

function oldPost(): FeedPost {
  return {
    id: 'post-1',
    type: 'announcement',
    content: 'Legenda antiga',
    createdAt: Date.now(),
    likes: 0,
    status: 'draft',
    format: 'portrait',
    designKey: design.key,
    designVersion: design.version,
    designContent: {
      headline: 'Post antigo normalizado',
      cta: 'Agendar',
    },
  };
}

async function findDesignHeadline() {
  await screen.findByRole('heading', { name: 'Conteúdo' });
  return screen.findByLabelText(/Título principal/);
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.mocked(postsApi.listDesigns).mockResolvedValue(catalog());
  vi.mocked(postsApi.previewDesign).mockResolvedValue({
    imageUrl: 'data:image/jpeg;base64,preview',
    warnings: [],
    suggestions: {},
    width: 540,
  });
  vi.mocked(postsApi.create).mockResolvedValue({ id: 'post-1' } as never);
  vi.mocked(postsApi.update).mockResolvedValue({ id: 'post-1' } as never);
});

describe('PostEditor — Design v3', () => {
  it('restaura e persiste o estado de design do rascunho local sem campos legados', async () => {
    draft();
    renderEditor();

    const headline = await findDesignHeadline();
    expect(headline).toHaveValue('Mensagem do rascunho');

    await waitFor(() => {
      const persisted = JSON.parse(localStorage.getItem('agendai:post-draft:user1:barber1:new')!);
      expect(persisted.designKey).toBe(design.key);
      expect(persisted.designVersion).toBe(design.version);
      expect(persisted.designContent.headline).toBe('Mensagem do rascunho');
      expect(persisted.designContent.whatsapp).toBeNull();
      expect(persisted.designOverrides.colors.accent).toBe('#ffaa00');
      expect(persisted).not.toHaveProperty('templateKey');
      expect(persisted).not.toHaveProperty('paletteKey');
      expect(persisted).not.toHaveProperty('title');
      expect(persisted).not.toHaveProperty('ctaText');
      expect(persisted).not.toHaveProperty('secondaryMediaId');
      expect(persisted).not.toHaveProperty('priceItems');
      expect(persisted).not.toHaveProperty('businessName');
    });
  });

  it('salva chave, versão, conteúdo compacto e overrides do design', async () => {
    draft();
    renderEditor();
    await findDesignHeadline();

    fireEvent.click(screen.getByRole('button', { name: 'Rascunho' }));

    await waitFor(() => expect(postsApi.create).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(postsApi.create).mock.calls[0][0];
    expect(payload).toEqual(expect.objectContaining({
      barbershopId: 'barber1',
      designKey: design.key,
      designVersion: design.version,
      designContent: {
        headline: 'Mensagem do rascunho',
        whatsapp: null,
      },
      designOverrides: {
        colors: { accent: '#FFAA00' },
        textScale: 1.1,
      },
    }));
    expect(payload).not.toHaveProperty('templateKey');
    expect(payload).not.toHaveProperty('paletteKey');
    expect(payload).not.toHaveProperty('designOptions');
    expect(payload).not.toHaveProperty('priceSplit');
    expect(payload).not.toHaveProperty('title');
    expect(payload).not.toHaveProperty('ctaText');
    expect(payload).not.toHaveProperty('secondaryMediaId');
  });

  it('usa a restrição comercial do servidor e não oferece promoção', async () => {
    vi.mocked(postsApi.listDesigns).mockResolvedValue(catalog(true));
    draft();
    renderEditor();

    await findDesignHeadline();
    expect(screen.getByRole('button', { name: 'Serviços' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Promoção' })).not.toBeInTheDocument();
  });

  it('semeia post antigo pelo designContent normalizado e permite trocar o estilo', async () => {
    vi.mocked(postsApi.listDesigns).mockResolvedValue(catalog(false, [design, secondDesign]));
    renderEditor(oldPost());

    const headline = await findDesignHeadline();
    expect(headline).toHaveValue('Post antigo normalizado');

    const secondStyle = screen.getByRole('button', { name: 'Selecionar estilo Grafite' });
    fireEvent.click(secondStyle);

    await waitFor(() => expect(secondStyle).toHaveAttribute('aria-pressed', 'true'));
    expect(headline).toHaveValue('Post antigo normalizado');
  });

  it('atualiza post antigo pelo contrato Design v3, sem payload legado', async () => {
    renderEditor(oldPost());
    await findDesignHeadline();

    fireEvent.click(screen.getByRole('button', { name: 'Rascunho' }));

    await waitFor(() => expect(postsApi.update).toHaveBeenCalledTimes(1));
    const [id, payload] = vi.mocked(postsApi.update).mock.calls[0];
    expect(id).toBe('post-1');
    expect(payload).toEqual(expect.objectContaining({
      designKey: design.key,
      designVersion: design.version,
      designContent: {
        headline: 'Post antigo normalizado',
        cta: 'Agendar',
      },
    }));
    expect(payload).not.toHaveProperty('templateKey');
    expect(payload).not.toHaveProperty('paletteKey');
    expect(payload).not.toHaveProperty('designOptions');
    expect(payload).not.toHaveProperty('priceSplit');
  });
});

describe('PostEditor — aviso de glifos não suportados (espelho do motor)', () => {
  it('avisa enquanto o dono digita caracteres sem glifo na fonte', async () => {
    draft();
    renderEditor();
    const headline = await findDesignHeadline();
    expect(screen.queryByTestId('glyph-warning')).toBeNull();

    fireEvent.change(headline, { target: { value: '💈 Corte hoje ✂️' } });

    const warning = await screen.findByTestId('glyph-warning');
    expect(warning).toHaveTextContent('não têm letra na fonte do post');
    expect(warning).toHaveTextContent('💈');
    expect(warning).toHaveTextContent('✂️');
  });

  it('não avisa quando todo o texto tem glifo', async () => {
    draft();
    renderEditor();
    const headline = await findDesignHeadline();

    fireEvent.change(headline, { target: { value: 'Corte & Barba R$ 45,00 — hoje' } });

    await waitFor(() => expect(screen.queryByTestId('glyph-warning')).toBeNull());
  });
});

describe('PostEditor — restrição comercial e blocos sem dado', () => {
  it('LAW_FIRM: o editor não mostra campo de preço nem promoção/validade', async () => {
    vi.mocked(postsApi.listDesigns).mockResolvedValue(catalog(true));
    draft();
    renderEditor();
    await findDesignHeadline();

    expect(screen.queryByRole('button', { name: 'Promoção' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Serviços' }));
    // O painel é carregado sob demanda (React.lazy).
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar serviço' }));
    expect(await screen.findByLabelText('Nome do serviço 1')).toBeInTheDocument();
    expect(screen.queryByLabelText('Preço do serviço 1')).toBeNull();
    expect(screen.queryByLabelText(/Preço/)).toBeNull();
    expect(screen.queryByLabelText(/Validade/)).toBeNull();
  });

  it('barbearia sem promoção: a prévia é pedida sem bloco de promo/combo/preço', async () => {
    draft();
    renderEditor();
    await findDesignHeadline();

    await waitFor(() => expect(postsApi.previewDesign).toHaveBeenCalled());
    const payload = vi.mocked(postsApi.previewDesign).mock.calls.at(-1)![0];
    expect(payload.data).not.toHaveProperty('promo');
    expect(payload.data).not.toHaveProperty('validUntil');
    expect(payload.data?.services ?? []).toEqual([]);
    expect(JSON.stringify(payload)).not.toContain('priceSplit');
    expect(JSON.stringify(payload)).not.toContain('priceItems');
  });
});

describe('PostEditor — falhas recuperáveis do Design v3', () => {
  it('404 do catálogo abre retry, sem fallback legado', async () => {
    draft();
    vi.mocked(postsApi.listDesigns).mockRejectedValue(
      new ApiError('Rota não encontrada', 404),
    );
    renderEditor();

    expect(await screen.findByText('Não foi possível carregar os estilos.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Selecionar modelo' })).not.toBeInTheDocument();
    expect(postsApi.previewDesign).not.toHaveBeenCalled();
  });

  it('5xx do catálogo mostra retry e preserva o rascunho de design', async () => {
    draft();
    vi.mocked(postsApi.listDesigns).mockRejectedValue(
      new ApiError('Servidor indisponível', 503),
    );
    renderEditor();

    const retry = await screen.findByRole('button', { name: 'Tentar novamente' });

    const persisted = JSON.parse(localStorage.getItem('agendai:post-draft:user1:barber1:new')!);
    expect(persisted.designKey).toBe(design.key);
    expect(persisted.designContent.headline).toBe('Mensagem do rascunho');

    vi.mocked(postsApi.listDesigns).mockResolvedValue(catalog());
    fireEvent.click(retry);
    await findDesignHeadline();
    expect(postsApi.listDesigns).toHaveBeenCalledTimes(2);
  });

  it('falha de rede mostra retry e mantém o rascunho', async () => {
    draft();
    vi.mocked(postsApi.listDesigns).mockRejectedValue(
      new TypeError('Failed to fetch'),
    );
    renderEditor();

    await screen.findByRole('button', { name: 'Tentar novamente' });
    const persisted = JSON.parse(localStorage.getItem('agendai:post-draft:user1:barber1:new')!);
    expect(persisted.designContent.headline).toBe('Mensagem do rascunho');
  });

  it('404 da prévia oferece retry e preserva o rascunho', async () => {
    draft();
    vi.mocked(postsApi.previewDesign).mockRejectedValue(
      new ApiError('Rota não encontrada', 404),
    );
    renderEditor();
    await findDesignHeadline();

    const retryButtons = await screen.findAllByRole('button', {
      name: /Rota não encontrada.*tentar novamente/i,
    });
    const retry = retryButtons[0];
    const persisted = JSON.parse(localStorage.getItem('agendai:post-draft:user1:barber1:new')!);
    expect(persisted.designContent.headline).toBe('Mensagem do rascunho');

    vi.mocked(postsApi.previewDesign).mockResolvedValue({
      imageUrl: 'data:image/jpeg;base64,preview',
      warnings: [],
      suggestions: {},
      width: 540,
    });
    fireEvent.click(retry);
    await waitFor(() => {
      const previews = screen.getAllByAltText('Prévia do post');
      expect(previews.length).toBeGreaterThan(0);
      expect(previews.every(preview => preview.getAttribute('src') === 'data:image/jpeg;base64,preview')).toBe(true);
    });
  });

  it.each([
    ['5xx', new ApiError('Servidor indisponível', 503)],
    ['rede', new TypeError('Failed to fetch')],
  ])('falha de %s da prévia oferece retry e preserva o rascunho', async (_kind, error) => {
    draft();
    vi.mocked(postsApi.previewDesign).mockRejectedValue(error);
    renderEditor();
    await findDesignHeadline();

    const retryButtons = await screen.findAllByRole('button', {
      name: /tentar novamente/i,
    });
    const persisted = JSON.parse(localStorage.getItem('agendai:post-draft:user1:barber1:new')!);
    expect(persisted.designContent.headline).toBe('Mensagem do rascunho');

    vi.mocked(postsApi.previewDesign).mockResolvedValue({
      imageUrl: 'data:image/jpeg;base64,preview',
      warnings: [],
      suggestions: {},
      width: 540,
    });
    fireEvent.click(retryButtons[0]);
    await waitFor(() => {
      const previews = screen.getAllByAltText('Prévia do post');
      expect(previews.length).toBeGreaterThan(0);
      expect(previews.every(preview => preview.getAttribute('src') === 'data:image/jpeg;base64,preview')).toBe(true);
    });
  });

  it('erro ao salvar mantém o rascunho e não troca de editor', async () => {
    draft();
    const props = renderEditor();
    await findDesignHeadline();

    vi.mocked(postsApi.create).mockRejectedValue(
      new ApiError('Servidor indisponível', 503),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Rascunho' }));

    await waitFor(() => {
      expect(props.showToast).toHaveBeenCalledWith(
        expect.stringMatching(/servidor indisponível/i),
        'error',
      );
    });
    const persisted = JSON.parse(localStorage.getItem('agendai:post-draft:user1:barber1:new')!);
    expect(persisted.designContent.headline).toBe('Mensagem do rascunho');
    expect(screen.getByRole('heading', { name: 'Conteúdo' })).toBeInTheDocument();
  });
});
