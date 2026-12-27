import React, { useCallback, useEffect, useRef, useState } from 'react';
import { adminOutreachApi as api, type OutreachCampaign, type OutreachCategory, type OutreachQueue, type OutreachLead, type OutreachOverview, type Paged } from '../../infra/adminOutreachApi';
import { SectionError } from '../../components/patterns';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { INTERNAL_PERMISSIONS, hasInternalPermission } from '../../utils/internalPermissions';
import { WhatsAppTabs } from './WhatsAppTabs';
import { BotContent } from './outreach/BotContent';
import { BotStatus } from './outreach/BotStatus';
import { QueuePanel } from './outreach/QueuePanel';
import { AddContacts } from './outreach/AddContacts';
import { CampaignList } from './outreach/CampaignList';
import { ConnectTab } from './outreach/ConnectTab';
import { ConnectionLog } from './outreach/ConnectionLog';
import { ErrorLog } from './outreach/ErrorLog';
import { HealthAlerts } from './outreach/HealthAlerts';
import { LeadList, type LeadFilter } from './outreach/LeadList';
import { SendMessage } from './outreach/SendMessage';
import { StartSending } from './outreach/StartSending';
import { Guide, type Step } from './outreach/Guide';
import { Categories, categoryState } from './outreach/useCategories';
import { NumberTabs } from './outreach/NumberTabs';
import { NumbersSummary } from './outreach/NumbersSummary';
import { channelArg } from './outreach/channelArg';
import type { Confirm, TabProps } from './outreach/shared';

interface Data { categories: OutreachCategory[]; queue: OutreachQueue | null; updatedAt: Date | null; overview: OutreachOverview; leads: Paged<OutreachLead>; campaigns: Paged<OutreachCampaign> }

const message = (e: unknown) => (e instanceof Error ? e.message : 'Não foi possível concluir.');

