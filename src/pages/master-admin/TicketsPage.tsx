import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  LuSearch, LuPlus, LuFilter, LuLoader, LuTriangleAlert, LuArrowRight
} from 'react-icons/lu';
import { adminInternalApi, Ticket } from '../../infra/adminInternalApi';
import { Toast } from '../../components/ui/Toast';
import { TicketFormDialog } from './TicketFormDialog';

const PRIORITY_COLORS: Record<string, string> = {
  URGENT: 'text-danger bg-danger/10',
  HIGH: 'text-warning bg-warning/10',
  NORMAL: 'text-accent bg-accent/10',
  LOW: 'text-text-muted bg-surface-2',
};

const STATUS_COLORS: Record<string, string> = {
  OPEN: 'text-support bg-support/10',
  IN_PROGRESS: 'text-accent bg-accent/10',
  WAITING_SHOP: 'text-warning bg-warning/10',
  RESOLVED: 'text-success bg-success/10',
  CANCELLED: 'text-text-muted bg-surface-2',
};

const STATUS_LABELS: Record<string, string> = {
  OPEN: 'Aberto',
  IN_PROGRESS: 'Em atendimento',
  WAITING_SHOP: 'Aguardando salão',
  RESOLVED: 'Resolvido',
  CANCELLED: 'Cancelado',
};

