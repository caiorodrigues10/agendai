import React from 'react';
import { Button } from '../../components/ui/Button';
import { LuDownload as Download, LuTrash2 as Trash2, LuFileSpreadsheet as FileSpreadsheet } from 'react-icons/lu';
import { dataExportApi, type ExportJob, type ExportPeriodPreset, type ExportModuleKey, type ExportFormat } from '../../infra/dataExportApi';
import { authStorage } from '../../infra/authStorage';
import { hasSegmentFeature } from '../../shared/segments';
import { useSegmentLabels } from '../../hooks/useSegmentLabels';

const PERIOD_CARDS: { preset: ExportPeriodPreset; label: string; description: string }[] = [
  { preset: 'TODAY', label: 'Hoje', description: 'O dia inteiro' },
  { preset: 'THIS_WEEK', label: 'Esta semana', description: 'Domingo a sábado' },
  { preset: 'THIS_MONTH', label: 'Este mês', description: 'Do dia 1 até hoje' },
  { preset: 'LAST_3_MONTHS', label: '3 meses', description: 'Últimos 3 meses' },
  { preset: 'LAST_6_MONTHS', label: '6 meses', description: 'Últimos 6 meses' },
  { preset: 'LAST_12_MONTHS', label: '1 ano', description: 'Últimos 12 meses' },
  { preset: 'CUSTOM', label: 'Personalizado', description: 'Data inicial e final' },
  { preset: 'ALL', label: 'Tudo', description: 'Backup completo' },
];

const MODULE_GROUPS_BASE: { group: string; modules: { key: ExportModuleKey; label: string }[] }[] = [
  {
    group: 'Essencial',
    modules: [
      { key: 'appointments', label: 'Agendamentos' },
      { key: 'clients', label: 'Clientes' },
      { key: 'services', label: 'Serviços' },
      { key: 'team', label: 'Equipe' },
    ],
  },
  {
    group: 'Financeiro',
    modules: [
      { key: 'financial', label: 'Financeiro (receitas, despesas, caixa, lucro)' },
      { key: 'commissions', label: 'Comissões' },
    ],
  },
  {
    group: 'Comércio',
    modules: [
      { key: 'products', label: 'Produtos e estoque' },
      { key: 'sales', label: 'Vendas (PDV)' },
      { key: 'packages', label: 'Pacotes' },
      { key: 'fiado', label: 'Fiado' },
    ],
  },
  {
    group: 'Relacionamento',
    modules: [
      { key: 'queue', label: 'Fila' },
      { key: 'waitlist', label: 'Lista de espera' },
      { key: 'reviews', label: 'Avaliações' },
      { key: 'loyalty', label: 'Fidelidade, indicações e vouchers' },
      { key: 'posts', label: 'Posts e galeria' },
    ],
  },
  {
    group: 'Configurações',
    modules: [{ key: 'settings', label: 'Configurações do negócio' }],
  },
];

const LEGAL_MODULE_GROUP: { group: string; modules: { key: ExportModuleKey; label: string }[] } = {
  group: 'Escritório',
  modules: [
    { key: 'cases', label: 'Processos (sigilo profissional)' },
    { key: 'caseFees', label: 'Honorários de êxito' },
  ],
};

