import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { invoicesApi, type Invoice, type InvoiceListResult } from '../../infra/invoicesApi';
import type { InvoiceStatusFilter } from './invoiceStatus';
import { getErrorMessage } from '../../utils/errorMessage';
import { useInvoicesRealtime } from './useInvoicesRealtime';

export type HubView = 'invoices' | 'settings' | 'accounting';

const PAGE_SIZE = 20;
const POLL_MS = 8000;
/** Com o aviso em tempo real (webhook) conectado, o polling vira só uma rede de segurança. */
const POLL_MS_REALTIME = 60_000;

export function useInvoiceList(view: HubView, barbershopId: string | null) {
  const inFlight = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<InvoiceStatusFilter | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<InvoiceListResult | null>(null);
  const [resolvedQuery, setResolvedQuery] = useState<string | null>(null);
  const query = JSON.stringify([barbershopId, status, from, to, search, page]);
  const loading = resolvedQuery !== query;
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Invoice | null>(null);

  // Debounce da busca para não chamar a API a cada tecla.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(() => {
    inFlight.current?.abort();
    const current = new AbortController();
    inFlight.current = current;
    return invoicesApi
      .list({ status, from, to, search, page, pageSize: PAGE_SIZE, signal: current.signal })
      .then(
        result => {
          if (current.signal.aborted) return;
          setError(null);
          setData(result);
          setSelected(selected => result.items.find(item => item.id === selected?.id) ?? selected);
          setResolvedQuery(query);
        },
        err => {
          if (current.signal.aborted) return;
          setError(getErrorMessage(err, 'Não foi possível carregar as notas fiscais.'));
          setResolvedQuery(query);
        }
      );
  }, [status, from, to, search, page, query]);

  useEffect(() => {
    if (view !== 'invoices') return;
    void load();
    return () => {
      inFlight.current?.abort();
    };
  }, [view, load]);

  // O backend avisa (webhook da Notaas → `invoices:changed`) quando o status de uma nota muda.
  const realtimeConnected = useInvoicesRealtime(
    barbershopId,
    view === 'invoices',
    useCallback(() => void load(), [load])
  );

  // Atualização leve enquanto houver nota processando (rede de segurança do webhook).
  const hasProcessing =
    data?.items.some(item => item.status === 'PROCESSING' || item.cancelPending) ?? false;
  useEffect(() => {
    if (view !== 'invoices' || !hasProcessing) return;
    const timer = window.setInterval(
      () => void load(),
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

  return {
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
  };
}
