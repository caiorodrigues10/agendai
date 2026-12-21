/// <reference types="vitest/globals" />
import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { PageAppearancePanel } from './PageAppearancePanel';
import { pageThemeApi, type PageTheme } from '../../infra/pageThemeApi';
import { clearPageThemeCache } from './usePageTheme';

vi.mock('../../infra/pageThemeApi', () => ({
  pageThemeApi: {
    getPublic: vi.fn(),
    update: vi.fn(),
    uploadCover: vi.fn(),
    deleteCover: vi.fn(),
  },
}));

const shop = '11111111-1111-1111-1111-111111111111';

const savedTheme: PageTheme = {
  id: 'theme-1',
  barbershopId: shop,
  presetKey: 'esmeralda',
  accentColor: '#2CB58A',
  backgroundColor: '#0F1110',
  surfaceColor: '#1B1F1D',
  textColor: '#F2F5F3',
  textMutedColor: '#8B9990',
  radiusStyle: 'rounded',
  buttonStyle: 'filled',
  coverUrl: null,
  coverPublicId: null,
  coverOverlay: 40,
};

async function renderPanel(
  onNotify?: (message: string, type?: 'success' | 'error' | 'bot') => void
) {
  const utils = render(
    <PageAppearancePanel barbershopId={shop} shopName="Barba Nova" onNotify={onNotify} />
  );
  await screen.findByTestId('save-theme');
  return utils;
}

function setHex(fieldLabel: string, hex: string) {
  fireEvent.change(screen.getByLabelText(`${fieldLabel} (hex)`), { target: { value: hex } });
}

/** Valor de uma CSS variable aplicada no wrapper da prévia (tema escopado). */
function previewVar(name: string): string {
  return screen.getByTestId('theme-preview').style.getPropertyValue(name);
}

