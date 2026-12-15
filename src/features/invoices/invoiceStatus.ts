import type { InvoiceStatus } from '../../infra/invoicesApi';

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  DRAFT: 'Rascunho',
  PROCESSING: 'Processando',
  ISSUED: 'Emitida',
  REJECTED: 'Rejeitada',
  CANCELED: 'Cancelada',
};

export const INVOICE_STATUS_TONES: Record<
  InvoiceStatus,
  'neutral' | 'success' | 'warning' | 'danger' | 'accent' | 'info'
> = {
  DRAFT: 'neutral',
  PROCESSING: 'warning',
  ISSUED: 'success',
  REJECTED: 'danger',
  CANCELED: 'neutral',
};

export const INVOICE_STATUS_OPTIONS: { value: InvoiceStatus | ''; label: string }[] = [
  { value: '', label: 'Todas' },
  { value: 'PROCESSING', label: 'Processando' },
  { value: 'ISSUED', label: 'Emitidas' },
  { value: 'REJECTED', label: 'Rejeitadas' },
  { value: 'CANCELED', label: 'Canceladas' },
  { value: 'DRAFT', label: 'Rascunhos' },
];

export const centsToReais = (cents: number): number => cents / 100;

/** Máscara de documento para listagens: 123.***.***-45 */
export function maskDocumentForList(raw: string | null | undefined): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (digits.length === 11) return `${digits.slice(0, 3)}.***.***-${digits.slice(9)}`;
  if (digits.length === 14) return `${digits.slice(0, 2)}.***.***/****-${digits.slice(12)}`;
  return 'Consumidor final';
}
