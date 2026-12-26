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
import { useCategories } from './outreach/useCategories';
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

function Tabs({ step, onStep, overview }: { step: Step; onStep: (step: Step) => void; overview: OutreachOverview }) {
  const tabs: [Step, string, string][] = [
    ['connect', '1. Conexão', overview.instance.state === 'open' ? 'Conectado' : 'Desconectado'],
    ['messages', '2. Mensagens', 'Textos e fotos'],
    ['contacts', '3. Contatos', `${overview.leads.NEW ?? 0} novos`],
    ['campaigns', '4. Enviar', `${overview.sentToday} de ${overview.limits.dailyLimit} hoje`],
  ];
  return (
    <nav aria-label="Seções da divulgação" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {tabs.map(([id, title, detail]) => (
        <button key={id} type="button" aria-current={step === id ? 'page' : undefined} onClick={() => onStep(id)} className={`rounded-2xl border p-3 text-left transition-colors ${step === id ? 'border-accent bg-surface-2' : 'border-border'}`}>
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
  const [chosen, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const { active } = useCategories();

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
  // Abre no primeiro passo que ainda falta.
  const hasContacts = Object.values(overview.leads).some((n) => (n ?? 0) > 0);
  const step: Step = chosen ?? (overview.instance.state !== 'open' ? 'connect' : hasContacts ? 'campaigns' : 'contacts');
  const tab: TabProps = { canManage, busy, run, ask: setConfirm };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <WhatsAppTabs />
      <header>
        <h1 className="text-2xl font-bold">Divulgação</h1>
        <p className="text-sm text-text-muted">Envios das {overview.limits.windowStartHour}h às {overview.limits.windowEndHour}h, um de cada vez.</p>
      </header>
      <BotStatus overview={overview} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border p-3">
        <p className="text-sm">Categoria rodando: <strong className="text-base">{active.name}</strong></p>
        <button type="button" className="min-h-11 text-sm font-bold underline" onClick={() => setStep('messages')}>Trocar</button>
      </div>
      <dl className="grid gap-2 rounded-2xl bg-surface-2 p-3 text-sm sm:grid-cols-3">
        <div><dt className="font-bold">Contato</dt><dd>A pessoa que recebe a mensagem.</dd></div>
        <div><dt className="font-bold">Categoria</dt><dd>O ramo dela, como Barbearia. Define textos e fotos.</dd></div>
        <div><dt className="font-bold">Campanha</dt><dd>O envio para os contatos de uma categoria.</dd></div>
      </dl>
      <Guide overview={overview} onGo={setStep} />
      <Tabs step={step} onStep={setStep} overview={overview} />
      {(error || loadError) && <p role="alert" className="rounded-xl border border-danger p-3 text-sm text-danger">{error || loadError}</p>}
      {notice && <p role="status" className="rounded-xl bg-surface-2 p-3 text-sm">{notice}</p>}

      <div hidden={step !== 'campaigns'} className="space-y-4">
        <QueuePanel {...tab} />
        {overview.overrideMessage && (
          <p role="alert" className="rounded-xl border border-accent p-3 text-sm">O texto digitado na campanha não será enviado: na aba Mensagens está marcado que todos recebem a mensagem da categoria.</p>
        )}
        {canManage && <NewCampaign busy={busy} run={run} />}
        <CampaignList campaigns={campaigns} connected={overview.instance.state === 'open'} onPage={setPage} {...tab} />
      </div>
      <div hidden={step !== 'contacts'} className="space-y-4">
        {canManage && <AddContacts busy={busy} run={run} />}
        <LeadList leads={leads} counts={overview.leads} filter={filter} onFilter={setFilter} canManage={canManage} ask={setConfirm} />
      </div>
      <div hidden={step !== 'messages'}><BotContent {...tab} /></div>
      <div hidden={step !== 'connect'} className="space-y-4">
        <ConnectTab overview={overview} {...tab} />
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
