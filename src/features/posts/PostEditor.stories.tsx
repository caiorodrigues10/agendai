import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { fn, userEvent, within } from 'storybook/test';
import { PostEditor } from './PostEditor';
import type { DesignCatalog, PostDesign, PostMedia } from '../../infra/postsApi';

const json = (data: unknown) => HttpResponse.json({ success: true, data });

/** Thumbnail/preview embutido no próprio story: nada de URL externa no snapshot. */
const svg = (bg: string, accent = '#2cb58a') =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="900"><rect width="720" height="900" fill="${bg}"/><circle cx="360" cy="320" r="170" fill="${accent}" opacity="0.55"/><rect x="110" y="620" width="500" height="110" rx="20" fill="#0f1110" opacity="0.6"/></svg>`
  )}`;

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
  thumbnailUrl: svg('#16352a'),
  commercialBlocks: ['services', 'price', 'promo', 'validity'],
};

const secondDesign: PostDesign = {
  ...design,
  key: 'barbershop-grafite',
  version: 1,
  layoutId: 'grafite',
  thumbnailUrl: svg('#1c2233', '#60a5fa'),
};

const catalog: DesignCatalog = {
  segment: 'BARBERSHOP',
  designs: [design, secondDesign],
  etag: '"story-catalog"',
  advertisingRestricted: false,
  icons: ['scissors'],
};

const mediaLibrary: PostMedia[] = [
  { id: 'm-1', url: svg('#14261c'), mimeType: 'image/svg+xml', size: 2048, createdAt: '2026-09-20T12:00:00.000Z', inGallery: true },
  { id: 'm-2', url: svg('#1c2233', '#60a5fa'), mimeType: 'image/svg+xml', size: 2048, createdAt: '2026-09-24T12:00:00.000Z', inGallery: false },
];

const mswHandlers = [
  http.get('/api/posts/designs', () => json(catalog)),
  http.post('/api/posts/designs/preview', () => json({
    imageUrl: svg('#101a16'),
    width: 540,
    warnings: [],
    suggestions: {},
  })),
];

const meta = {
  title: 'Posts/PostEditor',
  component: PostEditor,
  tags: ['autodocs', 'test'],
  parameters: {
    layout: 'fullscreen',
    msw: { handlers: mswHandlers },
  },
  args: {
    post: null,
    barbershopId: 'shop-1',
    userId: 'usr-default',
    mediaLibrary,
    onClose: fn(),
    onSaved: fn(),
    showToast: fn(),
    onMediaUploaded: fn(),
  },
} satisfies Meta<typeof PostEditor>;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * O editor só monta depois do "gate" de objetivos. O rascunho local
 * (`draftStorage`, por usuário) guardaria o objetivo entre stories, então cada
 * story usa um `userId` próprio para não herdar estado da anterior.
 */
const enterEditor = async () => {
  const canvas = within(document.body);
  await userEvent.click(await canvas.findByText('Divulgar serviço', {}, { timeout: 10000 }));
  await canvas.findByRole('heading', { name: 'Conteúdo' }, { timeout: 10000 });
};

const openMediaPicker = async () => {
  const canvas = within(document.body);
  await userEvent.click(canvas.getByRole('button', { name: 'Escolher foto da biblioteca' }));
};

export const Objectives: Story = {
  args: { userId: 'usr-objectives' },
};

export const Conteudo: Story = {
  args: { userId: 'usr-conteudo' },
  play: async () => {
    await enterEditor();
    const canvas = within(document.body);
    await canvas.findByLabelText('Título principal', {}, { timeout: 10000 });
    await canvas.findByRole('img', { name: 'Prévia do post' }, { timeout: 10000 });
  },
};

export const Estilos: Story = {
  args: { userId: 'usr-estilos' },
  play: async () => {
    await enterEditor();
    await within(document.body).findByRole('region', { name: 'Estilos do segmento' }, { timeout: 10000 });
  },
};

export const Formato: Story = {
  args: { userId: 'usr-formato' },
  play: async () => {
    await enterEditor();
    const canvas = within(document.body);
    await userEvent.click(canvas.getByRole('button', { name: /Story/ }));
    await canvas.findByRole('img', { name: 'Prévia do post' }, { timeout: 10000 });
  },
};

export const BibliotecaVazia: Story = {
  args: { userId: 'usr-bib-vazia', mediaLibrary: [] },
  play: async () => {
    await enterEditor();
    await openMediaPicker();
    await within(document.body).findByText(/envie a primeira foto do seu salão/i, {}, { timeout: 10000 });
  },
};

export const BibliotecaCarregando: Story = {
  args: { userId: 'usr-bib-loading', mediaLoading: true },
  play: async () => {
    await enterEditor();
    await openMediaPicker();
    await within(document.body).findByLabelText('Carregando fotos', {}, { timeout: 10000 });
  },
};

export const BibliotecaErro: Story = {
  args: { userId: 'usr-bib-erro', mediaLibrary: [], mediaError: true, onRetryMedia: fn() },
  play: async () => {
    await enterEditor();
    await openMediaPicker();
    await within(document.body).findByText(/não foi possível carregar a biblioteca/i, {}, { timeout: 10000 });
  },
};

export const BibliotecaComFotos: Story = {
  args: { userId: 'usr-bib-fotos' },
  play: async () => {
    await enterEditor();
    await openMediaPicker();
    await within(document.body).findByRole('button', { name: 'Foto 1' }, { timeout: 10000 });
  },
};
