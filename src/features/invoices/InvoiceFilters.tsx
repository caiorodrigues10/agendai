import { LuSearch as Search } from 'react-icons/lu';
import { StatCard } from '../../components/patterns/StatCard';
import { FIELD_CONTROL } from '../../components/ui/Field';
import { formatCurrencyBRL } from '../../utils/formatters';
import type { InvoiceSummary } from '../../infra/invoicesApi';
import { centsToReais, INVOICE_STATUS_OPTIONS, type InvoiceStatusFilter } from './invoiceStatus';

interface Props {
  summary?: InvoiceSummary;
  searchInput: string;
  setSearchInput: (value: string) => void;
  status: InvoiceStatusFilter | '';
  setStatus: (value: InvoiceStatusFilter | '') => void;
  from: string;
  setFrom: (value: string) => void;
  to: string;
  setTo: (value: string) => void;
  setPage: (value: number) => void;
}

export function InvoiceFilters({
  summary,
  searchInput,
  setSearchInput,
  status,
  setStatus,
  from,
  setFrom,
  to,
  setTo,
  setPage,
}: Props) {
  return (
    <>
      {' '}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Emitido no mês"
          value={formatCurrencyBRL(centsToReais(summary?.issuedMonthCents ?? 0))}
        />
        <StatCard label="Notas no mês" value={summary?.issuedMonthCount ?? 0} />
        <StatCard label="Processando" value={summary?.pendingCount ?? 0} />
        <StatCard
          label="Rejeitadas"
          value={summary?.rejectedCount ?? 0}
          hint={summary?.rejectedCount ? 'Precisam de atenção' : undefined}
        />
      </div>
      <section aria-label="Filtros de notas" className="space-y-3">
        <div className="relative">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
          />
          <input
            type="search"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            placeholder="Buscar por cliente ou número da nota"
            aria-label="Buscar notas"
            className={`${FIELD_CONTROL} pl-9`}
          />
        </div>

        <div
          role="group"
          aria-label="Filtrar por status"
          className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
        >
          {INVOICE_STATUS_OPTIONS.map(option => {
            const active = status === option.value;
            return (
              <button
                key={option.value || 'all'}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStatus(option.value);
                  setPage(1);
                }}
                className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${
                  active
                    ? 'border-accent/40 bg-accent/15 text-accent'
                    : 'border-border bg-surface text-text-secondary hover:text-text-primary'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <label className="block min-w-0">
            <span className="mb-1 block text-xs font-medium text-text-secondary">De</span>
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={e => {
                setFrom(e.target.value);
                setPage(1);
              }}
              className={FIELD_CONTROL}
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-xs font-medium text-text-secondary">Até</span>
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={e => {
                setTo(e.target.value);
                setPage(1);
              }}
              className={FIELD_CONTROL}
            />
          </label>
        </div>
      </section>
    </>
  );
}
