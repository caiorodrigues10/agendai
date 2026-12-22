import React, { useCallback, useEffect, useState } from 'react';
import {
  LuCircleHelp as HelpCircle,
  LuLoaderCircle as Loader2,
  LuRefreshCw as RefreshCw,
  LuSettings as Settings,
} from 'react-icons/lu';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { SectionError, SectionSelect } from '../../../components/patterns';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '../../../components/ui/chart';
import { ApiError } from '../../../infra/apiClient';
import {
  profitApi,
  type ProfitEntry,
  type ProfitPeriodData,
  type ProfitSettings,
  type ProfitTrendPoint,
} from '../../../infra/profitApi';

interface ProfitEnginePanelProps {
  barbershopId: string;
  readOnly?: boolean;
}

const brl = (n: number) =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

const pct = (n: number) => `${n.toFixed(1)}%`;

const getCurrentPeriod = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

/** "2026-12" → "dezembro de 2026" */
const periodLabel = (period: string) => {
  const [year, month] = period.split('-').map(Number);
  if (!year || !month) return period;
  return new Date(year, month - 1, 1).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });
};

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  });

const chartConfig = {
  revenue: { label: 'Receita', color: 'var(--chart-1)' },
  netProfit: { label: 'Lucro Líquido', color: 'var(--chart-2)' },
  margin: { label: 'Margem %', color: 'var(--chart-3)' },
} satisfies ChartConfig;

type ProfitSection = 'overview' | 'service' | 'staff' | 'trend';

const PROFIT_SECTIONS = [
  {
    id: 'overview',
    label: 'Resumo do mês',
    description: 'Para onde foi o dinheiro que entrou: custos, impostos, comissões e o que sobrou.',
  },
  {
    id: 'service',
    label: 'Por serviço',
    description: 'Descubra quais serviços dão mais (ou menos) lucro.',
  },
  {
    id: 'staff',
    label: 'Por profissional',
    description: 'Veja quanto cada profissional vendeu, quanto recebeu de comissão e quanto sobrou.',
  },
  {
    id: 'trend',
    label: 'Evolução (6 meses)',
    description: 'Veja se o lucro está subindo ou caindo mês a mês.',
  },
] satisfies { id: ProfitSection; label: string; description: string }[];

const cardClass =
  'rounded-2xl border border-border bg-surface p-4 shadow-[0_18px_44px_-32px_rgba(0,0,0,0.7)]';

const compactCardClass =
  'rounded-2xl border border-border bg-bg p-4 transition-colors hover:border-accent/35 hover:bg-surface-2/60';

const EmptyProfitState: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="rounded-2xl border border-dashed border-border bg-bg px-6 py-10 text-center text-sm text-text-secondary">
    {children}
  </div>
);

/** Uma linha da conta "o que entrou − o que saiu = o que sobrou". */
const CostRow: React.FC<{ label: string; hint: string; value: number }> = ({
  label,
  hint,
  value,
}) => (
  <div className="flex items-start justify-between gap-4">
    <div className="min-w-0">
      <div className="text-text-primary">{label}</div>
      <div className="text-xs text-text-muted">{hint}</div>
    </div>
    <span className="shrink-0 font-bold text-danger">-{brl(value)}</span>
  </div>
);

const marginHint = (margin: number) =>
  margin >= 0
    ? `De cada R$ 100 vendidos, sobram R$ ${margin.toFixed(0)}.`
    : `A cada R$ 100 vendidos, você perde R$ ${Math.abs(margin).toFixed(0)}.`;

