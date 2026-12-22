import React, { useCallback, useEffect, useState } from 'react';
import { LuPlus as Plus } from 'react-icons/lu';
import { PageHeader } from '../../components/patterns/PageHeader';
import { InvoiceFilters } from './InvoiceFilters';
import { Tabs } from '../../components/patterns/Tabs';
import { DataTableState } from '../../components/patterns/states/DataTableState';
import { PaginationBar } from '../../components/ui/PaginationBar';
import { invoicesApi, type FiscalSettings } from '../../infra/invoicesApi';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { getErrorMessage } from '../../utils/errorMessage';
import { FiscalSettingsPanel } from './FiscalSettingsPanel';
import { AccountingPanel } from './AccountingPanel';
import type { Service } from '../../types';
import { InvoiceDetailSheet } from './InvoiceDetailSheet';
import { InvoiceList } from './InvoiceList';
import { IssueInvoiceModal, type IssueInvoicePrefill } from './IssueInvoiceModal';
import { useInvoiceList, type HubView } from './useInvoiceList';

interface InvoicesHubProps {
  services?: Service[];
  onNotify?: (message: string, type: 'success' | 'error' | 'bot') => void;
  /** Abre a emissão já preenchida (ex.: a partir de um atendimento). */
  initialPrefill?: IssueInvoicePrefill;
}

export const InvoicesHub: React.FC<InvoicesHubProps> = props => {
  const { barbershopId } = useBarbershopFilters();
  return <ShopInvoices key={barbershopId} {...props} barbershopId={barbershopId} />;
};

const ShopInvoices: React.FC<InvoicesHubProps & { barbershopId: string | null }> = ({
  barbershopId,
  onNotify,
  initialPrefill,
  services = [],
}) => {
  const notify = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => onNotify?.(message, type),
    [onNotify]
  );

  const [view, setView] = useState<HubView>('invoices');
  const [settings, setSettings] = useState<FiscalSettings | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (view !== 'settings') return;
    let active = true;
    void invoicesApi.getFiscalSettings().then(
      result => {
        if (active) setSettings(result);
      },
      err => {
        if (active) setSettingsError(getErrorMessage(err, 'Erro ao carregar configuração fiscal.'));
      }
    );
    return () => {
      active = false;
    };
  }, [view, retry]);
  const [issueOpen, setIssueOpen] = useState(Boolean(initialPrefill));
  const {
    status,
    setStatus,
    from,
    setFrom,
    to,
    setTo,
    searchInput,
    setSearchInput,
    page,
    setPage,
    data,
    loading,
    error,
    selected,
    setSelected,
    load,
    totalPages,
    summary,
    filtered,
  } = useInvoiceList(view, barbershopId);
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
        onChange={next => {
          if (next !== view) {
            setSettings(null);
            setSettingsError(null);
            setView(next);
          }
        }}
        items={[
          { id: 'invoices', label: 'Notas' },
          { id: 'accounting', label: 'Contabilidade' },
          { id: 'settings', label: 'Configuração fiscal' },
        ]}
      />

      {view === 'accounting' ? (
        <AccountingPanel onNotify={notify} />
      ) : view === 'settings' ? (
        settings || settingsError ? (
          <FiscalSettingsPanel
            settings={settings}
            settingsError={settingsError}
            services={services}
            onNotify={notify}
            onSaved={setSettings}
            onRetryLoad={() => {
              setSettingsError(null);
              setRetry(value => value + 1);
            }}
          />
        ) : (
          <p role="status">Carregando configuração fiscal…</p>
        )
      ) : (
        <>
          <InvoiceFilters
            summary={summary}
            searchInput={searchInput}
            setSearchInput={setSearchInput}
            status={status}
            setStatus={setStatus}
            from={from}
            setFrom={setFrom}
            to={to}
            setTo={setTo}
            setPage={setPage}
          />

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
          void load();
        }}
        onNotify={notify}
      />

      <IssueInvoiceModal
        services={services}
        open={issueOpen}
        prefill={initialPrefill}
        onClose={() => setIssueOpen(false)}
        onIssued={invoice => {
          notify(
            invoice.status === 'ISSUED' ? 'Nota emitida.' : 'Nota enviada para processamento.',
            'success'
          );
          if (page === 1) void load();
          else setPage(1);
        }}
      />
    </div>
  );
};