describe('PageAppearancePanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearPageThemeCache();
    vi.mocked(pageThemeApi.getPublic).mockResolvedValue(savedTheme);
    vi.mocked(pageThemeApi.update).mockImplementation(async (_id, payload) => ({
      ...savedTheme,
      ...payload,
    }));
  });

  it('carrega o tema salvo e reflete no preview', async () => {
    await renderPanel();
    expect(pageThemeApi.getPublic).toHaveBeenCalledWith(shop);
    const preview = screen.getByTestId('theme-preview');
    expect(preview).toHaveAttribute('data-radius', 'rounded');
    expect(previewVar('--ag-accent')).toBe('#2CB58A');
  });

  it('muda a cor de destaque e o preview acompanha em tempo real', async () => {
    await renderPanel();
    setHex('Cor de destaque', '#A78BFA');
    expect(previewVar('--ag-accent')).toBe('#A78BFA');
    expect(screen.getByTestId('dirty-warning')).toBeInTheDocument();
  });

  it('avisa sobre destaque com pouco contraste sem bloquear o salvamento', async () => {
    await renderPanel();
    setHex('Cor de destaque', '#080808');

    expect(await screen.findByText('Essa cor tem pouco contraste com o fundo')).toBeInTheDocument();
    expect(screen.getByTestId('contrast-status').textContent).toContain(
      'você ainda pode salvar'
    );
    expect(screen.getByTestId('save-theme')).toBeEnabled();
  });

  it('aplica uma paleta pronta ao clicar no preset', async () => {
    await renderPanel();
    fireEvent.click(screen.getByTestId('preset-claro'));
    expect(screen.getByTestId('theme-preview')).toHaveAttribute('data-ag-shop-theme');
    expect(previewVar('--ag-accent')).toBe('#1C7E61');
  });

  it('bloqueia Salvar e mostra o par reprovado quando o contraste falha', async () => {
    await renderPanel();
    setHex('Cor do texto', '#0F1110'); // igual ao fundo → contraste 1:1

    const status = screen.getByTestId('contrast-status');
    await waitFor(() => expect(status.textContent).toContain('Texto × Fundo'));
    expect(status.textContent).toContain('Contraste insuficiente');
    expect(screen.getByTestId('save-theme')).toBeDisabled();
  });

  it('a sugestão de contraste corrige a cor e reabilita o Salvar', async () => {
    await renderPanel();
    setHex('Cor do texto', '#0F1110');
    const suggestion = await screen.findByTestId('suggestion-text-background');
    fireEvent.click(suggestion);

    await waitFor(() => expect(screen.getByTestId('save-theme')).toBeEnabled());
    fireEvent.click(screen.getByTestId('save-theme'));

    await waitFor(() => expect(pageThemeApi.update).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(pageThemeApi.update).mock.calls[0][1];
    expect(payload.textColor).toMatch(/^#(FFFFFF|000000)$/);
  });

  it('Restaurar padrão volta as cores ao tema atual salvo', async () => {
    await renderPanel();
    setHex('Cor de destaque', '#A78BFA');
    expect(screen.getByTestId('dirty-warning')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('restore-defaults'));
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar' }));

    await waitFor(() => expect(screen.queryByTestId('dirty-warning')).toBeNull());
    expect(previewVar('--ag-accent')).toBe('#2CB58A');
  });

  it('salva o tema no backend e limpa o estado sujo', async () => {
    await renderPanel();
    setHex('Cor de destaque', '#A78BFA');
    fireEvent.click(screen.getByTestId('save-theme'));

    await waitFor(() => expect(pageThemeApi.update).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByTestId('dirty-warning')).toBeNull());
    const payload = vi.mocked(pageThemeApi.update).mock.calls[0][1];
    expect(payload).toMatchObject({ accentColor: '#A78BFA', coverOverlay: 40 });
  });

  it('sem tema salvo, parte do visual padrão (zero regressão)', async () => {
    vi.mocked(pageThemeApi.getPublic).mockResolvedValue(null);
    await renderPanel();
    expect(previewVar('--ag-accent')).toBe('#2CB58A');
    expect(screen.getByTestId('save-theme')).toBeDisabled(); // nada alterado ainda
  });

  it('mover o enquadramento marca sujo e envia coverFocalX/Y no save', async () => {
    vi.mocked(pageThemeApi.getPublic).mockResolvedValue({
      ...savedTheme,
      coverUrl:
        'https://res.cloudinary.com/x/image/upload/v17/agendaja/11111111-1111-1111-1111-111111111111/cover/cover.jpg',
      coverPublicId: 'agendaja/11111111-1111-1111-1111-111111111111/cover/cover',
      coverFocalX: 50,
      coverFocalY: 50,
      coverWidth: 1600,
      coverHeight: 1067,
    });
    const notify = vi.fn();
    await renderPanel(notify);
    expect(screen.getByTestId('cover-focal-value')).toHaveTextContent('50% · 50%');
    expect(screen.getByTestId('save-theme')).toBeDisabled(); // nada alterado ainda

    // Setas do teclado (passo 2).
    fireEvent.keyDown(screen.getByTestId('cover-focal-editor'), { key: 'ArrowRight' });
    expect(screen.getByTestId('cover-focal-value')).toHaveTextContent('52% · 50%');
    expect(screen.getByTestId('dirty-warning')).toBeInTheDocument();
    expect(screen.getByTestId('save-theme')).toBeEnabled();

    // Atalho "Topo" → 50% · 20%.
    fireEvent.click(screen.getByTestId('cover-focal-top'));
    expect(screen.getByTestId('cover-focal-value')).toHaveTextContent('50% · 20%');

    fireEvent.click(screen.getByTestId('save-theme'));
    await waitFor(() => expect(pageThemeApi.update).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(pageThemeApi.update).mock.calls[0][1];
    expect(payload).toMatchObject({ coverFocalX: 50, coverFocalY: 20 });
    await waitFor(() => expect(screen.queryByTestId('dirty-warning')).toBeNull());
    expect(notify).toHaveBeenCalledWith('Aparência salva');
  });

  it('erro no save mostra a mensagem real no toast e mantém o rascunho sujo', async () => {
    vi.mocked(pageThemeApi.getPublic).mockResolvedValue({
      ...savedTheme,
      coverUrl:
        'https://res.cloudinary.com/x/image/upload/v17/agendaja/11111111-1111-1111-1111-111111111111/cover/cover.jpg',
      coverPublicId: 'agendaja/11111111-1111-1111-1111-111111111111/cover/cover',
      coverFocalX: 50,
      coverFocalY: 50,
      coverWidth: 1600,
      coverHeight: 1067,
    });
    vi.mocked(pageThemeApi.update).mockRejectedValueOnce(
      new Error('Saldo do salão não permite salvar agora')
    );
    const notify = vi.fn();
    await renderPanel(notify);

    fireEvent.keyDown(screen.getByTestId('cover-focal-editor'), { key: 'ArrowRight' });
    fireEvent.click(screen.getByTestId('save-theme'));

    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith('Saldo do salão não permite salvar agora', 'error')
    );
    expect(pageThemeApi.update).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('dirty-warning')).toBeInTheDocument(); // rascunho preservado
    expect(screen.getByTestId('save-theme')).toBeEnabled();
  });

  it('Restaurar padrão zera o enquadramento salvo para 50% · 50%', async () => {
    vi.mocked(pageThemeApi.getPublic).mockResolvedValue({
      ...savedTheme,
      coverUrl:
        'https://res.cloudinary.com/x/image/upload/v17/agendaja/11111111-1111-1111-1111-111111111111/cover/cover.jpg',
      coverPublicId: 'agendaja/11111111-1111-1111-1111-111111111111/cover/cover',
      coverFocalX: 46,
      coverFocalY: 4,
      coverWidth: 1600,
      coverHeight: 1067,
    });
    await renderPanel();
    expect(screen.getByTestId('cover-focal-value')).toHaveTextContent('46% · 4%');

    fireEvent.click(screen.getByTestId('cover-focal-top')); // deixa sujo
    expect(screen.getByTestId('dirty-warning')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('restore-defaults'));
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar' }));

    await waitFor(() =>
      expect(screen.getByTestId('cover-focal-value')).toHaveTextContent('50% · 50%')
    );
  });

  it('mantém UM save-theme e UM restore-defaults no DOM', async () => {
    await renderPanel();
    expect(screen.getAllByTestId('save-theme')).toHaveLength(1);
    expect(screen.getAllByTestId('restore-defaults')).toHaveLength(1);
  });

  it('barra de ações fica sticky no fim da seção no celular', async () => {
    await renderPanel();
    const bar = screen.getByTestId('appearance-action-bar');
    expect(bar).toHaveClass('sticky', 'order-last');
    expect(bar.className).toContain('bottom-[calc(4.75rem+env(safe-area-inset-bottom))]');
    // acima da navegação inferior (nunca fixed: a animação de página tem transform)
    expect(bar.className).not.toContain('fixed');
    // "Ver prévia" existe só abaixo de lg
    expect(screen.getByTestId('open-preview')).toHaveClass('lg:hidden', 'min-h-11');
  });
});

