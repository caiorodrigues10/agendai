import { LuDownload as Download, LuLandmark as Landmark } from 'react-icons/lu';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { FIELD_CONTROL } from '../../components/ui/Field';
import { SectionError } from '../../components/patterns/states/SectionError';
import { ListSkeleton } from '../../components/patterns/skeletons';
import { useAccountingReport, type AccountingNotify } from './AccountingReport';
import { AccountingInvoiceList, AccountingSummaryCards } from './AccountingSummary';
import { currentMonth, monthLabel } from './fiscalHelpers';

interface AccountingPanelProps {
  onNotify: AccountingNotify;
}

export function AccountingPanel({ onNotify }: AccountingPanelProps) {
  const {
    month,
    items,
    total,
    loading,
    error,
    downloading,
    range,
    totals,
    truncated,
    downloadZip,
    changeMonth,
    retry,
  } = useAccountingReport(onNotify);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-text-primary">
            <Landmark size={19} aria-hidden="true" /> Contabilidade
          </h3>
          <p className="mt-1 text-sm text-text-secondary">
            Relatório de {range ? monthLabel(month) : '—'} e pacote mensal para o contador (CSV +
            XMLs das notas).
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="block min-w-0">
            <span className="mb-1.5 block text-sm font-medium text-text-secondary">
              Mês de referência
            </span>
            <input
              type="month"
              className={FIELD_CONTROL}
              value={month}
              max={currentMonth()}
              onChange={event => changeMonth(event.target.value)}
              aria-label="Mês de referência"
            />
          </label>
          <Button
            loading={downloading}
            disabled={!range || loading}
            onClick={() => void downloadZip()}
          >
            <Download size={16} aria-hidden="true" /> Baixar ZIP
          </Button>
        </div>
      </div>

      {!range ? (
        <SectionError message="Informe um mês válido no formato AAAA-MM." />
      ) : error ? (
        <SectionError message={error} onRetry={retry} />
      ) : loading ? (
        <ListSkeleton rows={4} hasIcon />
      ) : items.length === 0 ? (
        <EmptyState
          title="Nenhuma nota neste mês"
          description="Não há notas emitidas no período selecionado."
        />
      ) : (
        <>
          <AccountingSummaryCards
            total={total}
            loadedCount={items.length}
            totals={totals}
            truncated={truncated}
          />
          <AccountingInvoiceList items={items} />
        </>
      )}
    </div>
  );
}
