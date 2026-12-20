import { getSelectedBarbershopId } from './selectedShopStore';
import { ApiError, apiClient, apiFetch } from './apiClient';
import { authStorage } from './authStorage';

/**
 * Contrato esperado do backend (NFS-e). A emissão acontece no servidor/provedor
 * fiscal — o front nunca guarda certificado, token ou segredo fiscal.
 * Valores monetários trafegam SEMPRE em centavos.
 */

export type InvoiceStatus = 'DRAFT' | 'PROCESSING' | 'ISSUED' | 'REJECTED' | 'CANCELED';

export type TaxRegime = 'MEI' | 'SIMPLES_NACIONAL' | 'LUCRO_PRESUMIDO' | 'LUCRO_REAL';

export type FiscalIntegrationStatus = 'NOT_CONFIGURED' | 'IN_REVIEW' | 'ACTIVE';

/** SIMULATED = modo de teste (sem valor fiscal). NOTAAS = emissão real pela Notaas. */
export type FiscalProvider = 'SIMULATED' | 'NOTAAS' | 'FOCUS_NFE';
export type FiscalEnvironment = 'HOMOLOGATION' | 'PRODUCTION';

export interface InvoiceItem {
  serviceId?: string;
  description: string;
  quantity: number;
  /** Valor unitário em centavos. */
  unitAmountCents: number;
}

export type AutoSendStatus = 'PENDING' | 'SENT' | 'FAILED';
export interface Invoice {
  autoEmailStatus?: AutoSendStatus | null;
  autoWhatsappStatus?: AutoSendStatus | null;
  id: string;
  /** Número oficial da nota (existe após emitida). */
  number: string | null;
  status: InvoiceStatus;
  customerName: string;
  /** CPF/CNPJ só dígitos; vazio = consumidor final. */
  customerDocument: string | null;
  customerEmail: string | null;
  /** Telefone do cliente (via agendamento): destinatário padrão do reenvio por WhatsApp. */
  customerPhone?: string | null;
  items: InvoiceItem[];
  totalCents: number;
  issuedAt: string | null;
  createdAt: string;
  /** Motivo da rejeição, em linguagem do provedor. */
  rejectionReason: string | null;
  cancelReason: string | null;
  pdfUrl: string | null;
  xmlUrl: string | null;
  cancellationXmlUrl?: string | null;
  competence?: string | null;
  appointmentId: string | null;
  /** Cancelamento pedido ao município; a nota segue válida até a decisão. */
  cancelPending?: boolean;
  /**
   * Estágio do cancelamento pendente: `REQUESTED` = pedido registrado na fila;
   * `ANALYSIS` = o município já está analisando. `null` = sem pedido em andamento.
   */
  cancelStage?: 'REQUESTED' | 'ANALYSIS' | null;
  /** Data em que o município aprovou o cancelamento (quando informada pelo provedor). */
  canceledAt?: string | null;
  /** Aviso (ex.: cancelamento indeferido pelo município). */
  cancelNotice?: string | null;
  /** Aviso do provedor enquanto a nota processa (ex.: emitida ainda sem número). */
  pendingNotice?: string | null;
  /** Nota sem valor fiscal (simulada ou emitida em ambiente de homologação). */
  homologationNotice?: boolean;
}

export interface InvoiceListFilters {
  signal?: AbortSignal;
  accounting?: boolean;
  /** `CANCEL_PENDING` = só notas com pedido de cancelamento aguardando decisão. */
  status?: InvoiceStatus | 'CANCEL_PENDING' | '';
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
  competence?: string;
  customerName: string;
  customerDocument: string | null;
  customerEmail: string | null;
  items: InvoiceItem[];
  appointmentId?: string | null;
}

export interface ServiceTax {
  serviceId: string;
  serviceCode: string;
  municipalServiceCode: string | null;
  issRate: number;
}