export const DataExportWizard: React.FC<{ barbershopId: string; onNotify: (message: string, type: 'success' | 'error') => void }> = ({
  barbershopId,
  onNotify,
}) => {
  const { rawSegment } = useSegmentLabels();
  const isLegal = hasSegmentFeature(rawSegment, 'caseManagement');
  const moduleGroups = React.useMemo(
    () => [...MODULE_GROUPS_BASE, ...(isLegal ? [LEGAL_MODULE_GROUP] : [])],
    [isLegal]
  );
  const [preset, setPreset] = React.useState<ExportPeriodPreset>('THIS_MONTH');
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');
  const [modules, setModules] = React.useState<ExportModuleKey[]>([
    'appointments',
    'clients',
    'services',
    'team',
    'financial',
    'commissions',
    // Processos é opt-in (dado sigiloso): nunca vem marcado por padrão,
    // nem para LAW_FIRM. Honorários de êxito seguem disponíveis no padrão.
    ...(isLegal ? (['caseFees'] as const) : []),
  ]);
  const [format, setFormat] = React.useState<ExportFormat>('XLSX');
  const [anonymize, setAnonymize] = React.useState(false);
  const [includeCase, setIncludeCase] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [currentJob, setCurrentJob] = React.useState<ExportJob | null>(null);
  const [history, setHistory] = React.useState<ExportJob[]>([]);
  const [userInteracted, setUserInteracted] = React.useState(false);

  const loadHistory = React.useCallback(async () => {
    try {
      const jobs = await dataExportApi.list(barbershopId);
      setHistory(jobs);
    } catch {
      onNotify('Não foi possível carregar o histórico de exportações.', 'error');
    }
  }, [barbershopId, onNotify]);

  React.useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  // Polling do job atual até ele sair de "processando".
  React.useEffect(() => {
    if (!currentJob || currentJob.status !== 'PROCESSING' && currentJob.status !== 'PENDING') {
      return;
    }
    const timer = window.setInterval(async () => {
      try {
        const job = await dataExportApi.get(barbershopId, currentJob.id);
        setCurrentJob(job);
        if (job.status === 'COMPLETED' || job.status === 'FAILED' || job.status === 'EXPIRED') {
          void loadHistory();
        }
      } catch {
        // Ignora falhas transitórias de rede.
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [currentJob, barbershopId, loadHistory]);

  const toggleModule = (key: ExportModuleKey): void => {
    setUserInteracted(true);
    setModules((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  };

  // includeCase não depende de anonymize: Processos pode ser exportado
  // anonimizado (o backend mascara os campos pessoais da aba).
  const caseWarning = React.useMemo(() => {
    if (!userInteracted) return null;
    if (includeCase && !modules.includes('cases')) {
      return {
        message:
          'Incluir caso/processo requer o módulo Processos selecionado. Marque “Processos” ou desligue “Incluir caso/processo”.',
        type: 'error' as const,
      };
    }
    if (modules.includes('cases') && !includeCase) {
      return {
        message:
          'O módulo Processos está selecionado, mas “Incluir caso/processo” está desligado — dados internos do processo não serão exportados.',
        type: 'warning' as const,
      };
    }
    return null;
  }, [includeCase, modules, userInteracted]);

  const applyPreset = (presetName: 'GERENTIAL' | 'BACKUP'): void => {
    setUserInteracted(true);
    if (presetName === 'GERENTIAL') {
      setModules(['financial', 'commissions', 'services', 'team']);
      setIncludeCase(false);
    } else {
      setModules([
        'appointments',
        'clients',
        'services',
        'team',
        'financial',
        'commissions',
        'products',
        'sales',
        'packages',
        'fiado',
        'queue',
        'waitlist',
        'reviews',
        'loyalty',
        'posts',
        'settings',
        ...(isLegal ? (['cases', 'caseFees'] as const) : []),
      ]);
      // O backup completo marca Processos, então liga includeCase junto:
      // sem isso o backend descartaria a aba e o backup sairia sem Processos.
      setIncludeCase(isLegal);
    }
  };

  const handleGenerate = async (): Promise<void> => {
    if (caseWarning?.type === 'error') return;
    setBusy(true);
    try {
      const job = await dataExportApi.create(barbershopId, {
        periodPreset: preset,
        dateFrom: preset === 'CUSTOM' ? dateFrom : undefined,
        dateTo: preset === 'CUSTOM' ? dateTo : undefined,
        modules,
        format,
        options: { anonymize, includeCase },
      });
      setCurrentJob(job);
      onNotify('Exportação enfileirada. Acompanhe o progresso abaixo.', 'success');
      void loadHistory();
    } catch {
      onNotify('Não foi possível gerar a exportação.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (job: ExportJob): Promise<void> => {
    try {
      const url = dataExportApi.downloadUrl(barbershopId, job.id);
      const tokenValue = authStorage.getAccessToken();
      const response = await fetch(url, {
        headers: tokenValue ? { Authorization: `Bearer ${tokenValue}` } : {},
        credentials: 'include',
      });
      if (!response.ok) throw new Error('download failed');
      const blob = await response.blob();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = job.fileName ?? 'exportacao.xlsx';
      link.click();
      URL.revokeObjectURL(link.href);
    } catch {
      onNotify('Não foi possível baixar a exportação (link expirado?).', 'error');
    }
  };

  const handleRemove = async (job: ExportJob): Promise<void> => {
    try {
      await dataExportApi.remove(barbershopId, job.id);
      await loadHistory();
      if (currentJob?.id === job.id) setCurrentJob(null);
    } catch {
      onNotify('Não foi possível excluir a exportação.', 'error');
    }
  };

  return (
    <div className="bg-surface border border-border rounded-xl p-5" data-testid="data-export-wizard">
      <div className="mb-4 flex items-center gap-2">
        <FileSpreadsheet size={18} className="text-text-primary" aria-hidden="true" />
        <h3 className="text-lg font-bold text-text-primary">Exportar dados</h3>
      </div>

      <p className="mb-4 text-sm text-text-secondary">
        Gera uma planilha com os dados do negócio para o período escolhido. Contém dados pessoais de clientes —
        proteja o arquivo conforme a LGPD.
      </p>

      {/* Período */}
      <section className="mb-5">
        <h4 className="mb-2 text-sm font-semibold text-text-primary">Período</h4>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PERIOD_CARDS.map((card) => (
            <button
              key={card.preset}
              type="button"
              onClick={() => setPreset(card.preset)}
              className={`rounded-xl border px-3 py-2 text-left text-sm transition ${
                preset === card.preset
                  ? 'border-accent bg-accent/10 text-text-primary'
                  : 'border-border bg-bg text-text-secondary hover:bg-surface'
              }`}
              data-testid={`export-period-${card.preset}`}
            >
              <div className="font-semibold">{card.label}</div>
              <div className="text-xs opacity-80">{card.description}</div>
            </button>
          ))}
        </div>
        {preset === 'CUSTOM' ? (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="text-xs text-text-secondary">
              Data inicial
              <input
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-bg px-2 py-1.5 text-text-primary"
                data-testid="export-date-from"
              />
            </label>
            <label className="text-xs text-text-secondary">
              Data final
              <input
                type="date"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-bg px-2 py-1.5 text-text-primary"
                data-testid="export-date-to"
              />
            </label>
          </div>
        ) : null}
      </section>

      {/* O que incluir */}
      <section className="mb-5">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-text-primary">O que incluir</h4>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => applyPreset('GERENTIAL')}
              className="text-xs text-accent hover:underline"
              data-testid="export-preset-gerential"
            >
              Relatório gerencial
            </button>
            <button
              type="button"
              onClick={() => applyPreset('BACKUP')}
              className="text-xs text-accent hover:underline"
              data-testid="export-preset-backup"
            >
              Backup completo
            </button>
          </div>
        </div>
        <div className="space-y-3">
          {moduleGroups.map((group) => (
            <div key={group.group}>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-muted">{group.group}</div>
              <div className="flex flex-wrap gap-2">
                {group.modules.map((module) => (
                  <label
                    key={module.key}
                    className={`flex min-h-11 cursor-pointer focus-within:ring-2 focus-within:ring-focus items-center rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                      modules.includes(module.key)
                        ? 'border-accent bg-accent/10 text-text-primary'
                        : 'border-border bg-bg text-text-secondary hover:border-accent/50 hover:text-text-primary'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={modules.includes(module.key)}
                      onChange={() => toggleModule(module.key)}
                      className="sr-only"
                      data-testid={`export-module-${module.key}`}
                    />
                    <span className={`mr-2 flex h-4 w-4 items-center justify-center rounded-md border text-[10px] ${modules.includes(module.key) ? 'border-accent bg-accent text-accent-fg' : 'border-border-strong'}`} aria-hidden>
                      {modules.includes(module.key) ? '✓' : ''}
                    </span>
                    {module.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Formato e opções */}
      <section className="mb-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-sm text-text-primary">
            Formato
            <select
              value={format}
              onChange={(event) => setFormat(event.target.value as ExportFormat)}
              className="mt-1 w-full rounded-lg border border-border bg-bg px-2 py-1.5 text-text-primary"
              data-testid="export-format"
            >
              <option value="XLSX">Excel (.xlsx)</option>
              <option value="CSV_ZIP">CSVs em .zip</option>
              <option value="PDF">PDF (relatório)</option>
            </select>
          </label>
          <label className={`flex min-h-12 cursor-pointer focus-within:ring-2 focus-within:ring-focus items-center gap-3 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${anonymize ? 'border-accent bg-accent/10 text-text-primary' : 'border-border bg-bg text-text-secondary hover:border-accent/50'}`}>
            <input
              type="checkbox"
              checked={anonymize}
              onChange={(event) => {
                setUserInteracted(true);
                setAnonymize(event.target.checked);
              }}
              className="sr-only"
              data-testid="export-anonymize"
            />
            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs ${anonymize ? 'border-accent bg-accent text-accent-fg' : 'border-border-strong'}`} aria-hidden>{anonymize ? '✓' : ''}</span>
            Anonimizar dados pessoais (relatório para contador)
          </label>
          {isLegal && (
            <label className={`flex min-h-12 cursor-pointer focus-within:ring-2 focus-within:ring-focus items-center gap-3 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${includeCase ? 'border-accent bg-accent/10 text-text-primary' : 'border-border bg-bg text-text-secondary hover:border-accent/50'}`}>
              <input
                type="checkbox"
                checked={includeCase}
                onChange={(event) => {
                  setUserInteracted(true);
                  setIncludeCase(event.target.checked);
                }}
                className="sr-only"
                data-testid="export-include-case"
              />
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs ${includeCase ? 'border-accent bg-accent text-accent-fg' : 'border-border-strong'}`} aria-hidden>{includeCase ? '✓' : ''}</span>
              Incluir caso/processo (dados internos do escritório)
            </label>
          )}
          {isLegal && anonymize ? (
            <p className="col-span-2 text-xs text-text-secondary" data-testid="export-case-anonymize-hint">
              Com “Anonimizar dados pessoais” ligado, a aba Processos sai com nome, WhatsApp, número do processo,
              apelido, parte adversária, título e advogado mascarados. Valores e datas permanecem.
            </p>
          ) : null}
        </div>
      </section>

      {caseWarning && (
        <p
          className={`mb-3 text-xs rounded-lg border px-3 py-2 ${
            caseWarning.type === 'error'
              ? 'border-danger bg-danger/10 text-danger'
              : 'border-accent bg-accent/10 text-accent'
          }`}
          data-testid="export-case-warning"
        >
          {caseWarning.message}
        </p>
      )}

      <Button
        onClick={() => void handleGenerate()}
        disabled={busy || modules.length === 0 || caseWarning?.type === 'error'}
        data-testid="export-generate"
      >
        {busy ? 'Gerando...' : 'Gerar planilha'}
      </Button>

      {currentJob ? (
        <div className="mt-5 rounded-xl border border-border bg-bg p-3" data-testid="export-progress">
          <div className="flex items-center justify-between text-sm text-text-primary">
            <span>
              {currentJob.status === 'COMPLETED'
                ? 'Pronto para download'
                : currentJob.status === 'FAILED'
                  ? 'Falhou'
                  : 'Gerando...'}
            </span>
            {currentJob.progress ? (
              <span className="text-xs text-text-secondary">
                {currentJob.progress.sheetsDone}/{currentJob.progress.sheetsTotal} abas
                {currentJob.progress.currentSheet ? ` — ${currentJob.progress.currentSheet}` : ''}
              </span>
            ) : null}
          </div>
          {currentJob.status === 'COMPLETED' ? (
            <button
              type="button"
              onClick={() => void handleDownload(currentJob)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-white"
              data-testid="export-download"
            >
              <Download size={14} /> Baixar {currentJob.fileName}
            </button>
          ) : null}
          {currentJob.status === 'FAILED' ? (
            <p className="mt-2 text-xs text-danger">{currentJob.errorMessage}</p>
          ) : null}
        </div>
      ) : null}

      <section className="mt-6">
        <h4 className="mb-2 text-sm font-semibold text-text-primary">Histórico</h4>
        {history.length === 0 ? (
          <p className="text-xs text-text-secondary" data-testid="export-history-empty">
            Nenhuma exportação ainda.
          </p>
        ) : (
          <ul className="space-y-2" data-testid="export-history">
            {history.map((job) => (
              <li
                key={job.id}
                className="flex items-center justify-between rounded-lg border border-border bg-bg px-3 py-2 text-sm"
                data-testid={`export-history-item-${job.id}`}
              >
                <div>
                  <div className="font-medium text-text-primary">{job.fileName ?? job.periodPreset}</div>
                  <div className="text-xs text-text-secondary">
                    {new Date(job.createdAt).toLocaleString('pt-BR')} · {job.fileSizeBytes ?? 0} bytes · {job.status}
                  </div>
                </div>
                <div className="flex gap-2">
                  {job.status === 'COMPLETED' ? (
                    <button
                      type="button"
                      onClick={() => void handleDownload(job)}
                      className="rounded-lg border border-border px-2 py-1 text-xs"
                      data-testid={`export-download-${job.id}`}
                    >
                      <Download size={12} />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void handleRemove(job)}
                    className="rounded-lg border border-border px-2 py-1 text-xs"
                    data-testid={`export-remove-${job.id}`}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
