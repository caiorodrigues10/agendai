import type { InvoiceStatus, Invoice } from '../../infra/invoicesApi';
import { formatCurrencyBRL } from '../../utils/formatters';
import type { StatusBadge } from '../../components/ui/StatusBadge';

type BadgeTone = React.ComponentProps<typeof StatusBadge>['tone'];

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  DRAFT: 'Pendente',
  PROCESSING: 'Processando',
  ISSUED: 'Emitida',
  REJECTED: 'Rejeitada',
  CANCELED: 'Cancelada',
};

export const INVOICE_STATUS_TONES: Record<InvoiceStatus, BadgeTone> = {
  DRAFT: 'neutral',
  PROCESSING: 'warning',
  ISSUED: 'success',
  REJECTED: 'danger',
  CANCELED: 'neutral',
};

/** Rótulo exibido: cancelamento aguardando o município tem selo próprio. */
export function invoiceStatusLabel(invoice: Pick<Invoice, 'status' | 'cancelPending'>): string {
  if (invoice.cancelPending) return 'Cancelamento pendente';
  return INVOICE_STATUS_LABELS[invoice.status];
}

export function invoiceStatusTone(invoice: Pick<Invoice, 'status' | 'cancelPending'>): BadgeTone {
  if (invoice.cancelPending) return 'warning';
  return INVOICE_STATUS_TONES[invoice.status];
}

export function formatCents(cents: number): string {
  return formatCurrencyBRL(cents / 100);
}

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Máscara só de exibição (CPF 11 / CNPJ 14); outros tamanhos voltam como estão. */
export function formatDocument(value: string | null | undefined): string {
  if (!value) return 'Consumidor final';
  if (/[a-z]/i.test(value)) return value.toUpperCase();
  const digits = onlyDigits(value);
  if (digits.length === 11) return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (digits.length === 14)
    return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return value;
}

export function currentMonth(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${now.getFullYear()}-${month}`;
}

/** Intervalo completo do mês `YYYY-MM` (from/to inclusivos, `AAAA-MM-DD`). */
export function monthRange(month: string): { from: string; to: string } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return null;
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > 12) return null;
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const mm = String(monthNumber).padStart(2, '0');
  return { from: `${year}-${mm}-01`, to: `${year}-${mm}-${String(lastDay).padStart(2, '0')}` };
}

export function monthLabel(month: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return month;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

export interface CertificateStatus {
  daysLeft: number;
  tone: BadgeTone;
  label: string;
}

export function certificateStatus(
  expiresAtIso: string | null,
  now = new Date()
): CertificateStatus | null {
  if (!expiresAtIso) return null;
  const expires = new Date(expiresAtIso);
  if (Number.isNaN(expires.getTime())) return null;
  const daysLeft = Math.ceil((expires.getTime() - now.getTime()) / 86_400_000);
  if (daysLeft < 0)
    return { daysLeft, tone: 'danger', label: `vencido há ${Math.abs(daysLeft)} dia(s)` };
  if (daysLeft === 0) return { daysLeft, tone: 'danger', label: 'vence hoje' };
  if (daysLeft <= 30) return { daysLeft, tone: 'warning', label: `vence em ${daysLeft} dia(s)` };
  return { daysLeft, tone: 'success', label: `válido por ${daysLeft} dias` };
}

export interface AccountingTotals {
  count: number;
  issuedCount: number;
  issuedCents: number;
  canceledCount: number;
  canceledCents: number;
  rejectedCount: number;
  processingCount: number;
}

export function totalsFromInvoices(items: Invoice[]): AccountingTotals {
  return items.reduce<AccountingTotals>(
    (acc, invoice) => {
      acc.count += 1;
      if (invoice.status === 'ISSUED') {
        acc.issuedCount += 1;
        acc.issuedCents += invoice.totalCents;
      } else if (invoice.status === 'CANCELED') {
        acc.canceledCount += 1;
        acc.canceledCents += invoice.totalCents;
      } else if (invoice.status === 'REJECTED') {
        acc.rejectedCount += 1;
      } else {
        acc.processingCount += 1;
      }
      return acc;
    },
    {
      count: 0,
      issuedCount: 0,
      issuedCents: 0,
      canceledCount: 0,
      canceledCents: 0,
      rejectedCount: 0,
      processingCount: 0,
    }
  );
}

// ───────────────────────── Idempotência estável ─────────────────────────

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `idem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export interface StableIdempotencyKey {
  key: string;
  fingerprint: string;
}

/**
 * Chave estável por tentativa: enquanto o payload não muda, o retry reusa a
 * mesma chave (o backend devolve a nota já criada, sem duplicar). Editou o
 * payload → nova chave, porque é outra tentativa de emissão.
 */
export function resolveStableIdempotencyKey(
  current: StableIdempotencyKey | null,
  payload: unknown,
  makeKey: () => string = createIdempotencyKey
): StableIdempotencyKey {
  const fingerprint = JSON.stringify(payload);
  if (current && current.fingerprint === fingerprint) return current;
  return { key: makeKey(), fingerprint };
}

// ───────────────────────── Downloads no navegador ─────────────────────────

/** Baixa o blob via âncora temporária (nunca via fetch solto na UI). */
export function saveBlobAsFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Abre o PDF em nova aba a partir do blob autenticado. */
export function openBlobInNewTab(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
