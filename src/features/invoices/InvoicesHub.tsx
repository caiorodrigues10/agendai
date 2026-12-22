import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LuPlus as Plus, LuSearch as Search } from 'react-icons/lu';
import { PageHeader } from '../../components/patterns/PageHeader';
import { StatCard } from '../../components/patterns/StatCard';
import { Tabs } from '../../components/patterns/Tabs';
import { DataTableState } from '../../components/patterns/states/DataTableState';
import { PaginationBar } from '../../components/ui/PaginationBar';
import { FIELD_CONTROL } from '../../components/ui/Field';
import {
  invoicesApi,
  type Invoice,
  type InvoiceListResult,
} from '../../infra/invoicesApi';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { formatCurrencyBRL } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/errorMessage';
import { FiscalSettingsPanel } from './FiscalSettingsPanel';
import { InvoiceDetailSheet } from './InvoiceDetailSheet';
import { InvoiceList } from './InvoiceList';
import { IssueInvoiceModal, type IssueInvoicePrefill } from './IssueInvoiceModal';
import { centsToReais, INVOICE_STATUS_OPTIONS, type InvoiceStatusFilter } from './invoiceStatus';
import { useInvoicesRealtime } from './useInvoicesRealtime';

type HubView = 'invoices' | 'settings';

interface InvoicesHubProps {
  onNotify?: (message: string, type: 'success' | 'error' | 'bot') => void;
  /** Abre a emissão já preenchida (ex.: a partir de um atendimento). */
  initialPrefill?: IssueInvoicePrefill;
}

const PAGE_SIZE = 20;
const POLL_MS = 8000;
/** Com o aviso em tempo real (webhook) conectado, o polling vira só uma rede de segurança. */
const POLL_MS_REALTIME = 60_000;

export const InvoicesHub: React.FC<InvoicesHubProps> = ({ onNotify, initialPrefill }) => {
  const notify = useCallback(
    (message: string, type: 'success' | 'error') => onNotify?.(message, type),
    [onNotify]
  );

  const { barbershopId } = useBarbershopFilters();
  const [view, setView] = useState<HubView>('invoices');
  const [status, setStatus] = useState<InvoiceStatusFilter | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<InvoiceListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Invoice | null>(null);
  const [issueOpen, setIssueOpen] = useState(Boolean(initialPrefill));

  // Debounce da busca para não chamar a API a cada tecla.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const result = await invoicesApi.list({
          status,
          from,
          to,
          search,
          page,
          pageSize: PAGE_SIZE,
        });
        setData(result);
        // Mantém o detalhe aberto sincronizado (ex.: PROCESSING → ISSUED).
        setSelected(current => result.items.find(item => item.id === current?.id) ?? current);
      } catch (err) {
        setError(getErrorMessage(err, 'Não foi possível carregar as notas fiscais.'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [status, from, to, search, page]
  );

  useEffect(() => {
    if (view === 'invoices') void load();
  }, [view, load]);

  // O backend avisa (webhook da Notaas → `invoices:changed`) quando o status de uma nota muda.
  const realtimeConnected = useInvoicesRealtime(
    barbershopId,
    view === 'invoices',
    useCallback(() => void load(true), [load])
  );

  // Atualização leve enquanto houver nota processando (rede de segurança do webhook).
  const hasProcessing =
    data?.items.some(item => item.status === 'PROCESSING' || item.cancelPending) ?? false;
  useEffect(() => {
    if (view !== 'invoices' || !hasProcessing) return;
    const timer = window.setInterval(
      () => void load(true),
      realtimeConnected ? POLL_MS_REALTIME : POLL_MS
    );
    return () => window.clearInterval(timer);
  }, [view, hasProcessing, realtimeConnected, load]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE)),
    [data?.total]
  );
  const summary = data?.summary;
  const filtered = Boolean(status || from || to || search);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notas fiscais"
        description="Emita, acompanhe e envie as notas de serviço do seu estabelecimento."
        actions={
          view === 'invoices' ? (
            <button
              type="button"
              onClick={() => setIssueOpen(true)}
              className="hidden min-h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg hover:bg-accent-hover lg:inline-flex"
            >
              <Plus size={16} aria-hidden="true" /> Emitir nota
            </button>
          ) : undefined
        }
      />

      <Tabs<HubView>
        ariaLabel="Seções de notas fiscais"
        value={view}
        onChange={setView}
        items={[
          { id: 'invoices', label: 'Notas' },
          { id: 'settings', label: 'Configuração fiscal' },
        ]}
      />

      {view === 'settings' ? (
        <FiscalSettingsPanel onNotify={notify} />
      ) : (
        <>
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

          <DataTableState
            loading={loading && !data}
            error={error}
            isEmpty={!loading && !error && (data?.items.length ?? 0) === 0}
            emptyTitle={filtered ? 'Nenhuma nota com esses filtros' : 'Nenhuma nota emitida ainda'}
            emptyDescription={
              filtered
                ? 'Tente limpar os filtros ou mudar o período.'
                : 'Configure os dados fiscais e emita a primeira nota.'
            }
            onRetry={() => void load()}
          />

          {!error && data && data.items.length > 0 && (
            <div aria-live="polite" aria-busy={loading}>
              <InvoiceList invoices={data.items} onOpen={setSelected} />
            </div>
          )}

          <PaginationBar page={page} totalPages={totalPages} onPageChange={setPage} />

          {/* Mobile: botão principal fixo, acima da barra inferior de navegação. */}
          <button
            type="button"
            onClick={() => setIssueOpen(true)}
            className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-5 text-sm font-bold text-accent-fg shadow-lg shadow-black/25 hover:bg-accent-hover active:scale-95 lg:hidden"
          >
            <Plus size={18} aria-hidden="true" /> Emitir nota
          </button>
        </>
      )}

      <InvoiceDetailSheet
        invoice={selected}
        onClose={() => setSelected(null)}
        onChanged={updated => {
          setSelected(updated);
          void load(true);
        }}
        onNotify={notify}
      />

      <IssueInvoiceModal
        open={issueOpen}
        prefill={initialPrefill}
        onClose={() => setIssueOpen(false)}
        onIssued={invoice => {
          notify(
            invoice.status === 'ISSUED' ? 'Nota emitida.' : 'Nota enviada para processamento.',
            'success'
          );
          setPage(1);
          void load(true);
        }}
      />
    </div>
  );
};
