import React, { useCallback, useEffect, useState } from 'react';
import { LuArrowLeft, LuLifeBuoy } from 'react-icons/lu';
import { supportApi, SupportListMeta, SupportReport } from '../../infra/supportApi';
import { getErrorMessage } from '../../utils/errorMessage';
import { Toast } from '../../components/ui/Toast';
import { SupportReportForm } from './SupportReportForm';
import { SupportReportList } from './SupportReportList';
import { SupportReportDetail } from './SupportReportDetail';

const LOAD_LIMIT = 10;

interface SupportPanelProps {
  onNotify?: (message: string, type?: 'success' | 'error' | 'bot') => void;
  view?: 'list' | 'new' | 'detail';
  reportId?: string | null;
  onNavigate?: (destination: string) => void;
}

export const SupportPanel: React.FC<SupportPanelProps> = ({ onNotify, view = 'list', reportId = null, onNavigate }) => {
  const legacyLayout = !onNavigate && view === 'list';
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'bot' } | null>(
    null
  );
  const [reports, setReports] = useState<SupportReport[]>([]);
  const [meta, setMeta] = useState<SupportListMeta>({
    total: 0,
    page: 1,
    limit: LOAD_LIMIT,
    totalPages: 0,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(reportId);

  const notify = useCallback(
    (message: string, type: 'success' | 'error' | 'bot' = 'success') => {
      if (onNotify) onNotify(message, type);
      else setToast({ message, type });
    },
    [onNotify]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const res = await supportApi.listMyReports({ page, limit: LOAD_LIMIT });
      setReports(res.data);
      setMeta(res.meta);
    } catch (err) {
      setListError(getErrorMessage(err, 'Não foi possível carregar seus relatórios.'));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    if (view === 'new' || view === 'detail') return;
    void load();
  }, [load, view]);

  const handleCreated = (report: SupportReport) => {
    notify(`Protocolo ${report.protocol} gerado`, 'success');
    if (onNavigate) {
      onNavigate(`/app/support/${report.id}`);
      return;
    }
    if (page === 1) void load();
    else setPage(1);
  };

  const openList = () => onNavigate?.('/app/support');

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 animate-fade-in">
      <header className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4 sm:gap-5 sm:p-8">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <LuLifeBuoy size={24} aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            {view !== 'list' && (
              <button type="button" onClick={openList} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-text-secondary hover:bg-bg hover:text-text-primary">
                <LuArrowLeft size={16} aria-hidden="true" /> Meus chamados
              </button>
            )}
            <h1 className="text-2xl font-bold text-text-primary">
              {view === 'new' ? 'Abrir chamado' : view === 'detail' ? 'Chamado' : 'Ajuda e suporte'}
            </h1>
          </div>
          <p className="max-w-3xl text-sm leading-6 text-text-secondary">
            {view === 'new'
              ? 'Conte o que aconteceu e nossa equipe acompanhará a solicitação por aqui.'
              : 'Acompanhe seus chamados e fale com nossa equipe quando precisar.'}
          </p>
        </div>
      </header>

      {(view === 'new' || legacyLayout) && <SupportReportForm onCreated={handleCreated} />}

      {(view === 'list' || legacyLayout) && (
        <>
          <div className="flex justify-end">
            {!legacyLayout && <button type="button" onClick={() => onNavigate?.('/app/support/new')} className="w-full sm:w-auto min-h-11 rounded-xl bg-accent px-5 text-sm font-bold text-accent-fg hover:bg-accent-hover">Abrir chamado</button>}
          </div>
          <SupportReportList
            reports={reports}
            meta={meta}
            page={page}
            loading={loading}
            error={listError}
            onPageChange={setPage}
            onRetry={() => void load()}
            onSelect={id => onNavigate ? onNavigate(`/app/support/${id}`) : setSelectedId(id)}
          />
        </>
      )}

      <SupportReportDetail reportId={view === 'detail' ? reportId : selectedId} onClose={() => (view === 'detail' ? openList() : setSelectedId(null))} />

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
};