interface FocusSettings {
  municipalityCode?: string;
  focusNfeSerie?: number;
  focusNfeSimplesNacionalOption?: number | null;
  focusNfeRegimeEspecialTributacao?: number | null;
  focusNfeTributacaoIss?: number | null;
  focusNfePrestadorDeclared?: boolean;
  focusNfeCncDeclared?: boolean;
}

export interface FiscalSettings extends FocusSettings {
  focusNfeKeyConfigured?: boolean;
  legalName: string;
  cnpj: string;
  municipalRegistration: string;
  taxRegime: TaxRegime;
  serviceCode: string;
  municipalServiceCode?: string | null;
  issRate: number;
  city: string;
  state: string;
  integrationStatus: FiscalIntegrationStatus;
  certificateUploaded: boolean;
  certificateExpiresAt: string | null;
  enabled?: boolean;
  provider: FiscalProvider;
  environment: FiscalEnvironment;
  certificateFileName?: string | null;
  /** A chave nunca volta ao front: só o fato de existir. */
  notaasKeyConfigured: boolean;
  /** Projeto Notaas vinculado (provisionamento master), quando houver. */
  projectId?: string | null;
  /** Emissão automática configurada pelo dono (contrato estendido). */
  autoIssue?: boolean;
  autoEmail?: boolean;
  autoWhatsapp?: boolean;
  serviceTaxes?: ServiceTax[];
}

export interface FiscalSettingsPayload extends FocusSettings {
  focusNfeApiToken?: string;
  enabled?: boolean;
  provider?: FiscalProvider;
  environment?: FiscalEnvironment;
  /** Chave de projeto da Notaas; omitida/vazia mantém a salva. */
  notaasApiKey?: string;
  legalName: string;
  cnpj: string;
  municipalRegistration?: string;
  taxRegime: TaxRegime;
  serviceCode?: string;
  municipalServiceCode?: string | null;
  issRate?: number;
  city?: string;
  state: string;
  autoIssue?: boolean;
  autoEmail?: boolean;
  autoWhatsapp?: boolean;
  serviceTaxes?: ServiceTax[];
}

export interface FiscalConnectionTest {
  ok: boolean;
  message: string;
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in res) {
    return (res as { data: T }).data;
  }
  return res as T;
}

const token = () => authStorage.getAccessToken() ?? undefined;

function shopParams(): Record<string, string> {
  const user = authStorage.getUser();
  if (user?.role !== 'MASTER_ADMIN') return {};
  const barbershopId = getSelectedBarbershopId();
  return barbershopId ? { barbershopId } : {};
}

function buildQuery(params?: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams({ ...shopParams() });
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : '';
}

