import { apiClient, apiFetch } from './apiClient';
import { authStorage } from './authStorage';

/**
 * Contrato esperado do backend (NFS-e). A emissão acontece no servidor/provedor
 * fiscal — o front nunca guarda certificado, token ou segredo fiscal.
 * Valores monetários trafegam SEMPRE em centavos.
 */

export type InvoiceStatus =
  | 'DRAFT'
  | 'PROCESSING'
  | 'ISSUED'
  | 'REJECTED'
  | 'CANCELED';

export type TaxRegime = 'MEI' | 'SIMPLES_NACIONAL' | 'LUCRO_PRESUMIDO' | 'LUCRO_REAL';

export type FiscalIntegrationStatus = 'NOT_CONFIGURED' | 'IN_REVIEW' | 'ACTIVE';

export interface InvoiceItem {
  description: string;
  quantity: number;
  /** Valor unitário em centavos. */
  unitAmountCents: number;
}

export interface Invoice {
  id: string;
  /** Número oficial da nota (existe após emitida). */
  number: string | null;
  status: InvoiceStatus;
  customerName: string;
  /** CPF/CNPJ só dígitos; vazio = consumidor final. */
  customerDocument: string | null;
  customerEmail: string | null;
  items: InvoiceItem[];
  totalCents: number;
  issuedAt: string | null;
  createdAt: string;
  /** Motivo da rejeição, em linguagem do provedor. */
  rejectionReason: string | null;
  cancelReason: string | null;
  pdfUrl: string | null;
  xmlUrl: string | null;
  appointmentId: string | null;
}

export interface InvoiceListFilters {
  status?: InvoiceStatus | '';
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface InvoiceSummary {
  issuedMonthCents: number;
  issuedMonthCount: number;
  pendingCount: number;
  rejectedCount: number;
}

export interface InvoiceListResult {
  items: Invoice[];
  total: number;
  page: number;
  pageSize: number;
  summary: InvoiceSummary;
}

export interface IssueInvoicePayload {
  customerName: string;
  customerDocument: string | null;
  customerEmail: string | null;
  items: InvoiceItem[];
  appointmentId?: string | null;
}

export interface FiscalSettings {
  legalName: string;
  cnpj: string;
  municipalRegistration: string;
  taxRegime: TaxRegime;
  /** Código do serviço (LC 116), ex.: "06.01". */
  serviceCode: string;
  /** Alíquota de ISS em %, ex.: 2.5. */
  issRate: number;
  city: string;
  state: string;
  integrationStatus: FiscalIntegrationStatus;
  certificateUploaded: boolean;
  certificateExpiresAt: string | null;
}

export type FiscalSettingsPayload = Omit<
  FiscalSettings,
  'integrationStatus' | 'certificateUploaded' | 'certificateExpiresAt'
>;

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in res) {
    return (res as { data: T }).data;
  }
  return res as T;
}

const token = () => authStorage.getAccessToken() ?? undefined;

function toQuery(filters: InvoiceListFilters): string {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  params.set('page', String(filters.page ?? 1));
  params.set('pageSize', String(filters.pageSize ?? 20));
  return params.toString();
}

export const invoicesApi = {
  list: async (filters: InvoiceListFilters = {}) =>
    unwrap<InvoiceListResult>(
      await apiClient<unknown>(`/api/invoices?${toQuery(filters)}`, 'GET', undefined, token())
    ),

  get: async (id: string) =>
    unwrap<Invoice>(await apiClient<unknown>(`/api/invoices/${id}`, 'GET', undefined, token())),

  /** `idempotencyKey` evita emissão duplicada em duplo clique/retry. */
  issue: async (payload: IssueInvoicePayload, idempotencyKey: string) =>
    unwrap<Invoice>(
      await apiClient<unknown>('/api/invoices', 'POST', payload, token(), {
        headers: { 'Idempotency-Key': idempotencyKey },
      })
    ),

  reissue: async (id: string, idempotencyKey: string) =>
    unwrap<Invoice>(
      await apiClient<unknown>(`/api/invoices/${id}/reissue`, 'POST', {}, token(), {
        headers: { 'Idempotency-Key': idempotencyKey },
      })
    ),

  cancel: async (id: string, reason: string) =>
    unwrap<Invoice>(
      await apiClient<unknown>(`/api/invoices/${id}/cancel`, 'POST', { reason }, token())
    ),

  resend: async (id: string, channel: 'EMAIL' | 'WHATSAPP') =>
    apiClient<{ success: boolean }>(`/api/invoices/${id}/resend`, 'POST', { channel }, token()),

  /** Baixa o PDF/XML autenticado e devolve um Blob. */
  download: async (id: string, format: 'pdf' | 'xml'): Promise<Blob> => {
    const res = await apiFetch(`/api/invoices/${id}/${format}`, { method: 'GET' }, token());
    if (!res.ok) throw new Error('Não foi possível baixar o arquivo da nota.');
    return res.blob();
  },

  getFiscalSettings: async () =>
    unwrap<FiscalSettings>(
      await apiClient<unknown>('/api/invoices/fiscal-settings', 'GET', undefined, token())
    ),

  saveFiscalSettings: async (payload: FiscalSettingsPayload) =>
    unwrap<FiscalSettings>(
      await apiClient<unknown>('/api/invoices/fiscal-settings', 'PUT', payload, token())
    ),

  /** Certificado A1 (.pfx/.p12) vai direto ao backend; o front não o guarda. */
  uploadCertificate: async (file: File, password: string) => {
    const form = new FormData();
    form.append('certificate', file);
    form.append('password', password);
    const res = await apiFetch(
      '/api/invoices/fiscal-settings/certificate',
      { method: 'POST', body: form },
      token()
    );
    if (!res.ok) throw new Error('Não foi possível enviar o certificado. Confira o arquivo e a senha.');
    return unwrap<FiscalSettings>(await res.json());
  },
};
