import React from 'react';
import { LuChevronRight as ChevronRight } from 'react-icons/lu';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { Invoice } from '../../infra/invoicesApi';
import { formatCurrencyBRL } from '../../utils/formatters';
import {
  centsToReais,
  INVOICE_STATUS_LABELS,
  INVOICE_STATUS_TONES,
  maskDocumentForList,
} from './invoiceStatus';

interface InvoiceListProps {
  invoices: Invoice[];
  onOpen: (invoice: Invoice) => void;
}

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR') : '—';

const invoiceLabel = (invoice: Invoice) =>
  invoice.number ? `Nota ${invoice.number}` : 'Sem número';

/**
 * Mobile (<1024px): cards empilhados, alvo de toque ≥ 44px.
 * Desktop (≥1024px): tabela com ação por linha.
 */
export const InvoiceList: React.FC<InvoiceListProps> = ({ invoices, onOpen }) => (
  <>
    <ul className="space-y-2 lg:hidden" aria-label="Notas fiscais">
      {invoices.map(invoice => (
        <li key={invoice.id}>
          <button
            type="button"
            onClick={() => onOpen(invoice)}
            className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-left transition-colors hover:border-accent/40 active:scale-[0.99]"
            aria-label={`${invoiceLabel(invoice)}, ${invoice.customerName}, ${
              INVOICE_STATUS_LABELS[invoice.status]
            }`}
          >
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-bold text-text-primary">
                  {invoice.customerName}
                </span>
                <span className="shrink-0 text-sm font-bold text-text-primary">
                  {formatCurrencyBRL(centsToReais(invoice.totalCents))}
                </span>
              </span>
              <span className="mt-1 flex items-center justify-between gap-2 text-xs text-text-muted">
                <span className="truncate">
                  {invoiceLabel(invoice)} · {formatDate(invoice.issuedAt ?? invoice.createdAt)}
                </span>
                <StatusBadge tone={INVOICE_STATUS_TONES[invoice.status]}>
                  {INVOICE_STATUS_LABELS[invoice.status]}
                </StatusBadge>
              </span>
            </span>
            <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-text-muted" />
          </button>
        </li>
      ))}
    </ul>

    <div className="hidden overflow-hidden rounded-2xl border border-border bg-surface lg:block">
      <table className="w-full text-sm">
        <caption className="sr-only">Notas fiscais</caption>
        <thead className="border-b border-border bg-surface-2 text-left text-xs font-bold uppercase tracking-wider text-text-muted">
          <tr>
            <th scope="col" className="px-4 py-3">Número</th>
            <th scope="col" className="px-4 py-3">Cliente</th>
            <th scope="col" className="px-4 py-3">Documento</th>
            <th scope="col" className="px-4 py-3">Data</th>
            <th scope="col" className="px-4 py-3 text-right">Valor</th>
            <th scope="col" className="px-4 py-3">Status</th>
            <th scope="col" className="px-4 py-3">
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {invoices.map(invoice => (
            <tr key={invoice.id} className="transition-colors hover:bg-bg">
              <td className="px-4 py-3 font-semibold text-text-primary">
                {invoice.number ?? '—'}
              </td>
              <td className="max-w-56 truncate px-4 py-3 text-text-primary">
                {invoice.customerName}
              </td>
              <td className="px-4 py-3 text-text-secondary">
                {maskDocumentForList(invoice.customerDocument)}
              </td>
              <td className="px-4 py-3 text-text-secondary">
                {formatDate(invoice.issuedAt ?? invoice.createdAt)}
              </td>
              <td className="px-4 py-3 text-right font-semibold text-text-primary">
                {formatCurrencyBRL(centsToReais(invoice.totalCents))}
              </td>
              <td className="px-4 py-3">
                <StatusBadge tone={INVOICE_STATUS_TONES[invoice.status]}>
                  {INVOICE_STATUS_LABELS[invoice.status]}
                </StatusBadge>
              </td>
              <td className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => onOpen(invoice)}
                  className="min-h-9 rounded-lg px-3 text-xs font-bold text-accent transition-colors hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-accent"
                  aria-label={`Ver detalhes de ${invoiceLabel(invoice)} de ${invoice.customerName}`}
                >
                  Ver detalhes
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </>
);