describe('PageAppearancePanel — passos recolhíveis no celular', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearPageThemeCache();
    vi.mocked(pageThemeApi.getPublic).mockResolvedValue(savedTheme);
    vi.mocked(pageThemeApi.update).mockImplementation(async (_id, payload) => ({
      ...savedTheme,
      ...payload,
    }));
  });

  it('mostra os 5 passos numerados com resumo do que está escolhido', async () => {
    await renderPanel();

    const palette = screen.getByTestId('step-toggle-palette');
    expect(palette).toHaveAttribute('aria-expanded', 'true');
    expect(palette).toHaveTextContent('Escolha o estilo');
    expect(palette).toHaveTextContent('Esmeralda');

    const cover = screen.getByTestId('step-toggle-cover');
    expect(cover).toHaveAttribute('aria-expanded', 'false');
    expect(cover).toHaveTextContent('Foto de capa');
    expect(cover).toHaveTextContent('Sem capa');

    const mode = screen.getByTestId('step-toggle-mode');
    expect(mode).toHaveAttribute('aria-expanded', 'false');
    expect(mode).toHaveTextContent('Claro ou escuro');
    expect(mode).toHaveTextContent('Automático');

    const shape = screen.getByTestId('step-toggle-shape');
    expect(shape).toHaveAttribute('aria-expanded', 'false');
    expect(shape).toHaveTextContent('Formato dos botões');
    expect(shape).toHaveTextContent('Arredondado · Preenchido');

    const colors = screen.getByTestId('step-toggle-colors');
    expect(colors).toHaveAttribute('aria-expanded', 'false');
    expect(colors).toHaveTextContent('Ajustar cada cor (opcional)');

    // conteúdo dos passos fechados continua MONTADO (só escondido por CSS)
    expect(screen.getByLabelText('Cor de destaque (hex)')).toBeInTheDocument();
    expect(screen.getByTestId('cover-dropzone')).toBeInTheDocument();
  });

  it('abre um passo por vez e mantém o conteúdo montado', async () => {
    await renderPanel();
    fireEvent.click(screen.getByTestId('step-toggle-colors'));

    expect(screen.getByTestId('step-toggle-mode')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('step-toggle-colors')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Cor de destaque (hex)')).toBeInTheDocument();

    // tocar de novo recolhe
    fireEvent.click(screen.getByTestId('step-toggle-colors'));
    expect(screen.getByTestId('step-toggle-colors')).toHaveAttribute('aria-expanded', 'false');
  });

  it('passo Cores: amostras no celular e só o editor escolhido fica visível', async () => {
    await renderPanel();
    fireEvent.click(screen.getByTestId('step-toggle-colors'));

    const group = screen.getByRole('group', { name: 'Escolha a cor para editar' });
    expect(within(group).getAllByRole('button')).toHaveLength(5);

    expect(screen.getByTestId('color-sample-accentColor')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('color-editor-accentColor')).not.toHaveClass('hidden');
    expect(screen.getByTestId('color-editor-textColor')).toHaveClass('hidden', 'sm:block');
    expect(screen.getByTestId('color-editor-backgroundColor')).toHaveClass('hidden', 'sm:block');

    fireEvent.click(screen.getByTestId('color-sample-textColor'));
    expect(screen.getByTestId('color-sample-textColor')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('color-sample-accentColor')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('color-editor-textColor')).not.toHaveClass('hidden');
    expect(screen.getByTestId('color-editor-accentColor')).toHaveClass('hidden', 'sm:block');

    // rótulos "(hex)" intactos — os testes os usam via getByLabelText
    expect(screen.getByLabelText('Cor de destaque (hex)')).toBeInTheDocument();
    expect(screen.getByLabelText('Cor do texto (hex)')).toBeInTheDocument();
    // amostras somem do layout a partir de sm
    expect(group).toHaveClass('sm:hidden');
  });

  it('botão "Ver prévia" abre a prévia em tela cheia no modo Mobile', async () => {
    await renderPanel();
    fireEvent.click(screen.getByTestId('open-preview'));

    const dialog = await screen.findByRole('dialog', { name: 'Prévia da página' });
    expect(within(dialog).getByTestId('preview-modal-device-mobile')).toBeInTheDocument();
    expect(within(dialog).getByTestId('preview-modal-variant-light')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