export const ProfitEnginePanel: React.FC<ProfitEnginePanelProps> = ({
  barbershopId,
  readOnly = false,
}) => {
  const [period, setPeriod] = useState(getCurrentPeriod());
  const [settings, setSettings] = useState<ProfitSettings | null>(null);
  const [periodData, setPeriodData] = useState<ProfitPeriodData | null>(null);
  const [trend, setTrend] = useState<ProfitTrendPoint[]>([]);
  const [byService, setByService] = useState<ProfitEntry[]>([]);
  const [byStaff, setByStaff] = useState<ProfitEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [computing, setComputing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfitSection>('overview');
  const [showSettings, setShowSettings] = useState(false);
  const [taxRate, setTaxRate] = useState('');
  const [commission, setCommission] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [s, p, t, svc, stf] = await Promise.all([
        profitApi.getSettings(barbershopId),
        profitApi.getPeriodProfit(barbershopId, period),
        profitApi.getTrend(barbershopId, 6),
        profitApi.getByService(barbershopId, period),
        profitApi.getByStaff(barbershopId, period),
      ]);
      setSettings(s);
      setPeriodData(p);
      setTrend(t);
      setByService(svc);
      setByStaff(stf);
      setTaxRate(String(s.defaultTaxRate));
      setCommission(String(s.defaultCommission));
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Erro ao carregar dados';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [barbershopId, period]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCompute = async () => {
    try {
      setComputing(true);
      setError(null);
      setNotice(null);
      await profitApi.computePeriod(barbershopId, period);
      await loadData();
      setNotice(`Números de ${periodLabel(period)} atualizados.`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Erro ao atualizar os números';
      setError(msg);
    } finally {
      setComputing(false);
    }
  };

  const handleSaveSettings = async () => {
    try {
      setNotice(null);
      await profitApi.updateSettings(barbershopId, {
        defaultTaxRate: parseFloat(taxRate) || 0,
        defaultCommission: parseFloat(commission) || 0,
      });
      setShowSettings(false);
      await loadData();
      setNotice('Porcentagens salvas. Clique em “Atualizar números” para aplicar no mês.');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Erro ao salvar configurações';
      setError(msg);
    }
  };

  if (loading && !periodData) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-border bg-surface p-12">
        <Loader2 size={24} className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  const totals = periodData?.totals;
  const revenue = totals?.revenue ?? 0;
  const netProfit = totals?.netProfit ?? 0;
  const margin = totals?.marginPercent ?? 0;
  const hasData = Boolean(periodData && (periodData.entries.length > 0 || revenue > 0));
  const monthName = periodLabel(period);
  const lastComputed =
    periodData?.entries.reduce<string | null>(
      (latest, entry) => (!latest || entry.computedAt > latest ? entry.computedAt : latest),
      null
    ) ?? null;
  const emptyText = readOnly
    ? 'Ainda não há dados para este mês.'
    : 'Ainda não há dados. Clique em “Atualizar números” para gerar.';

  const summaryTone = netProfit >= 0 ? 'border-success/30 bg-success/10' : 'border-danger/30 bg-danger/10';

  const kpis = [
    {
      label: 'Entrou (receita)',
      value: brl(revenue),
      tone: 'text-text-primary',
      hint: 'Tudo o que foi vendido no mês.',
    },
    {
      label: netProfit >= 0 ? 'Sobrou (lucro)' : 'Faltou (prejuízo)',
      value: brl(netProfit),
      tone: netProfit >= 0 ? 'text-success' : 'text-danger',
      hint:
        netProfit >= 0
          ? 'O que ficou depois de pagar tudo.'
          : 'Os custos passaram do que entrou.',
    },
    {
      label: 'Margem de lucro',
      value: pct(margin),
      tone: margin >= 0 ? 'text-text-primary' : 'text-danger',
      hint: marginHint(margin),
    },
    {
      label: 'Impostos',
      value: brl(totals?.taxAmount ?? 0),
      tone: 'text-warning',
      hint: 'Parte da receita que vai para impostos.',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-[0_22px_60px_-40px_rgba(0,0,0,0.9)]">
        <div className="flex flex-col gap-4 border-b border-border bg-gradient-to-r from-accent/10 via-transparent to-transparent p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-text-primary">Lucro do mês</h2>
            <p className="mt-1 max-w-xl text-sm text-text-secondary">
              Veja quanto realmente sobrou no caixa depois de pagar custos, impostos e comissões.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-1">
              <label htmlFor="profit-period" className="text-xs font-semibold text-text-secondary">
                Mês
              </label>
              <input
                id="profit-period"
                type="month"
                value={period}
                onChange={e => setPeriod(e.target.value)}
                className="min-h-11 rounded-xl border border-border bg-bg px-3 text-sm font-semibold text-text-primary outline-none focus:border-accent"
              />
            </div>
            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={() => setShowSettings(!showSettings)}
                  aria-expanded={showSettings}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-bg px-3 text-sm font-semibold text-text-secondary transition hover:bg-surface-2 hover:text-text-primary"
                >
                  <Settings size={16} aria-hidden />
                  Impostos e comissão
                </button>
                <button
                  type="button"
                  onClick={handleCompute}
                  disabled={computing}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg shadow-lg shadow-accent/15 transition hover:bg-accent-hover disabled:opacity-50"
                >
                  {computing ? (
                    <Loader2 size={16} className="animate-spin" aria-hidden />
                  ) : (
                    <RefreshCw size={16} aria-hidden />
                  )}
                  {computing ? 'Atualizando…' : 'Atualizar números'}
                </button>
              </>
            )}
          </div>
        </div>

        <details
          open={!hasData}
          className="group border-b border-border px-5 py-3 text-sm text-text-secondary"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold text-text-primary">
            <HelpCircle size={16} className="text-accent" aria-hidden />
            Como funciona esta página
          </summary>
          <ol className="mt-2 list-decimal space-y-1.5 pb-2 pl-6">
            <li>
              <strong className="text-text-primary">Escolha o mês</strong> que você quer analisar.
            </li>
            {!readOnly && (
              <li>
                <strong className="text-text-primary">Informe seus impostos e comissão</strong> (só
                uma vez). Se não souber o imposto, pergunte ao seu contador ou deixe 0.
              </li>
            )}
            <li>
              <strong className="text-text-primary">
                {readOnly ? 'Leia o resultado' : 'Clique em “Atualizar números”'}
              </strong>{' '}
              {readOnly
                ? 'dos cartões abaixo: o que entrou, o que sobrou e para onde foi o dinheiro.'
                : 'para o sistema somar as vendas e os custos registrados e mostrar quanto sobrou.'}
            </li>
            {!readOnly && (
              <li>
                <strong className="text-text-primary">Leia o resultado</strong> nos cartões abaixo e
                use “Ver detalhes por” para descobrir quais serviços e profissionais dão mais lucro.
              </li>
            )}
          </ol>
        </details>

        {showSettings && !readOnly && (
          <div className="m-5 rounded-2xl border border-border bg-bg p-4">
            <h3 className="font-bold text-text-primary">Impostos e comissão</h3>
            <p className="mt-1 text-sm text-text-secondary">
              Essas porcentagens entram na conta do lucro de todos os meses.
            </p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profit-tax" className="text-sm font-medium text-text-primary">
                  Imposto sobre as vendas (%)
                </label>
                <input
                  type="number"
                  id="profit-tax"
                  aria-describedby="profit-tax-help"
                  value={taxRate}
                  onChange={e => setTaxRate(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-text-primary outline-none focus:border-accent"
                  min="0"
                  max="100"
                  step="0.1"
                />
                <p id="profit-tax-help" className="mt-1 text-xs text-text-muted">
                  Quanto de cada venda vai para impostos. Exemplo: 6 significa R$ 6 a cada R$ 100
                  vendidos. Não sabe? Pergunte ao seu contador ou deixe 0.
                </p>
              </div>
              <div>
                <label
                  htmlFor="profit-commission"
                  className="text-sm font-medium text-text-primary"
                >
                  Comissão da equipe (%)
                </label>
                <input
                  type="number"
                  id="profit-commission"
                  aria-describedby="profit-commission-help"
                  value={commission}
                  onChange={e => setCommission(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-text-primary outline-none focus:border-accent"
                  min="0"
                  max="100"
                  step="0.1"
                />
                <p id="profit-commission-help" className="mt-1 text-xs text-text-muted">
                  Quanto do valor do serviço fica com o profissional. Exemplo: 40 significa R$ 40 a
                  cada R$ 100 atendidos.
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="min-h-11 rounded-xl border border-border px-4 text-sm font-bold text-text-secondary transition hover:bg-surface-2 hover:text-text-primary"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveSettings}
                className="min-h-11 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg transition hover:bg-accent-hover"
              >
                Salvar porcentagens
              </button>
            </div>
          </div>
        )}

        {error && <SectionError message={error} onRetry={loadData} className="mx-5 mt-5" />}

        {notice && (
          <p
            role="status"
            className="mx-5 mt-5 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-text-primary"
          >
            {notice}
          </p>
        )}

        {hasData ? (
          <div className="space-y-4 p-5">
            <p className={`rounded-2xl border px-4 py-3 text-sm text-text-primary ${summaryTone}`}>
              Em <strong>{monthName}</strong> você vendeu <strong>{brl(revenue)}</strong>.{' '}
              {netProfit >= 0 ? (
                <>
                  Depois de pagar custos, impostos e comissões, <strong>sobraram {brl(netProfit)}</strong>{' '}
                  de lucro.
                </>
              ) : (
                <>
                  Os custos, impostos e comissões somaram mais do que isso:{' '}
                  <strong>o resultado foi um prejuízo de {brl(Math.abs(netProfit))}</strong>.
                </>
              )}
            </p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {kpis.map(item => (
                <div key={item.label} className="rounded-2xl border border-border bg-bg p-4">
                  <div className="text-xs font-bold uppercase tracking-[0.12em] text-text-secondary">
                    {item.label}
                  </div>
                  <div className={`mt-2 text-2xl font-extrabold ${item.tone}`}>{item.value}</div>
                  <p className="mt-1 text-xs text-text-muted">{item.hint}</p>
                </div>
              ))}
            </div>
            {!readOnly && lastComputed && (
              <p className="text-xs text-text-muted">
                Números atualizados em {formatDateTime(lastComputed)}. Se você registrou vendas ou
                custos depois disso, clique em “Atualizar números”.
              </p>
            )}
          </div>
        ) : (
          <div className="p-5">
            <EmptyProfitState>
              <p className="font-semibold text-text-primary">
                Os números de {monthName} ainda não foram calculados.
              </p>
              <p className="mt-1">
                {readOnly
                  ? 'Peça para o dono da loja atualizar os números deste mês.'
                  : 'Clique em “Atualizar números” para ver quanto você vendeu e quanto sobrou.'}
              </p>
            </EmptyProfitState>
          </div>
        )}
      </div>

      {hasData && (
        <div className="space-y-3">
          <SectionSelect<ProfitSection>
            label="Ver detalhes por"
            options={PROFIT_SECTIONS}
            value={activeTab}
            onChange={setActiveTab}
          />
          <div role="region" aria-label="Detalhes do lucro" className="min-w-0">
            {activeTab === 'overview' && periodData && (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className={cardClass}>
                  <h3 className="font-bold text-text-primary">Para onde foi o dinheiro</h3>
                  <p className="mb-3 mt-1 text-xs text-text-muted">
                    Do que entrou, tiramos cada custo abaixo. O que sobra é o seu lucro.
                  </p>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-text-primary">Vendas (receita)</div>
                        <div className="text-xs text-text-muted">Tudo o que entrou no mês.</div>
                      </div>
                      <span className="shrink-0 font-bold text-text-primary">
                        {brl(periodData.totals.revenue)}
                      </span>
                    </div>
                    <CostRow
                      label="Custo dos produtos vendidos"
                      hint="O que você pagou pelos produtos que vendeu."
                      value={periodData.totals.directCosts ?? 0}
                    />
                    <CostRow
                      label="Despesas fixas do negócio"
                      hint="Gastos que existem todo mês, como aluguel e folha."
                      value={periodData.totals.overheadCosts}
                    />
                    <CostRow
                      label="Custos de operação"
                      hint="Gastos do dia a dia para manter o atendimento funcionando."
                      value={periodData.totals.operationalCosts ?? 0}
                    />
                    <CostRow
                      label="Impostos"
                      hint="Calculados pela porcentagem que você definiu."
                      value={periodData.totals.taxAmount}
                    />
                    <CostRow
                      label="Comissões da equipe"
                      hint="O que fica com os profissionais pelos serviços feitos."
                      value={periodData.totals.commissionAmt}
                    />
                    <div className="flex items-center justify-between gap-4 border-t border-border pt-3 font-bold text-text-primary">
                      <span>{periodData.totals.netProfit >= 0 ? 'O que sobrou (lucro)' : 'O que faltou (prejuízo)'}</span>
                      <span
                        className={periodData.totals.netProfit >= 0 ? 'text-success' : 'text-danger'}
                      >
                        {brl(periodData.totals.netProfit)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className={cardClass}>
                  <h3 className="font-bold text-text-primary">Porcentagens usadas na conta</h3>
                  <p className="mb-3 mt-1 text-xs text-text-muted">
                    Estes são os valores que você definiu em “Impostos e comissão”.
                  </p>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-text-primary">Imposto sobre as vendas</div>
                        <div className="text-xs text-text-muted">Parte de cada venda que vai para impostos.</div>
                      </div>
                      <span className="shrink-0 font-bold text-text-primary">
                        {settings ? `${settings.defaultTaxRate}%` : '-'}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-text-primary">Comissão da equipe</div>
                        <div className="text-xs text-text-muted">Parte do serviço que fica com o profissional.</div>
                      </div>
                      <span className="shrink-0 font-bold text-text-primary">
                        {settings ? `${settings.defaultCommission}%` : '-'}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-4 border-t border-border pt-3">
                      <div className="min-w-0">
                        <div className="text-text-primary">Margem de lucro</div>
                        <div className="text-xs text-text-muted">{marginHint(periodData.totals.marginPercent)}</div>
                      </div>
                      <span
                        className={`shrink-0 font-bold ${periodData.totals.marginPercent >= 0 ? 'text-text-primary' : 'text-danger'}`}
                      >
                        {pct(periodData.totals.marginPercent)}
                      </span>
                    </div>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => setShowSettings(true)}
                      className="mt-4 min-h-11 rounded-xl border border-border px-4 text-sm font-semibold text-text-secondary transition hover:bg-surface-2 hover:text-text-primary"
                    >
                      Mudar porcentagens
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'service' && (
              <div className={cardClass}>
                <h3 className="font-bold text-text-primary">Lucro por serviço</h3>
                <p className="mb-3 mt-1 text-xs text-text-muted">
                  Do valor vendido em cada serviço, quanto sobrou depois dos custos.
                </p>
                {byService.length === 0 ? (
                  <EmptyProfitState>{emptyText}</EmptyProfitState>
                ) : (
                  <div className="space-y-2">
                    {byService.map(entry => (
                      <div key={entry.id} className={compactCardClass}>
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="font-bold text-text-primary">
                              {entry.service?.name ?? 'Serviço'}
                            </div>
                            <div className="text-sm text-text-secondary">
                              Margem: {pct(entry.marginPercent)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-text-primary">
                              {brl(Number(entry.revenue))}
                              <span className="ml-1 text-xs font-normal text-text-muted">vendido</span>
                            </div>
                            <div
                              className={`text-sm font-semibold ${Number(entry.netProfit) >= 0 ? 'text-success' : 'text-danger'}`}
                            >
                              Lucro: {brl(Number(entry.netProfit))}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'staff' && (
              <div className={cardClass}>
                <h3 className="font-bold text-text-primary">Lucro por profissional</h3>
                <p className="mb-3 mt-1 text-xs text-text-muted">
                  Quanto cada profissional vendeu, quanto recebeu de comissão e quanto sobrou para a
                  loja.
                </p>
                {byStaff.length === 0 ? (
                  <EmptyProfitState>{emptyText}</EmptyProfitState>
                ) : (
                  <div className="space-y-2">
                    {byStaff.map(entry => (
                      <div key={entry.id} className={compactCardClass}>
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="font-bold text-text-primary">
                              {entry.staff?.name ?? 'Profissional'}
                            </div>
                            <div className="text-sm text-text-secondary">
                              Margem: {pct(entry.marginPercent)} · Comissão:{' '}
                              {brl(Number(entry.commissionAmt))}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-text-primary">
                              {brl(Number(entry.revenue))}
                              <span className="ml-1 text-xs font-normal text-text-muted">vendido</span>
                            </div>
                            <div
                              className={`text-sm font-semibold ${Number(entry.netProfit) >= 0 ? 'text-success' : 'text-danger'}`}
                            >
                              Lucro: {brl(Number(entry.netProfit))}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'trend' && (
              <div className={cardClass}>
                <h3 className="font-bold text-text-primary">Evolução nos últimos 6 meses</h3>
                <p className="mb-3 mt-1 text-xs text-text-muted">
                  Se a linha do lucro sobe, o negócio está rendendo mais. Se desce, vale olhar os
                  custos.
                </p>
                {trend.length === 0 ? (
                  <EmptyProfitState>Ainda não há dados dos últimos meses.</EmptyProfitState>
                ) : (
                  <>
                    <div className="mb-2 flex flex-wrap gap-4 text-xs text-text-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden
                          className="h-2 w-4 rounded-full"
                          style={{ background: 'var(--chart-1)' }}
                        />
                        Vendas (receita)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden
                          className="h-2 w-4 rounded-full"
                          style={{ background: 'var(--chart-2)' }}
                        />
                        Lucro
                      </span>
                    </div>
                    <ChartContainer config={chartConfig} className="h-[300px]">
                      <LineChart data={trend}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="period" />
                        <YAxis width={72} tickFormatter={(value: number) => brl(value)} />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Line
                          type="monotone"
                          dataKey="revenue"
                          stroke="var(--chart-1)"
                          name="Receita"
                        />
                        <Line
                          type="monotone"
                          dataKey="netProfit"
                          stroke="var(--chart-2)"
                          name="Lucro Líquido"
                        />
                      </LineChart>
                    </ChartContainer>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};