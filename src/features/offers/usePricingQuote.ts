import { useEffect, useRef, useState } from 'react';
import {
  offersApi,
  PricingItemInput,
  PricingQuote,
} from '../../infra/offersApi';

export interface UsePricingQuoteOptions {
  /** Salão (id). Sem id, não há cotação. */
  barbershopId?: string | null;
  /** Carrinho — apenas ids (o preço é do servidor). */
  items: PricingItemInput[];
  /** Data civil do atendimento (YYYY-MM-DD). */
  date: string;
  /** Horário do atendimento (HH:MM). */
  time: string;
  staffId?: string | null;
  couponCode?: string | null;
  /** Desliga a cotação (ex.: segmento sem publicidade). */
  enabled: boolean;
  /** Canal da cotação: público (agenda) ou dono (painel). */
  channel: 'PUBLIC' | 'OWNER';
}

export interface UsePricingQuoteResult {
  quote: PricingQuote | null;
  loading: boolean;
  error: string | null;
}

/** Estado da última cotação — guardado junto da chave que o originou. */
interface QuoteState {
  /** Chave dos parâmetros que produziram o resultado guardado. */
  key: string;
  quote: PricingQuote | null;
  error: string | null;
}

/**
 * Cotação de preço **do servidor**.
 *
 * O hook só envia ids (serviço/combo) + cupom; o preço final, o desconto e a
 * economia chegam prontos da API. Debounce de 400 ms para não gerar uma
 * requisição por tecla digitada no cupom.
 *
 * O resultado é sempre associado à chave dos parâmetros que o produziu: uma
 * cotação antiga (de outro serviço, data ou cupom) nunca é exibida como
 * preço atual — o resumo só mostra valores válidos para a escolha em tela.
 */
export function usePricingQuote(options: UsePricingQuoteOptions): UsePricingQuoteResult {
  const { barbershopId, items, date, time, staffId, couponCode, enabled, channel } = options;
  const [state, setState] = useState<QuoteState>({ key: '', quote: null, error: null });
  const requestId = useRef(0);

  const itemsKey = JSON.stringify(items);
  /** Chave completa dos parâmetros — muda a cada alteração relevante. */
  const requestKey = JSON.stringify({
    barbershopId,
    itemsKey,
    date,
    time,
    staffId,
    couponCode,
    enabled,
    channel,
  });
  /** Só há cotação quando há salão, item, data e horário. */
  const applicable = Boolean(enabled && barbershopId && items.length > 0 && date && time);

  useEffect(() => {
    if (!applicable || !barbershopId) return;

    const current = ++requestId.current;
    const timer = setTimeout(() => {
      const input = {
        items: JSON.parse(itemsKey) as PricingItemInput[],
        date,
        time,
        staffId: staffId && staffId !== 'any' ? staffId : null,
        couponCode: couponCode?.trim() ? couponCode.trim().toUpperCase() : null,
      };

      const request =
        channel === 'OWNER'
          ? offersApi.previewPricing(barbershopId, input)
          : offersApi.quote(barbershopId, input);

      request
        .then(result => {
          if (current !== requestId.current) return;
          setState({ key: requestKey, quote: result, error: null });
        })
        .catch((err: unknown) => {
          if (current !== requestId.current) return;
          setState({
            key: requestKey,
            quote: null,
            error: err instanceof Error ? err.message : 'Não foi possível calcular o preço agora.',
          });
        });
    }, 400);

    return () => clearTimeout(timer);
  }, [applicable, barbershopId, itemsKey, date, time, staffId, couponCode, channel, requestKey]);

  // O resultado só vale enquanto a chave dos parâmetros for a mesma.
  const fresh = state.key === requestKey;
  return {
    quote: fresh ? state.quote : null,
    loading: applicable && !fresh,
    error: fresh ? state.error : null,
  };
}
