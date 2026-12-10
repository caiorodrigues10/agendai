import { API_BASE, ApiError, apiClient, apiFetch } from './apiClient';
import { authStorage } from './authStorage';
import { COVER_IMAGE_SPEC } from '../shared/imageSpecs';
import { isPostsEnabled } from '../config/features';
import type { FeedPost, PostMode } from '../types';

function token() {
  return authStorage.getAccessToken() || '';
}

/**
 * Guarda da feature flag do módulo de Posts.
 *
 * Defesa em profundidade: mesmo que alguma tela escape do gate de UI, NENHUMA
 * requisição `/api/posts*` sai do navegador com o módulo desligado. A
 * exceção é local (antes do `fetch`) — não há tráfego de rede.
 *
 * Os métodos que fazem rede são `async`: o erro vira uma Promise rejeitada
 * (e não uma exceção síncrona), para o tratamento de erro do chamador
 * (`catch`/`.catch`) funcionar igual ao de uma falha da API.
 */
function assertPostsEnabled(): void {
  if (isPostsEnabled()) return;
  throw new ApiError(
    'O módulo de publicações está desativado.',
    404,
    'POSTS_DISABLED',
  );
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in res) return (res as { data: T }).data;
  return res as T;
}

// ─── Types ─────────────────────────────────────────────────────

export type PostStatus = 'draft' | 'published';
export type PostFormat = 'square' | 'portrait' | 'story';

export type DesignFontPair =
  | 'montserrat-inter'
  | 'playfair-poppins'
  | 'bebas-oswald'
  | 'dmserif-poppins'
  | 'anton-barlow'
  | 'playfair-barlow';

export type DesignCommercialBlock =
  | 'promo'
  | 'price'
  | 'services'
  | 'validity'
  | 'loyalty'
  | 'before-after';

const DESIGN_COMMERCIAL_BLOCKS = new Set<DesignCommercialBlock>([
  'promo',
  'price',
  'services',
  'validity',
  'loyalty',
  'before-after',
]);

export interface DesignEditable {
  maxChars?: number;
  minScale?: number;
  maxScale?: number;
  canHide?: boolean;
  canMove?: boolean;
}

export interface DesignVariant {
  paletteId: string;
  fontPair: DesignFontPair;
  motif: 'none' | 'lines' | 'dots' | 'diagonal' | 'frame' | 'texture';
  photoTreatment: 'full' | 'cutout' | 'circle' | 'duotone' | 'none';
  density: 'airy' | 'full';
}

export interface PostDesign {
  key: string;
  version: number;
  layoutId: string;
  variant: DesignVariant;
  slots: Record<string, string>;
  editable: Record<string, DesignEditable>;
  vocabulary: Record<string, string>;
  heroIcon: string;
  thumbnailUrl: string | null;
  /** Blocos comerciais suportados pela família, conforme o catálogo do servidor. */
  commercialBlocks: DesignCommercialBlock[];
}

/** `data` do catálogo de designs devolvido pelo servidor. */
export interface DesignCatalogData {
  segment: string;
  designs: PostDesign[];
  etag: string;
  /** Flag do servidor; o front não infere restrição por segmento. */
  advertisingRestricted: boolean;
  /** Biblioteca exata de ícones da pele do segmento. */
  icons: string[];
}

export interface DesignCatalog extends DesignCatalogData {
  /** `true` quando a requisição condicional respondeu 304. */
  notModified?: boolean;
}

export interface DesignService {
  name: string;
  price?: number | null;
  icon?: string;
}

export type DesignPromoKind = 'percent' | 'money' | 'from-to' | 'free' | 'custom';

export interface DesignPromo {
  kind: DesignPromoKind;
  percent?: number;
  amount?: number;
  from?: number;
  to?: number;
  /** Texto literal do dono; o render nunca acrescenta rótulos comerciais. */
  promoLabel?: string;
  /** Complemento literal do dono. */
  promoUnit?: string;
}

