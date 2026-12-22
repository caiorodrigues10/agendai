import { StatusBadge } from '../../components/ui/StatusBadge';
import type { Invoice } from '../../infra/invoicesApi';
import { formatDateBR } from '../../utils/formatters';
import {
  formatCents,
  invoiceStatusLabel,
  invoiceStatusTone,
  totalsFromInvoices,
} from './fiscalHelpers';

type AccountingTotals = ReturnType<typeof totalsFromInvoices>;

interface AccountingSummaryCardsProps {
  total: number;
  loadedCount: number;
  totals: AccountingTotals;
  truncated: boolean;
}

export function AccountingSummaryCards({
  total,
  loadedCount,
  totals,
  truncated,
}: AccountingSummaryCardsProps) {
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Notas no mês
          </p>
          <p className="mt-1 text-xl font-bold text-text-primary">{total}</p>
          <p className="text-sm text-text-secondary">{loadedCount} carregada(s) na tela</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Emitidas vigentes
          </p>
          <p className="mt-1 text-xl font-bold text-text-primary">
            {formatCents(totals.issuedCents)}
          </p>
          <p className="text-sm text-text-secondary">{totals.issuedCount} nota(s)</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Canceladas</p>
          <p className="mt-1 text-xl font-bold text-text-primary">
            {formatCents(totals.canceledCents)}
          </p>
          <p className="text-sm text-text-secondary">{totals.canceledCount} nota(s)</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Rejeitadas / pendentes
          </p>
          <p className="mt-1 text-xl font-bold text-text-primary">
            {totals.rejectedCount} / {totals.processingCount}
          </p>
          <p className="text-sm text-text-secondary">requerem atenção</p>
        </div>
      </div>

      {truncated ? (
        <p className="text-sm text-text-secondary" role="status">
          O relatório em tela mostra as primeiras {loadedCount} notas; o ZIP contém o mês completo.
        </p>
      ) : null}
    </>
  );
}

interface AccountingInvoiceListProps {
  items: Invoice[];
}

export function AccountingInvoiceList({ items }: AccountingInvoiceListProps) {
  return (
    <ul className="space-y-2" aria-label="Notas do mês">
      {items.map(invoice => (
        <li
          key={invoice.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm"
        >
          <div className="min-w-0">
            <p className="font-semibold text-text-primary">
              {invoice.number ? `NFS-e nº ${invoice.number}` : 'Sem número'} ·{' '}
              {invoice.customerName}
            </p>
            <p className="text-xs text-text-muted">
              {invoice.issuedAt
                ? `Emitida em ${formatDateBR(invoice.issuedAt)}`
                : `Criada em ${formatDateBR(invoice.createdAt)}`}
              {invoice.competence ? ` · competência ${formatDateBR(invoice.competence)}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-text-primary">{formatCents(invoice.totalCents)}</span>
            <StatusBadge tone={invoiceStatusTone(invoice)}>
              {invoiceStatusLabel(invoice)}
            </StatusBadge>
          </div>
        </li>
      ))}
    </ul>
  );
}
