import { apiClient } from './apiClient';
import { authStorage } from './authStorage';
import type { AppointmentResponse, QueueItem } from '../types';
import { AvailabilitySlot } from '../utils/schedulingUtils';
import { buildQuery } from '../utils/query';

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in res) return (res as { data: T }).data;
  return res as T;
}

export interface ListAppointmentsParams {
  includeTotal?: 'false';
  barbershopId?: string;
  date?: string;
  staffId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface ListAppointmentsMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ListAppointmentsResult {
  items: AppointmentResponse[];
  meta: ListAppointmentsMeta;
}

interface JoinQueuePayload {
  customerName: string;
  whatsapp: string;
  serviceId: string;
  barbershopId: string;
  sessionId?: string;
  responsibleSessionId?: string;
  /** Pet escolhido (MVP petshop). O backend resolve o nome do pet. */
  petId?: string;
}

export interface QueueUpdatePayload {
  status: QueueItem['status'];
  finalPrice?: number;
  completedBy?: string;
  paymentMethod?: 'pix' | 'credit_card' | 'debit_card' | 'fiado';
  insertAt?: number;
  commissionSplits?: { professionalId: string; percentage: number }[];
  retailSale?: import('./productsApi').RetailSalePayload;
  procedure?: {
    title: string;
    formula?: string;
    details?: string;
    serviceName?: string;
    professionalName?: string;
  };
}

export const schedulingApi = {
  listQueue: async (
    barbershopId?: string,
    sessionId?: string,
    signal?: AbortSignal,
    historyPage?: number
  ) => {
    // Histórico paginado é solicitado apenas pela tela de relatórios.
    const qs = buildQuery({
      barbershopId,
      sessionId,
      ...(historyPage ? { status: 'history', page: String(historyPage) } : {}),
    });
    // Token opcional: staff autenticado recebe a fila completa (com whatsapp);
    // visitante recebe a visão pública mascarada (customerId só da própria sessão).
    const token = authStorage.getAccessToken() || undefined;
    const res = await apiClient<{ success: boolean; data: QueueItem[] }>(
      `/api/queue${qs}`,
      'GET',
      undefined,
      token,
      { signal }
    );
    const data = unwrap<QueueItem[]>(res);
    return Array.isArray(data) ? data : [];
  },
  joinQueue: async (payload: JoinQueuePayload) => {
    // No painel, o token permite ao backend reconhecer uma inclusão manual do staff.
    // Na página pública continua anônimo quando não houver sessão autenticada.
    const token = authStorage.getAccessToken() || undefined;
    const res = await apiClient<{ success: boolean; data: QueueItem }>(
      '/api/queue',
      'POST',
      payload,
      token
    );
    return unwrap<QueueItem>(res);
  },
  updateQueueItem: async (id: string, payload: QueueUpdatePayload) => {
    const token = authStorage.getAccessToken() || '';
    const res = await apiClient<{ success: boolean; data: QueueItem }>(
      `/api/queue/${id}`,
      'PATCH',
      payload,
      token
    );
    return unwrap<QueueItem>(res);
  },
  deleteQueueItem: (id: string) => {
    const token = authStorage.getAccessToken() || '';
    return apiClient<void>(`/api/queue/${id}`, 'DELETE', undefined, token);
  },
  getQueueMetrics: async (barbershopId?: string) => {
    const qs = barbershopId ? `?barbershopId=${barbershopId}` : '';
    const token = authStorage.getAccessToken() || '';
    const res = await apiClient<{ success: boolean; data: { completedCount: number } }>(
      `/api/queue/metrics${qs}`,
      'GET',
      undefined,
      token
    );
    return unwrap<{ completedCount: number }>(res);
  },
  listAppointments: (
    params: ListAppointmentsParams = {},
    signal?: AbortSignal
  ): Promise<ListAppointmentsResult> => {
    const token = authStorage.getAccessToken() || '';
    const limit = params.limit ?? 100;
    const emptyMeta: ListAppointmentsMeta = { total: 0, page: 1, limit, totalPages: 1 };
    if (!token) return Promise.resolve({ items: [], meta: emptyMeta });
    return apiClient<{
      success: boolean;
      data: AppointmentResponse[];
      meta?: Partial<ListAppointmentsMeta>;
    }>(
      `/api/appointments${buildQuery(params as Record<string, string | undefined>)}`,
      'GET',
      undefined,
      token,
      { signal }
    ).then(res => {
      const items = unwrap<AppointmentResponse[]>(res);
      const list = Array.isArray(items) ? items : [];
      const meta = res && typeof res === 'object' ? res.meta : undefined;
      return {
        items: list,
        meta: {
          total: typeof meta?.total === 'number' ? meta.total : list.length,
          page: typeof meta?.page === 'number' ? meta.page : (params.page ?? 1),
          limit: typeof meta?.limit === 'number' ? meta.limit : limit,
          totalPages: typeof meta?.totalPages === 'number' ? meta.totalPages : 1,
        },
      };
    });
  },
  getAvailability: (barbershopId: string, date: string, staffId?: string, signal?: AbortSignal) => {
    const qs = buildQuery({ barbershopId, date, staffId });
    return apiClient<{ success: boolean; data: AvailabilitySlot[] }>(
      `/api/appointments/availability${qs}`,
      'GET',
      undefined,
      undefined,
      { signal }
    ).then(res => unwrap<AvailabilitySlot[]>(res));
  },
  getAppointmentSlots: (
    barbershopId: string,
    serviceId: string,
    date: string,
    staffId?: string,
    addonIds?: string[]
  ) => {
    const qs = buildQuery({ barbershopId, serviceId, date, staffId, addonIds: addonIds?.join(',') || undefined });
    return apiClient<{
      success: boolean;
      data: { time: string; staffId: string | null; durationMinutes: number }[];
    }>(`/api/appointments/slots${qs}`).then(res =>
      unwrap<{ time: string; staffId: string | null; durationMinutes: number }[]>(res)
    );
  },
  getRescheduleSlots: (appointmentId: string, date: string, staffId?: string) => {
    const token = authStorage.getAccessToken() || '';
    const qs = buildQuery({ date, staffId });
    return apiClient<{ success: boolean; data: { time: string }[] }>(
      `/api/appointments/${appointmentId}/slots${qs}`,
      'GET',
      undefined,
      token
    ).then(res => unwrap<{ time: string }[]>(res));
  },
  getPublicRescheduleSlots: (sessionToken: string, date: string) => {
    const qs = buildQuery({ date });
    return apiClient<{ success: boolean; data: { time: string; staffId: string | null }[] }>(
      `/api/appointments/public/slots${qs}`,
      'GET',
      undefined,
      sessionToken
    ).then(res => unwrap<{ time: string; staffId: string | null }[]>(res));
  },
  bookAppointment: async (payload: unknown) => {
    // Backend exige staff autenticado para criar agendamento
    const token = authStorage.getAccessToken() || undefined;
    const res = await apiClient<{ success: boolean; data: AppointmentResponse }>(
      '/api/appointments',
      'POST',
      payload,
      token
    );
    return unwrap<AppointmentResponse>(res);
  },
  bookAppointmentPublic: async (payload: unknown) => {
    const res = await apiClient<{ success: boolean; data: unknown }>(
      '/api/appointments/public',
      'POST',
      payload
    );
    return unwrap<unknown>(res);
  },
  exchangePublicAppointmentToken: async (token: string) => {
    const res = await apiClient<{
      success: boolean;
      data: { appointment: unknown; sessionToken: string; whatsappPhone?: string | null; changes?: { cancel: boolean; reschedule: boolean } };
    }>('/api/appointments/public/session', 'POST', { token });
    return unwrap<{ appointment: unknown; sessionToken: string; whatsappPhone?: string | null; changes?: { cancel: boolean; reschedule: boolean } }>(res);
  },
  getPublicAppointment: async (sessionToken: string) => {
    const res = await apiClient<{ success: boolean; data: unknown }>(
      '/api/appointments/public/manage',
      'GET',
      undefined,
      sessionToken
    );
    return unwrap<unknown>(res);
  },
  cancelPublicAppointment: async (sessionToken: string, reason?: string) => {
    const res = await apiClient<{ success: boolean; data: unknown }>(
      '/api/appointments/public/cancel',
      'POST',
      { reason },
      sessionToken
    );
    return unwrap<unknown>(res);
  },
  reschedulePublicAppointment: async (sessionToken: string, date: string, time: string) => {
    const res = await apiClient<{
      success: boolean;
      data: { appointment: unknown; manageToken: string };
    }>('/api/appointments/public/reschedule', 'POST', { date, time }, sessionToken);
    return unwrap<{ appointment: unknown; manageToken: string }>(res);
  },
  updateAppointment: async (id: string, payload: unknown) => {
    const token = authStorage.getAccessToken() || '';
    const res = await apiClient<{ success: boolean; data: unknown }>(
      `/api/appointments/${id}`,
      'PATCH',
      payload,
      token
    );
    return unwrap<unknown>(res);
  },
  /**
   * Cancelamento pelo painel: usa o POST /appointments/:id/cancel (motivo
   * opcional). O backend persiste o cancelamento e dispara o aviso ao
   * cliente por WhatsApp.
   */
  cancelAppointment: (id: string, reason?: string) => {
    const token = authStorage.getAccessToken() || '';
    return apiClient<void>(`/api/appointments/${id}/cancel`, 'POST', { reason }, token);
  },
  checkInAppointment: async (appointmentId: string) => {
    const token = authStorage.getAccessToken() || '';
    const res = await apiClient<{
      success: boolean;
      data: { queueItemId: string; appointmentId: string };
    }>(`/api/appointments/${appointmentId}/check-in`, 'POST', undefined, token);
    return unwrap<{ queueItemId: string; appointmentId: string }>(res);
  },
};