export interface DesignContent {
  businessName?: string;
  headline?: string;
  highlight?: string;
  tagline?: string;
  cta?: string;
  whatsapp?: string | null;
  instagram?: string | null;
  address?: string | null;
  photoUrl?: string | null;
  logoUrl?: string | null;
  focal?: { x: number; y: number };
  services?: DesignService[];
  promo?: DesignPromo;
  validUntil?: string;
}

export interface DesignBackgroundColor {
  kind: 'color';
  color: string;
}

export interface DesignBackgroundGradient {
  kind: 'gradient';
  stops: { color: string; at: number }[];
  angle?: number;
}

export interface DesignBackgroundPhoto {
  kind: 'photo';
  url: string;
  focal?: { x: number; y: number };
  overlay?: number;
}

export type DesignBackground =
  | DesignBackgroundColor
  | DesignBackgroundGradient
  | DesignBackgroundPhoto;

export interface DesignOverrides {
  colors?: {
    bg?: string;
    panel?: string;
    accent?: string;
    text?: string;
  };
  fontPair?: DesignFontPair;
  textScale?: number;
  align?: 'left' | 'center' | 'right';
  visible?: Record<string, boolean>;
  background?: DesignBackground;
  logo?: {
    src?: string | null;
    shape?: 'round' | 'square' | 'none';
  };
  contacts?: {
    whatsapp?: string | null;
    instagram?: string | null;
    address?: string | null;
  };
  qr?: {
    data: string;
    enabled?: boolean;
  };
  nudge?: Record<string, { dx: number; dy: number; scale: number }>;
}

export interface DesignPreviewWarning {
  code?: string;
  message?: string;
  [key: string]: unknown;
}

export interface DesignPreviewResult {
  imageUrl: string;
  warnings: DesignPreviewWarning[];
  suggestions: Record<string, string>;
  width: number;
}

export interface PreviewDesignPayload {
  barbershopId: string;
  designKey: string;
  designVersion?: number;
  format?: PostFormat;
  overrides?: DesignOverrides;
  data?: DesignContent;
}

/** Create do Design v3: não aceita campos do contrato legado. */
export interface CreatePostPayload {
  barbershopId: string;
  type: 'haircut' | 'beard' | 'announcement';
  content?: string;
  format?: PostFormat;
  designKey?: string;
  designVersion?: number;
  designOverrides?: DesignOverrides;
  designContent?: DesignContent;
  primaryMediaId?: string | null;
  postMode?: PostMode;
  status?: 'draft';
}

/** Update do Design v3: não aceita campos do contrato legado. */
export type UpdatePostPayload = Partial<{
  content: string;
  postMode: PostMode;
  format: PostFormat;
  primaryMediaId: string | null;
  designKey: string;
  designVersion: number;
  designOverrides: DesignOverrides;
  designContent: DesignContent;
}>;

export interface PostListResponse {
  data: FeedPost[];
  meta: { total: number; page: number; limit: number };
}

export interface WhatsappAudience {
  eligible: number;
  whatsappConnected: boolean;
  postPublished: boolean;
}

export interface PostMedia {
  id: string;
  url: string;
  mimeType: string;
  size: number;
  createdAt: string;
  /** Marcada para aparecer na área "Publicações" do perfil público. */
  inGallery: boolean;
  /** Nome do serviço exibido na foto (opcional). */
  title?: string | null;
  /** Preço em centavos (opcional) — `null` = sem preço informado. */
  priceCents?: number | null;
}

// ─── API ───────────────────────────────────────────────────────

/** Tamanho máximo por imagem, derivado da spec compartilhada (não duplica o número). */
const UPLOAD_MAX_MB = Math.round(COVER_IMAGE_SPEC.maxBytes / (1024 * 1024));

/** Cache somente em memória para revalidar o catálogo com If-None-Match. */
const designCatalogCache = new Map<string, DesignCatalog>();

