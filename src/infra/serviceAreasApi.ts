import { API_BASE, apiClient } from './apiClient';
import { authStorage } from './authStorage';

export type ServiceArea = 'HAIR' | 'NAILS' | 'LASH';
export interface AreaDay { dayOfWeek: number; isOpen: boolean; openTime: string; closeTime: string }
export interface AreaConfig { area: ServiceArea; schedule: AreaDay[] }

export const AREA_LABELS: Record<ServiceArea, string> = {
  HAIR: 'Cabelo',
  NAILS: 'Manicure e pedicure',
  LASH: 'Cílios e sobrancelha',
};

/** Segmentos que podem juntar as três modalidades no mesmo salão. */
export const BEAUTY_SEGMENTS = ['HAIR_SALON', 'NAIL_STUDIO', 'LASH_BROW_STUDIO', 'BEAUTY_STUDIO'];

export interface AreaStaff { id: string; name: string; areas: ServiceArea[] }

type Response = { success: boolean; data: { areas: AreaConfig[]; staff?: AreaStaff[] } };
const url = (id: string) => `/api/barbershops/${id}/areas`;

export const serviceAreasApi = {
  get: (id: string) =>
    apiClient<Response>(url(id), 'GET', undefined, authStorage.getAccessToken() || ''),
  saveStaff: (id: string, userId: string, areas: ServiceArea[]) =>
    apiClient<Response>(`${url(id)}/staff/${userId}`, 'PUT', { areas }, authStorage.getAccessToken() || ''),
  save: (id: string, areas: AreaConfig[], staff?: Array<Pick<AreaStaff, 'id' | 'areas'>>) =>
    apiClient<Response>(url(id), 'PUT', { areas, staff }, authStorage.getAccessToken() || ''),
};
