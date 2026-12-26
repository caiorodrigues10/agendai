import React, { useCallback, useEffect, useState } from 'react';
import { adminOutreachApi as api, type OutreachCampaign, type OutreachLead, type OutreachOverview, type Paged } from '../../infra/adminOutreachApi';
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
import { LeadList, type LeadFilter } from './outreach/LeadList';
import { NewCampaign } from './outreach/NewCampaign';
import { Guide, type Step } from './outreach/Guide';
import { ReadyKit } from './outreach/ReadyKit';
import type { Confirm, TabProps } from './outreach/shared';

interface Data { overview: OutreachOverview; leads: Paged<OutreachLead>; campaigns: Paged<OutreachCampaign> }

const message = (e: unknown) => (e instanceof Error ? e.message : 'Não foi possível concluir.');

function useOutreach() {
  const [filter, setFilter] = useState<LeadFilter>({ page: 1, status: '', search: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Data | null>(null);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    try {
      const [overview, leads, campaigns] = await Promise.all([api.overview(), api.leads(filter.page, filter.status, filter.search), api.campaigns(page)]);
      setData({ overview, leads, campaigns });
      setLoadError('');
    } catch (e) {
      setLoadError(message(e));
    }
  }, [filter, page]);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), 15_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  return { data, loadError, load, filter, setFilter, setPage };
}

function Steps({ step, onStep, overview }: { step: Step; onStep: (step: Step) => void; overview: OutreachOverview }) {
  const steps: [Step, string, string][] = [
    ['connect', '1. Conectar', overview.instance.state === 'open' ? 'Conectado' : 'Desconectado'],
    ['contacts', '2. Contatos', `${overview.leads.NEW ?? 0} novos`],
    ['campaigns', '3. Enviar', `${overview.sentToday} de ${overview.limits.dailyLimit} hoje`],
  ];
  return (
    <nav aria-label="Etapas da divulgação" className="grid grid-cols-3 gap-2">
      {steps.map(([id, title, detail]) => (
        <button key={id} type="button" aria-current={step === id ? 'step' : undefined} onClick={() => onStep(id)} className={`rounded-2xl border p-3 text-left transition-colors ${step === id ? 'border-accent bg-surface-2' : 'border-border'}`}>
          <strong className="block text-sm sm:text-base">{title}</strong>
          <span className="text-xs text-text-muted">{detail}</span>
        </button>
      ))}
    </nav>
  );
}

export const WhatsAppOutreachPage: React.FC = () => {
  const { user } = useAuth();
  const canManage = hasInternalPermission(user?.internalPermissions, INTERNAL_PERMISSIONS.WHATSAPP_MANAGE);
  const { data, loadError, load, filter, setFilter, setPage } = useOutreach();
  const [step, setStep] = useState<Step>('contacts');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<Confirm | null>(null);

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
    return loadError ? <SectionError message={loadError} onRetry={load} /> : <div className="p-6 text-text-muted">Carregando…</div>;
  }

  const { overview, leads, campaigns } = data;
  const tab: TabProps = { canManage, busy, run, ask: setConfirm };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <WhatsAppTabs />
      <header>
        <h1 className="text-2xl font-bold">Divulgação</h1>
        <p className="text-sm text-text-muted">Envios das {overview.limits.windowStartHour}h às {overview.limits.windowEndHour}h, um de cada vez.</p>
      </header>
      <BotStatus overview={overview} />
      <QueuePanel {...tab} />
      <Guide overview={overview} onGo={setStep} />
      <Steps step={step} onStep={setStep} overview={overview} />
      {(error || loadError) && <p role="alert" className="rounded-xl border border-danger p-3 text-sm text-danger">{error || loadError}</p>}
      {notice && <p role="status" className="rounded-xl bg-surface-2 p-3 text-sm">{notice}</p>}

      <details open>
        <summary className="cursor-pointer font-bold">Mensagens e fotos do bot</summary>
        <div className="mt-3"><BotContent {...tab} /></div>
      </details>

      <div hidden={step !== 'connect'}><ConnectTab overview={overview} {...tab} /></div>
      <div hidden={step !== 'contacts'} className="space-y-4">
        {canManage && <AddContacts busy={busy} run={run} />}
        <LeadList leads={leads} counts={overview.leads} filter={filter} onFilter={setFilter} canManage={canManage} ask={setConfirm} />
      </div>
      <div hidden={step !== 'campaigns'} className="space-y-4">
        {overview.overrideMessage && (
          <p role="alert" className="rounded-xl border border-accent p-3 text-sm">O texto digitado na campanha não será enviado: está marcado "Usar este texto em todas as campanhas" em Mensagens e fotos do bot.</p>
        )}
        {canManage && <NewCampaign busy={busy} run={run} />}
        <ReadyKit />
        <CampaignList campaigns={campaigns} connected={overview.instance.state === 'open'} onPage={setPage} {...tab} />
      </div>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        loading={busy}
        onConfirm={() => { if (confirm) void run(confirm.run); }}
        onCancel={() => { if (!busy) setConfirm(null); }}
      />
    </div>
  );
};
export default WhatsAppOutreachPage;
