import { useCallback, useEffect, useMemo, useState } from 'react';
import { invoicesApi, type Invoice } from '../../infra/invoicesApi';
import { getErrorMessage } from '../../utils/errorMessage';
import {
  currentMonth,
  monthLabel,
  monthRange,
  saveBlobAsFile,
  totalsFromInvoices,
} from './fiscalHelpers';

export type AccountingNotify = (message: string, type?: 'success' | 'error') => void;

const PAGE_SIZE = 100;
/** Teto de segurança do relatório em tela; o ZIP traz o mês completo. */
const MAX_PAGES = 10;

export function useAccountingReport(onNotify: AccountingNotify) {
  const [month, setMonth] = useState(currentMonth);
  const [items, setItems] = useState<Invoice[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [downloading, setDownloading] = useState(false);

  const range = useMemo(() => monthRange(month), [month]);

  useEffect(() => {
    if (!range) return;
    let current = true;
    void (async () => {
      try {
        const all: Invoice[] = [];
        let page = 1;
        let expectedTotal = Number.POSITIVE_INFINITY;
        while (page <= MAX_PAGES && all.length < expectedTotal) {
          const result = await invoicesApi.list({
            accounting: true,
            from: range.from,
            to: range.to,
            page,
            pageSize: PAGE_SIZE,
          });
          if (!current) return;
          expectedTotal = result.total;
          all.push(...result.items);
          if (result.items.length === 0) break;
          page += 1;
        }
        if (!current) return;
        setItems(all);
        setTotal(expectedTotal === Number.POSITIVE_INFINITY ? all.length : expectedTotal);
      } catch (err) {
        if (!current) return;
        setError(getErrorMessage(err, 'Não foi possível carregar o relatório do mês.'));
        setItems([]);
        setTotal(0);
      } finally {
        if (current) setLoading(false);
      }
    })();
    return () => {
      current = false;
    };
  }, [range, attempt]);

  const totals = useMemo(() => totalsFromInvoices(items), [items]);
  const truncated = total > items.length;

  const downloadZip = useCallback(async () => {
    if (!range) return;
    setDownloading(true);
    try {
      const file = await invoicesApi.downloadAccountingZip(month);
      saveBlobAsFile(file.blob, file.fileName);
      onNotify(`Arquivo contábil de ${monthLabel(month)} baixado (CSV + XMLs).`);
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível baixar o arquivo contábil.'), 'error');
    } finally {
      setDownloading(false);
    }
  }, [month, range, onNotify]);

  const changeMonth = useCallback((value: string) => {
    setError(null);
    setLoading(true);
    setMonth(value);
  }, []);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    setAttempt(value => value + 1);
  }, []);

  return {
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
  };
}
