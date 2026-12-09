import { apiClient } from './apiClient';
import { authStorage } from './authStorage';
import { unwrapData, unwrapList } from '../utils/apiData';

function token() {
  return authStorage.getAccessToken() || '';
}

export interface ServiceVariation {
  id: string;
  serviceId: string;
  name: string;
  price: number;
  avgTimeMinutes: number;
  isPublic: boolean;
  sortOrder: number;
}

export interface ServiceAddon {
  id: string;
  serviceId: string;
  name: string;
  price: number;
  avgTimeMinutes: number;
  isPublic: boolean;
}

/** Item de combo no shape **normalizado** consumido pela UI. */
export interface ServiceComboItem {
  id?: string;
  serviceId: string;
  /** Nome do serviço — sempre preenchido após a normalização (pode ser `''`). */
  serviceName: string;
  variationId?: string | null;
  /** Preço de tabela do serviço (calculado no servidor). */
  originalPrice: number;
  /** Parcela do preço do combo, rateada proporcionalmente (servidor). */
  discountedPrice: number;
  sortOrder: number;
}

export interface ServiceCombo {
  id: string;
  name: string;
  description?: string | null;
  /** Preço fixo do combo (usado quando `discountPercent` é nulo). */
  comboPrice: number;
  /** Desconto percentual sobre a soma dos serviços (nulo = preço fixo). */
  discountPercent?: number | null;
  validFrom?: string | null;
  validUntil?: string | null;
  /** Duração em minutos (nulo = soma das durações dos serviços). */
  durationMinutes?: number | null;
  /** Profissionais elegíveis (vazio = todos que fazem todos os serviços). */
  eligibleProfessionalIds?: string[];
  isActive: boolean;
  sortOrder?: number;
  deletedAt?: string | null;
  items: ServiceComboItem[];
}

/**
 * Item de combo no shape **cru** da API.
 *
 * O backend (`comboSelect`) devolve o nome aninhado em `service.name` (e, para
 * itens com variação, `variation.name`) — nunca `serviceName`. O campo legado
 * é aceito aqui apenas para tolerar mocks/testes antigos.
 */
export interface RawComboItem {
  id?: string;
  serviceId: string;
  variationId?: string | null;
  sortOrder?: number;
  originalPrice?: number;
  discountedPrice?: number;
  /** Legado (mocks antigos) — não existe no contrato real do backend. */
  serviceName?: string | null;
  /** Contrato real: nome do serviço aninhado. */
  service?: { id?: string; name?: string | null } | null;
  variation?: { id?: string; name?: string | null } | null;
}

/** Combo no shape cru da API (antes da normalização de `items`). */
export interface RawServiceCombo extends Omit<ServiceCombo, 'items'> {
  items?: RawComboItem[] | null;
}

