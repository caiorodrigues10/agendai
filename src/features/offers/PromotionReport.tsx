import React from 'react';
import { LuLoaderCircle as Loader2 } from 'react-icons/lu';
import { ModalShell } from '../../components/patterns/ModalShell';
import { Promotion, PromotionUsage } from '../../infra/offersApi';
import { formatCurrencyBRL, formatDateBR } from '../../utils/formatters';

/**
 * Relatório de descontos de uma promoção (dono).
 *
 * Os totais são calculados a partir dos **usos** devolvidos pelo servidor
 * (usos cancelados não contam — a devolução é atômica no backend).
 */

export interface PromotionReportProps {
  promotion: Promotion | null;
  usages: PromotionUsage[];
  loading: boolean;
  onClose: () => void;
}

/** Totais do relatório — descontos válidos (cancelados não contam). */
function reportTotals(usages: PromotionUsage[]) {
  const valid = usages.filter(usage => !usage.cancelledAt);
  const cancelled = usages.filter(usage => usage.cancelledAt);
  return {
    total: valid.length,
    cancelled: cancelled.length,
    discount: valid.reduce((acc, usage) => acc + (usage.discountAmount || 0), 0),
  };
}

const ReportStat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-xl border border-border bg-surface px-3 py-2 text-center">
    <p className="text-2xs text-text-muted">{label}</p>
    <p className="mt-0.5 text-sm font-bold text-text-primary">{value}</p>
  </div>
);

/** Modal com o relatório de descontos da promoção. */
export const PromotionReport: React.FC<PromotionReportProps> = ({
  promotion,
  usages,
  loading,
  onClose,
}) => {
  const totals = reportTotals(usages);
  return (
    <ModalShell
      open={Boolean(promotion)}
      title={`Relatório de descontos — ${promotion?.name ?? ''}`}
      titleId="promotion-report-title"
      onClose={onClose}
      variant="sheet"
    >
      {loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="animate-spin text-accent" size={22} />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <ReportStat label="Usos válidos" value={String(totals.total)} />
            <ReportStat label="Cancelados" value={String(totals.cancelled)} />
            <ReportStat label="Desconto total" value={formatCurrencyBRL(totals.discount)} />
          </div>

          {usages.length === 0 ? (
            <p className="py-4 text-center text-xs text-text-muted">
              Nenhum uso registrado para esta promoção.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {usages.map(usage => (
                <li
                  key={usage.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2 text-xs"
                >
                  <span className="min-w-0 truncate text-text-secondary">
                    {formatDateBR(usage.usedAt)}
                    {usage.cancelledAt ? ' · cancelado' : ''}
                  </span>
                  <span
                    className={`shrink-0 font-bold ${
                      usage.cancelledAt ? 'text-text-muted line-through' : 'text-success'
                    }`}
                  >
                    -{formatCurrencyBRL(usage.discountAmount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </ModalShell>
  );
};
