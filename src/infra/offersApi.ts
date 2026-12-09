import { apiClient } from './apiClient';
import { authStorage } from './authStorage';
import { unwrapData, unwrapList } from '../utils/apiData';

function token() {
  return authStorage.getAccessToken() || '';
}

/* ────────────────────────────────────────────────────────────────────────────
 * Tipos
 * ────────────────────────────────────────────────────────────────────────── */

/** Escopo da promoção: onde ela incide. */
export type PromotionScope = 'SERVICES' | 'CATEGORIES' | 'COMBOS' | 'ALL';

/** Estado gravado da promoção (o exibido é `status`). */
export type PromotionState = 'DRAFT' | 'ACTIVE' | 'PAUSED';

/** Estado exibido — inclui os derivados por data e por limite de uso. */
export type PromotionStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'EXPIRED' | 'EXHAUSTED';

export type PromotionType = 'PERCENT' | 'FIXED';

export type PromotionChannel = 'PUBLIC' | 'OWNER';

export interface Promotion {
  id: string;
  name: string;
  description: string | null;
  /** Código do cupom (opcional): sem código, a promoção é automática. */
  code: string | null;
  type: PromotionType;
  /** Percentual (PERCENT) ou valor em reais (FIXED). */
  value: number;
  scope: PromotionScope;
  targetIds: string[];
  /** Empilha com outras promoções? */
  stackable: boolean;
  state: PromotionState | null;
  status: PromotionStatus;
  /** 0 = domingo … 6 = sábado. */
  weekdays: number[];
  startMinutes: number | null;
  endMinutes: number | null;
  firstAppointmentOnly: boolean;
  professionalIds: string[];
  channels: PromotionChannel[];
  maxUses: number | null;
  usedCount: number;
  perClientLimit: number;
  minPurchase: number | null;
  startAt: string;
  endAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface PromotionUsage {
  id: string;
  clientId: string | null;
  appointmentId: string | null;
  discountAmount: number;
  usedAt: string;
  cancelledAt: string | null;
}

export interface PromotionInput {
  name: string;
  description?: string | null;
  code?: string | null;
  type: PromotionType;
  value: number;
  scope: PromotionScope;
  targetIds: string[];
  stackable: boolean;
  state: PromotionState;
  startAt: string;
  endAt: string;
  weekdays: number[];
  startMinutes?: number | null;
  endMinutes?: number | null;
  firstAppointmentOnly: boolean;
  /** Opcional: o servidor usa `[]` (todos os profissionais) por padrão. */
  professionalIds?: string[];
  channels: PromotionChannel[];
  maxUses?: number | null;
  perClientLimit?: number | null;
  minPurchase?: number | null;
}

/* ── Ofertas públicas (agenda pública) ─────────────────────────────────── */

export interface PublicOfferService {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
}

export interface PublicOfferCombo {
  id: string;
  name: string;
  description: string | null;
  listPrice: number;
  price: number;
  savings: number;
  savingsPercent: number;
  durationMinutes: number;
  services: PublicOfferService[];
  validFrom: string | null;
  validUntil: string | null;
}

export interface PublicOfferPromotion {
  id: string;
  name: string;
  code: string | null;
  type: PromotionType;
  value: number;
  scope: PromotionScope;
  description: string | null;
  endsAt: string;
}

export interface PublicOffers {
  combos: PublicOfferCombo[];
  promotions: PublicOfferPromotion[];
}

/** Item do carrinho para cotação — só ids: o preço é do servidor. */
export interface PricingItemInput {
  kind: 'SERVICE' | 'COMBO';
  refId: string;
  quantity?: number;
}

export interface PricingQuoteInput {
  items: PricingItemInput[];
  date: string;
  time: string;
  staffId?: string | null;
  couponCode?: string | null;
}

export interface PricedOffer {
  promotionId: string;
  name: string;
  code: string | null;
  type: PromotionType;
  value: number;
  discount: number;
}

export interface PricedLine {
  kind: 'SERVICE' | 'COMBO';
  refId: string;
  name: string;
  quantity: number;
  unitListPrice: number;
  listPrice: number;
  discountAmount: number;
  finalPrice: number;
  durationMinutes: number;
  services: PublicOfferService[];
  appliedOffers: PricedOffer[];
}

/** Promoção aplicada agregada — payload do motor (`PricingResult`). */
export interface AppliedPromotionSummary {
  promotionId: string;
  promotionName: string | null;
  promotionCode: string | null;
  discount: number;
}

export interface PricingQuote {
  listPrice: number;
  discountAmount: number;
  total: number;
  savingsPercent: number;
  lines: PricedLine[];
  appliedPromotions: AppliedPromotionSummary[];
  errors?: { code: string; message: string }[];
}

/** Resposta crua do motor de preços (`PricingResult` do backend). */
interface RawPricingResult {
  listTotal?: number;
  discountTotal?: number;
  listPrice?: number;
  discountAmount?: number;
  total?: number;
  lines?: PricedLine[];
  appliedPromotions?: AppliedPromotionSummary[];
  errors?: { code: string; message: string }[];
}

/**
 * Normaliza a resposta do motor para o shape da UI.
 *
 * O backend (`pricingEngine`) devolve os agregados como `listTotal` /
 * `discountTotal`; a UI consome `listPrice` / `discountAmount`. A conversão
 * fica no adaptador para que nenhum componente precise conhecer o nome cru —
 * e o front **nunca** calcula preço: os números vêm do servidor.
 */
export function normalizePricingQuote(raw: RawPricingResult): PricingQuote {
  const listPrice = raw.listTotal ?? raw.listPrice ?? 0;
  const discountAmount = raw.discountTotal ?? raw.discountAmount ?? 0;
  const total = raw.total ?? Math.max(listPrice - discountAmount, 0);
  const savingsPercent =
    listPrice > 0 ? Math.round((discountAmount / listPrice) * 1000) / 10 : 0;

  return {
    listPrice,
    discountAmount,
    total,
    savingsPercent,
    lines: raw.lines ?? [],
    appliedPromotions: raw.appliedPromotions ?? [],
    errors: raw.errors,
  };
}

export interface CouponValidation {
  valid: boolean;
  reason: string | null;
  code: string;
  promotionId?: string;
  name?: string;
  type?: PromotionType;
  value?: number;
  discount?: number;
}

/* ────────────────────────────────────────────────────────────────────────────
 * API
 * ────────────────────────────────────────────────────────────────────────── */

export const offersApi = {
  /* ── Promoções (dono) ─────────────────────────────────────────────────── */

  listPromotions: (
    barbershopId: string,
    filters?: { status?: PromotionStatus; search?: string; scope?: PromotionScope }
  ) => {
    const qs = new URLSearchParams();
    if (filters?.status) qs.set('status', filters.status);
    if (filters?.search) qs.set('search', filters.search);
    if (filters?.scope) qs.set('scope', filters.scope);
    const query = qs.toString();
    return apiClient<{ data: Promotion[] }>(
      `/api/barbershops/${barbershopId}/promotions${query ? `?${query}` : ''}`,
      'GET',
      undefined,
      token()
    ).then(r => unwrapList<Promotion>(r));
  },

  getPromotion: (barbershopId: string, id: string) =>
    apiClient<{ data: Promotion }>(
      `/api/barbershops/${barbershopId}/promotions/${id}`,
      'GET',
      undefined,
      token()
    ).then(r => unwrapData<Promotion>(r)),

  createPromotion: (barbershopId: string, data: PromotionInput) =>
    apiClient<{ data: Promotion }>(
      `/api/barbershops/${barbershopId}/promotions`,
      'POST',
      data,
      token()
    ).then(r => unwrapData<Promotion>(r)),

  updatePromotion: (barbershopId: string, id: string, data: Partial<PromotionInput>) =>
    apiClient<{ data: Promotion }>(
      `/api/barbershops/${barbershopId}/promotions/${id}`,
      'PATCH',
      data,
      token()
    ).then(r => unwrapData<Promotion>(r)),

  activatePromotion: (barbershopId: string, id: string) =>
    apiClient<{ data: Promotion }>(
      `/api/barbershops/${barbershopId}/promotions/${id}/activate`,
      'POST',
      undefined,
      token()
    ).then(r => unwrapData<Promotion>(r)),

  pausePromotion: (barbershopId: string, id: string) =>
    apiClient<{ data: Promotion }>(
      `/api/barbershops/${barbershopId}/promotions/${id}/pause`,
      'POST',
      undefined,
      token()
    ).then(r => unwrapData<Promotion>(r)),

  duplicatePromotion: (barbershopId: string, id: string) =>
    apiClient<{ data: Promotion }>(
      `/api/barbershops/${barbershopId}/promotions/${id}/duplicate`,
      'POST',
      undefined,
      token()
    ).then(r => unwrapData<Promotion>(r)),

  deletePromotion: (barbershopId: string, id: string) =>
    apiClient<{ data: { id: string } }>(
      `/api/barbershops/${barbershopId}/promotions/${id}`,
      'DELETE',
      undefined,
      token()
    ).then(r => unwrapData<{ id: string }>(r)),

  listPromotionUsages: (barbershopId: string, id: string) =>
    apiClient<{ data: PromotionUsage[] }>(
      `/api/barbershops/${barbershopId}/promotions/${id}/usages`,
      'GET',
      undefined,
      token()
    ).then(r => unwrapList<PromotionUsage>(r)),

  /* ── Ofertas públicas (sem autenticação) ──────────────────────────────── */

  listPublicOffers: (barbershopId: string) =>
    apiClient<{ data: PublicOffers }>(
      `/api/barbershops/${barbershopId}/offers`,
      'GET'
    ).then(r => unwrapData<PublicOffers>(r)),

  /** Cotação pública — o servidor devolve o preço final do carrinho. */
  quote: (barbershopId: string, input: PricingQuoteInput) =>
    apiClient<{ data: RawPricingResult }>(
      `/api/barbershops/${barbershopId}/offers/quote`,
      'POST',
      input
    ).then(r => normalizePricingQuote(unwrapData<RawPricingResult>(r))),

  /** Valida um cupom público (sem preço — só a validade e o desconto previsto). */
  validateCoupon: (barbershopId: string, code: string, date?: string, time?: string) =>
    apiClient<{ data: CouponValidation }>(
      `/api/barbershops/${barbershopId}/offers/coupon`,
      'POST',
      { code, date, time }
    ).then(r => unwrapData<CouponValidation>(r)),

  /* ── Preview de preço (dono) ─────────────────────────────────────────── */

  previewPricing: (barbershopId: string, input: PricingQuoteInput) =>
    apiClient<{ data: RawPricingResult }>(
      `/api/barbershops/${barbershopId}/pricing/preview`,
      'POST',
      input,
      token()
    ).then(r => normalizePricingQuote(unwrapData<RawPricingResult>(r))),
};