function pickName(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/**
 * Normaliza um item de combo para o shape único da UI (`serviceName`).
 *
 * Prioridade do nome: serviço (contrato real) → variação (fallback) →
 * `serviceName` legado → `''` (o card exibe um rótulo de fallback).
 */
export function normalizeComboItem(raw: RawComboItem): ServiceComboItem {
  return {
    id: raw.id,
    serviceId: raw.serviceId,
    serviceName:
      pickName(raw.service?.name) ?? pickName(raw.variation?.name) ?? pickName(raw.serviceName) ?? '',
    variationId: raw.variationId ?? null,
    originalPrice: raw.originalPrice ?? 0,
    discountedPrice: raw.discountedPrice ?? 0,
    sortOrder: raw.sortOrder ?? 0,
  };
}

/** Normaliza um combo inteiro (itens ausentes viram lista vazia). */
export function normalizeServiceCombo(raw: RawServiceCombo): ServiceCombo {
  return {
    ...raw,
    items: Array.isArray(raw.items) ? raw.items.map(normalizeComboItem) : [],
  };
}

/**
 * Entrada de criação de combo.
 *
 * O cliente envia **apenas ids**: os preços (`originalPrice`/`discountedPrice`)
 * são calculados no servidor a partir do catálogo.
 */
export interface ServiceComboInput {
  name: string;
  description?: string | null;
  comboPrice: number;
  discountPercent?: number | null;
  validFrom?: string | null;
  validUntil?: string | null;
  durationMinutes?: number | null;
  eligibleProfessionalIds?: string[];
  isActive?: boolean;
  sortOrder?: number;
  items: {
    serviceId: string;
    variationId?: string | null;
    sortOrder?: number;
  }[];
}

export const catalogApi = {
  listVariations: (barbershopId: string, params?: { serviceId?: string }) => {
    const qs = new URLSearchParams();
    if (params?.serviceId) qs.set('serviceId', params.serviceId);
    const query = qs.toString();
    return apiClient<{ data: ServiceVariation[] }>(
      `/api/barbershops/${barbershopId}/variations${query ? '?' + query : ''}`,
      'GET', undefined, token()
    ).then(r => unwrapList<ServiceVariation>(r));
  },

  createVariation: (barbershopId: string, data: { serviceId: string; name: string; price: number; avgTimeMinutes: number }) =>
    apiClient<{ data: ServiceVariation }>(
      `/api/barbershops/${barbershopId}/variations`,
      'POST', data, token()
    ).then(r => unwrapData<ServiceVariation>(r)),

  updateVariation: (barbershopId: string, variationId: string, data: Partial<ServiceVariation>) =>
    apiClient<{ data: ServiceVariation }>(
      `/api/barbershops/${barbershopId}/variations/${variationId}`,
      'PATCH', data, token()
    ).then(r => unwrapData<ServiceVariation>(r)),

  listAddons: (barbershopId: string, params?: { serviceId?: string }) => {
    const qs = new URLSearchParams();
    if (params?.serviceId) qs.set('serviceId', params.serviceId);
    const query = qs.toString();
    return apiClient<{ data: ServiceAddon[] }>(
      `/api/barbershops/${barbershopId}/addons${query ? '?' + query : ''}`,
      'GET', undefined, token()
    ).then(r => unwrapList<ServiceAddon>(r));
  },

  createAddon: (barbershopId: string, data: { serviceId: string; name: string; price: number; avgTimeMinutes: number }) =>
    apiClient<{ data: ServiceAddon }>(
      `/api/barbershops/${barbershopId}/addons`,
      'POST', data, token()
    ).then(r => unwrapData<ServiceAddon>(r)),

  listCombos: (barbershopId: string) =>
    apiClient<{ data: RawServiceCombo[] }>(
      `/api/barbershops/${barbershopId}/combos`,
      'GET', undefined, token()
    ).then(r => unwrapList<RawServiceCombo>(r).map(normalizeServiceCombo)),

  createCombo: (barbershopId: string, data: ServiceComboInput) =>
    apiClient<{ data: RawServiceCombo }>(
      `/api/barbershops/${barbershopId}/combos`,
      'POST', { barbershopId, ...data }, token()
    ).then(r => normalizeServiceCombo(unwrapData<RawServiceCombo>(r))),

  updateCombo: (barbershopId: string, comboId: string, data: Partial<ServiceComboInput>) =>
    apiClient<{ data: RawServiceCombo }>(
      `/api/barbershops/${barbershopId}/combos/${comboId}`,
      'PATCH', data, token()
    ).then(r => normalizeServiceCombo(unwrapData<RawServiceCombo>(r))),

  /** Duplica o combo (cópia em rascunho, pronta para editar). */
  duplicateCombo: (barbershopId: string, comboId: string) =>
    apiClient<{ data: RawServiceCombo }>(
      `/api/barbershops/${barbershopId}/combos/${comboId}/duplicate`,
      'POST', undefined, token()
    ).then(r => normalizeServiceCombo(unwrapData<RawServiceCombo>(r))),

  /** Remove (soft delete) o combo. */
  deleteCombo: (barbershopId: string, comboId: string) =>
    apiClient<{ data: { id: string } }>(
      `/api/barbershops/${barbershopId}/combos/${comboId}`,
      'DELETE', undefined, token()
    ).then(r => unwrapData<{ id: string }>(r)),
};