/** Resolve a URL relativa da miniatura contra a API configurada no front. */
export function resolveDesignThumbnailUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  const base = API_BASE.replace(/\/$/, '');
  return `${base}${url.startsWith('/') ? url : `/${url}`}`;
}

async function designResponseError(response: Response): Promise<ApiError> {
  const raw = await response.text().catch(() => '');
  let message = raw || `HTTP ${response.status}`;
  let code: string | undefined;
  let data: unknown = raw;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed.message === 'string') message = parsed.message;
    if (typeof parsed.code === 'string') code = parsed.code;
    data = parsed;
  } catch {
    /* resposta não-JSON */
  }
  return new ApiError(message, response.status, code, data);
}

function invalidDesignCatalog(): never {
  throw new ApiError(
    'O servidor devolveu um catálogo de designs com capacidades comerciais inválidas.',
    502,
    'INVALID_DESIGN_CATALOG',
  );
}

/**
 * Valida as capacidades que o backend filtrou. O front não infere restrições
 * por segmento nem completa uma lista ausente: um contrato incompleto falha
 * fechado em vez de liberar controles comerciais indevidamente.
 */
function assertDesignCatalogCapabilities(data: {
  designs?: unknown;
  advertisingRestricted?: unknown;
}): void {
  if (
    typeof data.advertisingRestricted !== 'boolean' ||
    !Array.isArray(data.designs)
  ) {
    invalidDesignCatalog();
  }

  for (const design of data.designs) {
    if (!design || typeof design !== 'object') invalidDesignCatalog();
    const blocks = (design as { commercialBlocks?: unknown }).commercialBlocks;
    if (!Array.isArray(blocks)) invalidDesignCatalog();
    if (blocks.some(block => !DESIGN_COMMERCIAL_BLOCKS.has(block as DesignCommercialBlock))) {
      invalidDesignCatalog();
    }
  }
}

/** GET condicional do catálogo; 304 reaproveita o payload cacheado. */
async function requestDesignCatalog(
  barbershopId: string,
  opts: { etag?: string; signal?: AbortSignal } = {},
  retriedWithoutEtag = false,
): Promise<DesignCatalog> {
  const params = new URLSearchParams({ barbershopId });
  const cached = designCatalogCache.get(barbershopId);
  const etag = opts.etag ?? cached?.etag;
  const response = await apiFetch(
    `/api/posts/designs?${params.toString()}`,
    {
      method: 'GET',
      headers: etag ? { 'If-None-Match': etag } : undefined,
      signal: opts.signal,
    },
    token(),
  );

  if (response.status === 304) {
    if (cached) return { ...cached, notModified: true };
    // Um 304 sem cache local não pode virar um catálogo vazio: refaz uma
    // requisição sem If-None-Match para recuperar o payload completo.
    if (!retriedWithoutEtag) {
      return requestDesignCatalog(barbershopId, { signal: opts.signal }, true);
    }
    throw new ApiError('O servidor respondeu 304 sem um catálogo disponível.', 304);
  }
  if (!response.ok) throw await designResponseError(response);

  const body = (await response.json()) as {
    success?: boolean;
    data?: {
      segment?: string;
      designs?: PostDesign[];
      etag?: string;
      advertisingRestricted?: boolean;
      icons?: string[];
    };
  };
  const data = body.data ?? {};
  assertDesignCatalogCapabilities(data);
  const result: DesignCatalog = {
    segment: data.segment ?? '',
    designs: (data.designs as PostDesign[]).map(design => ({
      ...design,
      slots: design.slots ?? {},
      editable: design.editable ?? {},
      vocabulary: design.vocabulary ?? {},
      thumbnailUrl: resolveDesignThumbnailUrl(design.thumbnailUrl),
    })),
    etag: data.etag ?? response.headers.get('etag') ?? '',
    advertisingRestricted: data.advertisingRestricted as boolean,
    icons: data.icons ?? [],
  };
  designCatalogCache.set(barbershopId, result);
  return result;
}

