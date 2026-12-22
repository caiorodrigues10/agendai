import type { Invoice, InvoiceStatus } from '../../infra/invoicesApi';
import { fiscalDocument } from './fiscalDocument';

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  DRAFT: 'Rascunho',
  PROCESSING: 'Processando',
  ISSUED: 'Emitida',
  REJECTED: 'Rejeitada',
  CANCELED: 'Cancelada',
};

export type InvoiceStatusTone =
  | 'neutral'
  | 'success'
  | 'warning'
  | 'danger'
  | 'accent'
  | 'info';

export const INVOICE_STATUS_TONES: Record<InvoiceStatus, InvoiceStatusTone> = {
  DRAFT: 'neutral',
  PROCESSING: 'warning',
  ISSUED: 'success',
  REJECTED: 'danger',
  CANCELED: 'neutral',
};

/**
 * Valores do filtro de status da lista: os status reais + o pseudo-status
 * `CANCEL_PENDING` (só no schema de query; o back traduz para
 * `status=AUTHORIZED && cancelRequestedAt != null`).
 */
export type InvoiceStatusFilter = InvoiceStatus | 'CANCEL_PENDING';

export const INVOICE_STATUS_OPTIONS: { value: InvoiceStatusFilter | ''; label: string }[] = [
  { value: '', label: 'Todas' },
  { value: 'PROCESSING', label: 'Processando' },
  { value: 'ISSUED', label: 'Emitidas' },
  { value: 'CANCEL_PENDING', label: 'Cancelamento pendente' },
  { value: 'REJECTED', label: 'Rejeitadas' },
  { value: 'CANCELED', label: 'Canceladas' },
  { value: 'DRAFT', label: 'Rascunhos' },
];

/**
 * Rótulo da nota na lista/detalhe: com cancelamento pendente, "Emitida" vira
 * "Cancelando" (pedido registrado × em análise fica em `cancelStage`, para o
 * detalhe distinguir).
 */
export function invoiceStatusLabel(invoice: Pick<Invoice, 'status' | 'cancelPending'>): string {
  if (invoice.status === 'ISSUED' && invoice.cancelPending) return 'Cancelando';
  return INVOICE_STATUS_LABELS[invoice.status];
}

/** Tom do selo no lugar do rótulo acima (cancelando = warning, como "Processando"). */
export function invoiceStatusTone(invoice: Pick<Invoice, 'status' | 'cancelPending'>): InvoiceStatusTone {
  if (invoice.status === 'ISSUED' && invoice.cancelPending) return 'warning';
  return INVOICE_STATUS_TONES[invoice.status];
}

export const centsToReais = (cents: number): number => cents / 100;

/** Máscara de documento para listagens: 123.***.***-45 */
export function maskDocumentForList(raw: string | null | undefined): string {
  const digits = fiscalDocument(raw ?? '');
  if (digits.length === 11) return `${digits.slice(0, 3)}.***.***-${digits.slice(9)}`;
  if (digits.length === 14) return `${digits.slice(0, 2)}.***.***/****-${digits.slice(12)}`;
  return 'Consumidor final';
}
