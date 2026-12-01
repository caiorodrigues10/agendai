import React from 'react';
import { LuTag as Tag, LuTrendingDown as TrendingDown } from 'react-icons/lu';
import { formatCurrencyBRL } from '../../utils/formatters';

export interface PriceSummaryProps {
  /** Preço de tabela (soma dos serviços antes do desconto). */
  listPrice: number;
  /** Desconto já aplicado (promoções + combo). */
  discountAmount: number;
  /** Total a pagar (o servidor é a fonte da verdade). */
  totalPrice: number;
  /** Rótulo do bloco (ex.: "Resumo do agendamento"). */
  label?: string;
  /** Esconde o valor de tabela quando não há desconto. */
  compact?: boolean;
}

/**
 * Resumo de preço — "De R$ X por R$ Y — economia de Z%".
 *
 * O componente **não calcula preço**: ele só exibe o resultado devolvido pelo
 * servidor (`listPrice`, `discountAmount`, `totalPrice`). A economia em % é
 * derivada da lista, nunca do preço final escolhido pelo cliente.
 */
export const PriceSummary: React.FC<PriceSummaryProps> = ({
  listPrice,
  discountAmount,
  totalPrice,
  label = 'Resumo do preço',
  compact = false,
}) => {
  const hasDiscount = discountAmount > 0;
  const savingsPercent = listPrice > 0 ? Math.round((discountAmount / listPrice) * 1000) / 10 : 0;

  return (
    <div className="rounded-xl border border-border bg-surface p-3.5 space-y-1.5">
      <p className="text-2xs font-bold uppercase tracking-wider text-text-muted">{label}</p>

      {hasDiscount && !compact && (
        <div className="flex items-baseline gap-2">
          <span className="text-sm text-text-muted line-through">
            {formatCurrencyBRL(listPrice)}
          </span>
          <span className="text-xs text-text-muted">por</span>
        </div>
      )}

      <div className="flex items-baseline justify-between gap-3">
        <span className="text-lg font-bold text-text-primary">
          {formatCurrencyBRL(totalPrice)}
        </span>
        {hasDiscount && (
          <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-2xs font-bold text-success">
            <TrendingDown size={11} aria-hidden="true" />
            economia de {savingsPercent}%
          </span>
        )}
      </div>

      {hasDiscount && (
        <p className="inline-flex items-center gap-1 text-xs text-text-secondary">
          <Tag size={11} aria-hidden="true" />
          Você economiza {formatCurrencyBRL(discountAmount)}
        </p>
      )}
    </div>
  );
};