function useOutreach(channel: string) {
  const [filter, setFilter] = useState<LeadFilter>({ page: 1, status: '', search: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Data | null>(null);
  const [loadError, setLoadError] = useState('');
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current;
    const [overview, leads, campaigns, categories, queue] = await Promise.allSettled([
      api.overview(...channelArg(channel)), api.leads(filter.page, filter.status, filter.search, ...channelArg(channel)),
      api.campaigns(page, ...channelArg(channel)), api.categories(), api.queue(...channelArg(channel)),
    ]);
    if (currentRequest !== requestId.current) return;
    const failed = [overview, leads, campaigns, categories, queue].find((result) => result.status === 'rejected');
    setLoadError(failed?.status === 'rejected' ? 'Alguns dados podem estar desatualizados. ' + message(failed.reason) : '');
    setData((previous) => {
      if (!previous && (overview.status !== 'fulfilled' || leads.status !== 'fulfilled' || campaigns.status !== 'fulfilled')) return null;
      return {
        categories: categories.status === 'fulfilled' ? categories.value : [],
        queue: queue.status === 'fulfilled' ? queue.value : null,
        updatedAt: failed ? previous?.updatedAt ?? null : new Date(),
        overview: overview.status === 'fulfilled' ? overview.value : previous!.overview,
        leads: leads.status === 'fulfilled' ? leads.value : previous!.leads,
        campaigns: campaigns.status === 'fulfilled' ? campaigns.value : previous!.campaigns,
      };
    });
  }, [channel, filter, page]);

  useEffect(() => {
    const invalidate = () => { requestId.current += 1; };
    let timer: number;
    let stopped = false;
    const refresh = async () => {
      if (!document.hidden) await load();
      if (!stopped) timer = window.setTimeout(refresh, 15_000);
    };
    const onVisible = () => {
      if (!document.hidden) void load();
    };
    timer = window.setTimeout(refresh, 0);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      invalidate();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  return { data, loadError, load, filter, setFilter, setPage };
}

function Tabs({ step, onStep, overview }: { step: Step; onStep: (step: Step) => void; overview: OutreachOverview }) {
  const tabs: [Step, string, string][] = [
    ['campaigns', 'Campanhas', 'Envios e fila'],
    ['messages', 'Mensagens', 'Textos e fotos'],
    ['contacts', 'Contatos', `${overview.leads.NEW ?? 0} novos`],
    ['connect', 'Conexão', overview.instance.state === 'open' ? 'Conectado' : 'Verificar número'],
  ];
  return (
    <nav aria-label="Seções da divulgação" className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
      {tabs.map(([id, title, detail]) => (
        <button key={id} type="button" aria-current={step === id ? 'page' : undefined} onClick={() => onStep(id)} className={`min-h-11 rounded-xl border px-3 py-2 text-left transition-colors ${step === id ? 'border-accent bg-accent/10' : 'border-border'}`}>
          <strong className="block text-sm sm:text-base">{title}</strong>
          <span className="hidden text-xs text-text-muted sm:block">{detail}</span>
        </button>
      ))}
    </nav>
  );
}

function panelState(data: Data, chosen: Step | null, channel: string) {
  const { overview, campaigns } = data;
  const categories = categoryState(data.categories.filter((item) => channel || !item.active || !overview.activeCategory || item.id === overview.activeCategory), channel);
  const queue = data.queue?.campaign?.category && data.queue.campaign.category !== categories.active.id ? null : data.queue;
  const days = overview.limits.sendDays?.map((d) => ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d]).join(' · ');
  const hasContacts = Object.values(overview.leads).some((n) => (n ?? 0) > 0);
  const step: Step = chosen ?? (campaigns.meta.total ? 'campaigns' : overview.instance.state !== 'open' ? 'connect' : hasContacts ? 'campaigns' : 'contacts');
  return { categories, queue, days, step };
}

function NumberPanel({ channel, onChannel }: { channel: string; onChannel: (channel: string) => void }) {
  const { user } = useAuth();
  const canManage = hasInternalPermission(user?.internalPermissions, INTERNAL_PERMISSIONS.WHATSAPP_MANAGE);
  const { data, loadError, load, filter, setFilter, setPage } = useOutreach(channel);
  const [chosen, chooseStep] = useState<Step | null>(null);
  const [editorOpened, setEditorOpened] = useState(false);
  const setStep = (step: Step) => {
    if (step === 'messages') setEditorOpened(true);
    chooseStep(step);
  };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const run: TabProps['run'] = async (task, done) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
      setNotice(done ?? '');
      await load();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  if (!data) {
    return loadError ? <div className="space-y-4 p-3"><SectionError message={loadError} onRetry={load} /><ErrorLog /></div> : <div className="p-6 text-text-muted">Carregando…</div>;
  }

  const { overview, leads, campaigns, updatedAt } = data;
  const { categories, queue, days, step } = panelState(data, chosen, channel);
  const { active } = categories;
  const tab: TabProps = { canManage, busy, run, ask: setConfirm };

  return (
    <Categories.Provider value={categories}>
    <div className="mx-auto max-w-6xl space-y-4 p-3 sm:p-6">
      <div className="hidden lg:block"><WhatsAppTabs /></div>
      <details className="lg:hidden">
        <summary className="cursor-pointer py-2 text-sm font-semibold text-text-muted">WhatsApp · Outras seções</summary>
        <WhatsAppTabs />
      </details>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Divulgação</h1>
          <p className="mt-1 text-xs text-text-muted">{days} · {overview.limits.windowStartHour}h às {overview.limits.windowEndHour}h (UTC{overview.utcOffsetHours ?? -3})</p>
        </div>
        <div className="flex items-center gap-3">
          {updatedAt && <span className="text-xs text-text-muted">Atualizado às {updatedAt.toLocaleTimeString('pt-BR')}</span>}
          <button type="button" disabled={refreshing || busy} className="min-h-11 rounded-xl border border-border px-4 text-sm font-bold hover:bg-surface-2" onClick={() => {
            setRefreshing(true);
            void load().finally(() => setRefreshing(false));
          }}>{refreshing ? 'Atualizando…' : 'Atualizar'}</button>
        </div>
      </header>
      <NumberTabs {...tab} onChannel={onChannel} />
      <NumbersSummary onChannel={onChannel} />
      <HealthAlerts />
      <BotStatus overview={overview} onConnect={() => setStep('connect')} />
      <Tabs step={step} onStep={setStep} overview={overview} />
      {(error || loadError) && <p role="alert" className="rounded-xl border border-danger p-3 text-sm text-danger">{error || loadError}</p>}
      {notice && <p role="status" className="rounded-xl bg-surface-2 p-3 text-sm">{notice}</p>}

      <div hidden={step !== 'campaigns'} className="space-y-4">
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <CampaignList campaigns={campaigns} overview={overview} queue={queue} connected={overview.instance.state === 'open'} onPage={setPage} {...tab} />
          <div className="min-w-0 space-y-4">
            {canManage && <SendMessage {...tab} />}
            <QueuePanel {...tab} overview={overview} queue={queue} />
            {canManage && <StartSending {...tab} />}
          </div>
        </div>
      </div>
      <div hidden={step !== 'contacts'} className="space-y-4">
        {canManage && active.id && <AddContacts busy={busy} run={run} />}
        <LeadList leads={leads} counts={overview.leads} filter={filter} onFilter={setFilter} canManage={canManage} ask={setConfirm} />
      </div>
      <div hidden={step !== 'messages'}>{editorOpened && <BotContent {...tab} />}</div>
      <div hidden={step !== 'connect'} className="space-y-4">
        <ConnectTab overview={overview} {...tab} />
        <ConnectionLog channel={channel} state={overview.instance.state} />
      </div>

      <ErrorLog />
      <Guide overview={overview} onGo={setStep} />
      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        loading={busy}
        onConfirm={() => { if (confirm) void run(confirm.run); }}
        onCancel={() => { if (!busy) setConfirm(null); }}
      />
    </div>
    </Categories.Provider>
  );
}

/** Cada número tem sua própria tela; trocar de aba recomeça do zero, sem misturar dados. */
export const WhatsAppOutreachPage: React.FC = () => {
  const [channel, setChannel] = useState('');
  return <NumberPanel key={channel} channel={channel} onChannel={setChannel} />;
};
export default WhatsAppOutreachPage;
