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
  items: {
    id?: string;
    serviceId: string;
    serviceName: string;
    variationId?: string | null;
    /** Preço de tabela do serviço (calculado no servidor). */
    originalPrice: number;
    /** Parcela do preço do combo, rateada proporcionalmente (servidor). */
    discountedPrice: number;
    sortOrder: number;
  }[];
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
    apiClient<{ data: ServiceCombo[] }>(
      `/api/barbershops/${barbershopId}/combos`,
      'GET', undefined, token()
    ).then(r => unwrapList<ServiceCombo>(r)),

  createCombo: (barbershopId: string, data: ServiceComboInput) =>
    apiClient<{ data: ServiceCombo }>(
      `/api/barbershops/${barbershopId}/combos`,
      'POST', { barbershopId, ...data }, token()
    ).then(r => unwrapData<ServiceCombo>(r)),

  updateCombo: (barbershopId: string, comboId: string, data: Partial<ServiceComboInput>) =>
    apiClient<{ data: ServiceCombo }>(
      `/api/barbershops/${barbershopId}/combos/${comboId}`,
      'PATCH', data, token()
    ).then(r => unwrapData<ServiceCombo>(r)),

  /** Duplica o combo (cópia em rascunho, pronta para editar). */
  duplicateCombo: (barbershopId: string, comboId: string) =>
    apiClient<{ data: ServiceCombo }>(
      `/api/barbershops/${barbershopId}/combos/${comboId}/duplicate`,
      'POST', undefined, token()
    ).then(r => unwrapData<ServiceCombo>(r)),

  /** Remove (soft delete) o combo. */
  deleteCombo: (barbershopId: string, comboId: string) =>
    apiClient<{ data: { id: string } }>(
      `/api/barbershops/${barbershopId}/combos/${comboId}`,
      'DELETE', undefined, token()
    ).then(r => unwrapData<{ id: string }>(r)),
};
