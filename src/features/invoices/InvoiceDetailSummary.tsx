import { StatusBadge } from '../../components/ui/StatusBadge';
import type { Invoice } from '../../infra/invoicesApi';
import { formatCurrencyBRL } from '../../utils/formatters';
import {
  centsToReais,
  invoiceStatusLabel,
  invoiceStatusTone,
  maskDocumentForList,
} from './invoiceStatus';
import { formatDateTime } from './InvoiceDetailFormat';

const FIELD_LABEL = 'text-xs font-bold uppercase tracking-wider text-text-muted';

export const InvoiceDetailSummary: React.FC<{ invoice: Invoice; children?: React.ReactNode }> = ({
  invoice,
  children,
}) => (
  <>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <StatusBadge tone={invoiceStatusTone(invoice)}>{invoiceStatusLabel(invoice)}</StatusBadge>
      <strong className="text-2xl text-text-primary">
        {formatCurrencyBRL(centsToReais(invoice.totalCents))}
      </strong>
    </div>

    {children}

    <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
      <div>
        <dt className={FIELD_LABEL}>Cliente</dt>
        <dd className="mt-0.5 text-text-primary">{invoice.customerName}</dd>
      </div>
      <div>
        <dt className={FIELD_LABEL}>Documento</dt>
        <dd className="mt-0.5 text-text-primary">
          {maskDocumentForList(invoice.customerDocument)}
        </dd>
      </div>
      <div>
        <dt className={FIELD_LABEL}>E-mail</dt>
        <dd className="mt-0.5 break-all text-text-primary">{invoice.customerEmail ?? '—'}</dd>
      </div>
      <div>
        <dt className={FIELD_LABEL}>Emitida em</dt>
        <dd className="mt-0.5 text-text-primary">{formatDateTime(invoice.issuedAt)}</dd>
      </div>
    </dl>

    <section aria-label="Itens da nota">
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-muted">Itens</h3>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {invoice.items.map((item, index) => (
          <li key={index} className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
            <span className="min-w-0 text-text-primary">
              {item.quantity}× {item.description}
            </span>
            <span className="shrink-0 font-semibold text-text-primary">
              {formatCurrencyBRL(centsToReais(item.unitAmountCents * item.quantity))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  </>
);