/**
 * Converte a resposta de erro do upload em Error com mensagem amigável:
 * extrai `message`/`error` do corpo JSON quando existe; trata 413/415/429 e
 * 5xx com textos específicos; nunca devolve JSON/HTML cru ao toast.
 */
async function uploadMediaError(res: Response): Promise<Error> {
  const text = await res.text().catch(() => '');
  let serverMessage: string | null = null;
  try {
    const parsed = JSON.parse(text) as Record<string, unknown> | null;
    if (parsed && typeof parsed === 'object') {
      const candidate = parsed.message ?? parsed.error;
      if (typeof candidate === 'string') serverMessage = candidate;
      else if (candidate && typeof candidate === 'object' && typeof (candidate as { message?: unknown }).message === 'string') {
        serverMessage = (candidate as { message: string }).message;
      }
    }
  } catch { /* corpo não é JSON (HTML/texto cru) */ }
  // Message parseada que ainda parece payload serializado é descartada.
  if (serverMessage && /^\s*[{[]/.test(serverMessage)) serverMessage = null;

  if (res.status === 413) return new Error(`A imagem é muito grande. O limite é de ${UPLOAD_MAX_MB} MB por arquivo.`);
  if (res.status === 415) return new Error('Formato de imagem não suportado. Use JPG, PNG ou WebP.');
  if (res.status === 429) return new Error('Muitos envios em sequência. Aguarde um instante e tente novamente.');
  if (res.status >= 500) return new Error('O servidor falhou ao processar a imagem. Tente novamente em instantes.');
  return new Error(serverMessage || 'Não foi possível enviar a imagem.');
}

export const postsApi = {
  /** Listagem paginada filtrada por status. */
  async list(barbershopId: string, opts: { status?: PostStatus; page?: number; limit?: number } = {}) {
    assertPostsEnabled();
    const params = new URLSearchParams({ barbershopId });
    if (opts.status) params.set('status', opts.status);
    if (opts.page) params.set('page', String(opts.page));
    if (opts.limit) params.set('limit', String(opts.limit));
    return apiClient<{
      success: boolean;
      data: FeedPost[];
      meta?: { total: number; page: number; limit: number };
    }>(
      `/api/posts?${params.toString()}`, 'GET', undefined, token()
    ).then(r => ({ data: unwrap<FeedPost[]>(r), meta: r.meta ?? { total: 0, page: 1, limit: 12 } }));
  },

  /**
   * Catálogo de designs do segmento, resolvido no servidor. A segunda
   * chamada usa If-None-Match e reaproveita o payload em memória no 304.
   */
  async listDesigns(barbershopId: string, opts: { etag?: string; signal?: AbortSignal } = {}) {
    assertPostsEnabled();
    return requestDesignCatalog(barbershopId, opts);
  },

  /** Limpa o cache condicional do catálogo (usado ao trocar de salão/teste). */
  clearDesignCache(barbershopId?: string) {
    if (barbershopId) designCatalogCache.delete(barbershopId);
    else designCatalogCache.clear();
  },

  /** URL absoluta/relativa pronta para <img src> da miniatura estática. */
  designThumbnailUrl(url: string | null | undefined) {
    return resolveDesignThumbnailUrl(url);
  },

  /** Prévia renderizada do design; o signal cancela requests obsoletos. */
  async previewDesign(payload: PreviewDesignPayload, signal?: AbortSignal) {
    assertPostsEnabled();
    return apiClient<{ success: boolean; data: DesignPreviewResult }>(
      '/api/posts/designs/preview', 'POST', payload, token(), { signal }
    ).then(r => unwrap<DesignPreviewResult>(r));
  },

  /** Cria como rascunho por padrão. Publicar usa a ação abaixo. */
  async create(payload: CreatePostPayload) {
    assertPostsEnabled();
    return apiClient<{ success: boolean; data: FeedPost }>(
      '/api/posts', 'POST', payload, token()
    ).then(r => unwrap<FeedPost>(r));
  },

  /** Edição de conteúdo/mídia/visual — regenera a imagem quando necessário. */
  async update(id: string, payload: UpdatePostPayload) {
    assertPostsEnabled();
    return apiClient<{ success: boolean; data: FeedPost }>(
      `/api/posts/${id}`, 'PATCH', payload, token()
    ).then(r => unwrap<FeedPost>(r));
  },

  // ── Transições explícitas ─────────────────────────────────

  async publish(id: string) {
    assertPostsEnabled();
    return apiClient<{ success: boolean; data: FeedPost }>(
      `/api/posts/${id}/publish`, 'POST', undefined, token()
    ).then(r => unwrap<FeedPost>(r));
  },

  // ── WhatsApp (ação separada) ──────────────────────────────

  async whatsappAudience(id: string) {
    assertPostsEnabled();
    return apiClient<{ success: boolean; data: WhatsappAudience }>(
      `/api/posts/${id}/whatsapp-audience`, 'GET', undefined, token()
    ).then(r => unwrap<WhatsappAudience>(r));
  },

  async sendWhatsapp(id: string) {
    assertPostsEnabled();
    return apiClient<{ success: boolean; data: { queued: number } }>(
      `/api/posts/${id}/whatsapp`, 'POST', undefined, token()
    ).then(r => unwrap<{ queued: number }>(r));
  },

  async remove(id: string) {
    assertPostsEnabled();
    return apiClient<{ success: boolean }>(
      `/api/posts/${id}`, 'DELETE', undefined, token()
    );
  },

  // ── Mídia ─────────────────────────────────────────────────

  async listMedia(barbershopId: string, opts: { inGallery?: boolean } = {}) {
    assertPostsEnabled();
    const params = new URLSearchParams({ barbershopId });
    if (opts.inGallery !== undefined) params.set('inGallery', String(opts.inGallery));
    return apiClient<{ success: boolean; data: PostMedia[] }>(
      `/api/posts/media?${params.toString()}`,
      'GET', undefined, token()
    ).then(r => unwrap<PostMedia[]>(r));
  },

  async uploadMedia(
    barbershopId: string,
    file: File,
    opts: { inGallery?: boolean; title?: string; priceCents?: number | null } = {},
  ) {
    assertPostsEnabled();
    const form = new FormData();
    // Field antes do arquivo: o Fastify multipart só expõe fields que chegam antes do stream.
    // `inGallery` só entra quando chamado passando a opção (ausente → o back
    // mantém o comportamento legado de entrar na galeria).
    if (opts.inGallery !== undefined) form.append('inGallery', String(opts.inGallery));
    const title = opts.title?.trim();
    if (title) form.append('title', title);
    // 0/nulo = preço não informado (não envia o campo).
    if (opts.priceCents != null && opts.priceCents > 0) {
      form.append('priceCents', String(opts.priceCents));
    }
    form.append('file', file);
    return apiFetch(`/api/posts/media/${encodeURIComponent(barbershopId)}`, {
      method: 'POST',
      body: form,
    }, token()).then(async (res) => {
      if (!res.ok) throw await uploadMediaError(res);
      const json = await res.json();
      return unwrap<PostMedia>(json);
    });
  },

  /** Edita nome/preço/galeria da foto (`undefined` mantém; `null` limpa). */
  async updateMedia(
    id: string,
    data: { inGallery?: boolean; title?: string | null; priceCents?: number | null },
  ) {
    assertPostsEnabled();
    return apiClient<{ success: boolean; data: PostMedia }>(
      `/api/posts/media/${encodeURIComponent(id)}`, 'PATCH', data, token()
    ).then(r => unwrap<PostMedia>(r));
  },

  async deleteMedia(id: string) {
    assertPostsEnabled();
    return apiClient<{ success: boolean }>(
      `/api/posts/media/${id}`, 'DELETE', undefined, token()
    );
  },
};
