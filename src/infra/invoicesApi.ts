import { apiClient, apiFetch } from './apiClient';
import { authStorage } from './authStorage';

/**
 * Contrato esperado do backend (NFS-e). A emissão acontece no servidor/provedor
 * fiscal — o front nunca guarda certificado, token ou segredo fiscal.
 * Valores monetários trafegam SEMPRE em centavos.
 */

export type InvoiceStatus = 'DRAFT' | 'PROCESSING' | 'ISSUED' | 'REJECTED' | 'CANCELED';

/**
 * Estado do envio automático da nota por canal (gravado no backend em
 * `tax_invoices.autoDelivery`). `null` = sem envio automático registrado.
 */
export type AutoSendStatus = 'PENDING' | 'SENT' | 'FAILED';

export type TaxRegime = 'MEI' | 'SIMPLES_NACIONAL' | 'LUCRO_PRESUMIDO' | 'LUCRO_REAL';

export type FiscalIntegrationStatus = 'NOT_CONFIGURED' | 'IN_REVIEW' | 'ACTIVE';

/** SIMULATED = modo de teste (sem valor fiscal). NOTAAS = emissão real pela Notaas. */
export type FiscalProvider = 'SIMULATED' | 'NOTAAS';
export type FiscalEnvironment = 'HOMOLOGATION' | 'PRODUCTION';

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
  /** Estado do envio automático por e-mail (pendente/enviado/falhou). */
  autoEmailStatus?: AutoSendStatus | null;
  /** Estado do envio automático por WhatsApp (pendente/enviado/falhou). */
  autoWhatsappStatus?: AutoSendStatus | null;
}

export interface InvoiceListFilters {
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
  provider: FiscalProvider;
  environment: FiscalEnvironment;
  /** A chave nunca volta do servidor: só se ela já está salva. */
  notaasKeyConfigured: boolean;
  /** Emite a nota automaticamente ao concluir o pagamento. */
  autoIssue: boolean;
  /** Envia a nota por e-mail automaticamente após a emissão. */
  autoEmail: boolean;
  /** Envia a nota por WhatsApp automaticamente após a emissão. */
  autoWhatsapp: boolean;
}

export type FiscalSettingsPayload = Omit<
  FiscalSettings,
  | 'integrationStatus'
  | 'certificateUploaded'
  | 'certificateExpiresAt'
  | 'provider'
  | 'environment'
  | 'notaasKeyConfigured'
> & {
  provider?: FiscalProvider;
  environment?: FiscalEnvironment;
  /** Chave de projeto da Notaas (ntaas_...). Omitir mantém a chave já salva. */
  notaasApiKey?: string;
};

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

  /**
   * Reenvia a nota por e-mail com o PDF anexado. `to` opcional: sem ele o
   * backend usa o e-mail do cliente da nota.
   */
  resendEmail: async (id: string, to?: string) =>
    unwrap<{ channel: 'EMAIL'; to: string }>(
      await apiClient<unknown>(
        `/api/invoices/${id}/resend/email`,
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
        `/api/invoices/${id}/resend/whatsapp`,
        'POST',
        to?.trim() ? { to: to.trim() } : {},
        token()
      )
    ),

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

  /** Valida a chave e o cadastro na Notaas sem emitir nota (dryRun). */
  testFiscalConnection: async () =>
    unwrap<FiscalConnectionTest>(
      await apiClient<unknown>('/api/invoices/fiscal-settings/test-connection', 'POST', {}, token())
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