export const TicketsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 25, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [showFilters, setShowFilters] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const page = Number(searchParams.get('page') ?? 1);
  const status = searchParams.get('status') ?? '';
  const priority = searchParams.get('priority') ?? '';
  const unassigned = searchParams.get('unassigned') ?? '';
  const channel = searchParams.get('channel') ?? '';
  const isNew = location.pathname === '/master/tickets/new';

  const load = useCallback(async () => {
    try {
      const res = await adminInternalApi.listTickets({
        page, limit: 25, search, status, priority, unassigned: unassigned || undefined,
        channel: channel || undefined,
      });
      setTickets(res.data);
      setMeta(res.meta);
      setError(null);
    } catch {
      setError('Não foi possível carregar os chamados.');
    } finally {
      setLoading(false);
    }
  }, [page, search, status, priority, unassigned, channel]);

  useEffect(() => { void load(); }, [load]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Atendimento</h1>
        <button
          onClick={() => navigate('/master/tickets/new')}
          className="flex items-center gap-2 px-3 py-1.5 bg-accent text-accent-fg rounded-lg text-sm font-medium hover:bg-accent-hover"
        >
          <LuPlus size={16} /> Novo chamado
        </button>
      </div>

      {/* Search & Filters */}
      <div className="flex items-center gap-2">
        <div className="flex-1 relative">
          <LuSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            aria-label="Buscar chamados por protocolo ou título"
            placeholder="Buscar por protocolo ou título..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && updateParam('search', search)}
            className="w-full pl-9 pr-3 py-2 bg-surface border border-border rounded-lg text-sm placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
        </div>
        <button
          aria-label="Filtros de chamados"
          aria-expanded={showFilters}
          onClick={() => setShowFilters(!showFilters)}
          className={`p-2 rounded-lg border ${showFilters ? 'border-accent bg-accent/10' : 'border-border bg-surface'}`}
        >
          <LuFilter size={16} />
        </button>
      </div>

      {showFilters && (
        <div className="flex flex-wrap gap-2 p-3 bg-surface border border-border rounded-lg">
          <FilterChip
            label="Status"
            value={status}
            options={Object.entries(STATUS_LABELS)}
            onChange={(v) => updateParam('status', v)}
          />
          <FilterChip
            label="Prioridade"
            value={priority}
            options={[['LOW', 'Baixa'], ['NORMAL', 'Normal'], ['HIGH', 'Alta'], ['URGENT', 'Urgente']]}
            onChange={(v) => updateParam('priority', v)}
          />
          <FilterChip
            label="Origem"
            value={channel}
            options={[['IN_APP', 'App do usuário'], ['OTHER', 'Interno']]}
            onChange={(v) => updateParam('channel', v)}
          />
          <button
            onClick={() => updateParam('unassigned', unassigned ? '' : 'true')}
            className={`px-3 py-1 rounded-full text-xs border transition-colors ${
              unassigned ? 'border-accent bg-accent/10 text-accent' : 'border-border text-text-muted hover:border-accent'
            }`}
          >
            Sem responsável
          </button>
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="flex justify-center py-12">
          <LuLoader className="animate-spin text-accent" size={24} />
        </div>
      ) : error ? (
        <div className="text-center py-12">
          <LuTriangleAlert className="mx-auto mb-2 text-warning" size={24} />
          <p className="text-sm text-text-secondary">{error}</p>
          <button onClick={load} className="text-accent text-sm mt-2 hover:underline">Tentar novamente</button>
        </div>
      ) : tickets.length === 0 ? (
        <div className="text-center py-12 text-text-muted text-sm">
          Nenhum chamado encontrado.
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-xl overflow-hidden divide-y divide-border/50">
          {tickets.map((t) => (
            <TicketRow key={t.id} ticket={t} onOpen={() => navigate(`/master/tickets/${t.id}`)} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-text-muted">{meta.total} resultados</span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => updateParam('page', String(page - 1))}
              className="px-3 py-1 rounded border border-border disabled:opacity-40 hover:bg-surface-2"
            >
              Anterior
            </button>
            <span className="text-text-muted">{page}/{meta.totalPages}</span>
            <button
              disabled={page >= meta.totalPages}
              onClick={() => updateParam('page', String(page + 1))}
              className="px-3 py-1 rounded border border-border disabled:opacity-40 hover:bg-surface-2"
            >
              Próxima
            </button>
          </div>
        </div>
      )}

      <TicketFormDialog
        open={isNew}
        onClose={() => navigate('/master/tickets')}
        onSaved={() => {
          setToast({ message: 'Chamado criado.', type: 'success' });
          navigate('/master/tickets');
          void load();
        }}
        onError={(message) => setToast({ message, type: 'error' })}
      />
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};

// ── TicketRow ─────────────────────────────────────────────────────────────────

const TicketRow: React.FC<{ ticket: Ticket; onOpen: () => void }> = ({ ticket: t, onOpen }) => (
  <button
    onClick={onOpen}
    className="w-full text-left flex flex-col items-start gap-2 p-4 hover:bg-surface-2 transition-colors sm:flex-row sm:items-center sm:gap-4"
  >
    <span className={`px-2 py-0.5 rounded text-2xs font-bold shrink-0 ${PRIORITY_COLORS[t.priority] ?? ''}`}>
      {({ URGENT: 'Urgente', HIGH: 'Alta', NORMAL: 'Normal', LOW: 'Baixa' } as Record<string, string>)[t.priority] ?? t.priority}
    </span>
    <div className="w-full min-w-0 sm:flex-1">
      <div className="flex flex-wrap items-center gap-x-2">
        <span className="text-sm font-mono text-text-muted">{t.protocol}</span>
        <span className="text-sm font-medium sm:truncate">{t.title}</span>
        {t.channel === 'IN_APP' && (
          <span className="px-2 py-0.5 rounded text-2xs font-bold text-support bg-support/10 shrink-0">
            App
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
        <span className={`px-2 py-0.5 rounded text-2xs font-medium ${STATUS_COLORS[t.status] ?? ''}`}>
          {STATUS_LABELS[t.status] ?? t.status}
        </span>
        {t.createdBy?.name && <span className="text-xs text-text-muted">{t.createdBy.name}</span>}
        {t.barbershop && <span className="text-xs text-text-muted">{t.barbershop.name}</span>}
        <span className="text-xs text-text-muted">
          {new Date(t.createdAt).toLocaleDateString('pt-BR')}
        </span>
      </div>
    </div>
    <div className="shrink-0 sm:text-right">
      {t.assignedTo ? (
        <span className="text-xs text-text-muted">{t.assignedTo.name}</span>
      ) : (
        <span className="text-xs text-warning">Sem responsável</span>
      )}
    </div>
    <LuArrowRight size={14} className="hidden text-text-muted shrink-0 sm:block" />
  </button>
);

// ── FilterChip ────────────────────────────────────────────────────────────────

const FilterChip: React.FC<{
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}> = ({ label, value, options, onChange }) => (
  <div className="relative">
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="appearance-none px-3 py-1 pr-6 rounded-full text-xs border border-border bg-surface text-text-primary focus:outline-none focus:border-accent"
    >
      <option value="">{label}</option>
      {options.map(([v, l]) => (
        <option key={v} value={v}>{l}</option>
      ))}
    </select>
  </div>
);

export default TicketsPage;