function toQuery(filters: InvoiceListFilters): string {
  const params = new URLSearchParams(shopParams());
  if (filters.accounting) params.set('accounting', 'true');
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
      await apiClient<unknown>(`/api/invoices?${toQuery(filters)}`, 'GET', undefined, token(), {
        signal: filters.signal,
      })
    ),

  get: async (id: string) =>
    unwrap<Invoice>(
      await apiClient<unknown>(`/api/invoices/${id}${buildQuery()}`, 'GET', undefined, token())
    ),

  /** `idempotencyKey` evita emissão duplicada em duplo clique/retry. */
  issue: async (payload: IssueInvoicePayload, idempotencyKey: string) =>
    unwrap<Invoice>(
      await apiClient<unknown>(`/api/invoices${buildQuery()}`, 'POST', payload, token(), {
        headers: { 'Idempotency-Key': idempotencyKey },
      })
    ),

  reissue: async (id: string, idempotencyKey: string) =>
    unwrap<Invoice>(
      await apiClient<unknown>(`/api/invoices/${id}/reissue${buildQuery()}`, 'POST', {}, token(), {
        headers: { 'Idempotency-Key': idempotencyKey },
      })
    ),

  cancel: async (id: string, reason: string) =>
    unwrap<Invoice>(
      await apiClient<unknown>(
        `/api/invoices/${id}/cancel${buildQuery()}`,
        'POST',
        { reason },
        token()
      )
    ),

  /**
   * Reenvia a nota por e-mail com o PDF anexado. `to` opcional: sem ele o
   * backend usa o e-mail do cliente da nota.
   */
  resendEmail: async (id: string, to?: string) =>
    unwrap<{ channel: 'EMAIL'; to: string }>(
      await apiClient<unknown>(
        `/api/invoices/${id}/resend/email${buildQuery()}`,
        'POST',
        to?.trim() ? { to: to.trim() } : {},
        token()
      )
    ),

  /**
   * Reenvia a nota por WhatsApp como documento (PDF). `to` opcional: sem ele o
   * backend usa o telefone do agendamento ligado à nota.
   */
  resendWhatsApp: async (id: string, to?: string) =>
    unwrap<{ channel: 'WHATSAPP'; to: string }>(
      await apiClient<unknown>(
        `/api/invoices/${id}/resend/whatsapp${buildQuery()}`,
        'POST',
        to?.trim() ? { to: to.trim() } : {},
        token()
      )
    ),

  /** Baixa o PDF/XML autenticado e devolve um Blob. */
  download: async (id: string, format: 'pdf' | 'xml' | 'cancel'): Promise<Blob> => {
    const res =
      format === 'pdf'
        ? await apiFetch(`/api/invoices/${id}/pdf${buildQuery()}`, { method: 'GET' }, token())
        : await apiFetch(
            `/api/invoices/${id}/xml${buildQuery({ type: format === 'cancel' ? 'cancel' : undefined })}`,
            { method: 'GET' },
            token()
          );
    if (!res.ok) throw new Error('Não foi possível baixar o arquivo da nota.');
    return res.blob();
  },

  downloadAccountingZip: async (month: string) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new ApiError('Mês inválido.', 400);
    const response = await apiFetch(
      `/api/invoices/accounting${buildQuery({ month })}`,
      { method: 'GET' },
      token()
    );
    if (!response.ok) throw new Error('Não foi possível baixar o arquivo contábil.');
    return { blob: await response.blob(), fileName: `contabilidade-${month}.zip` };
  },

  getFiscalSettings: async () =>
    unwrap<FiscalSettings>(
      await apiClient<unknown>(
        `/api/invoices/fiscal-settings${buildQuery()}`,
        'GET',
        undefined,
        token()
      )
    ),

  saveFiscalSettings: async (payload: FiscalSettingsPayload) =>
    unwrap<FiscalSettings>(
      await apiClient<unknown>(
        `/api/invoices/fiscal-settings${buildQuery()}`,
        'PUT',
        payload,
        token()
      )
    ),

  /** Valida a chave e o cadastro na Notaas sem emitir nota (dryRun). */
  testFiscalConnection: async () =>
    unwrap<FiscalConnectionTest>(
      await apiClient<unknown>(
        `/api/invoices/fiscal-settings/test-connection${buildQuery()}`,
        'POST',
        {},
        token()
      )
    ),

  /** Certificado A1 (.pfx/.p12) vai direto ao backend; o front não o guarda. */
  uploadCertificate: async (file: File, password: string) => {
    const form = new FormData();
    form.append('certificate', file);
    form.append('password', password);
    const res = await apiFetch(
      `/api/invoices/fiscal-settings/certificate${buildQuery()}`,
      { method: 'POST', body: form },
      token()
    );
    if (!res.ok) {
      // Repassa a mensagem do servidor (senha errada, arquivo inválido, vencido…).
      const fallback = 'Não foi possível enviar o certificado. Confira o arquivo e a senha.';
      let message = fallback;
      try {
        const body = (await res.json()) as { message?: unknown };
        if (typeof body?.message === 'string' && body.message.trim()) {
          message = body.message.trim();
        }
      } catch {
        // Sem corpo JSON: mantém a mensagem genérica.
      }
      throw new Error(message);
    }
    return unwrap<FiscalSettings>(await res.json());
  },
};
