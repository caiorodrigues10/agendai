import { useCategories } from './useCategories';
import { ActivateCategory, campaignState, when } from './CampaignState';
import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type OutreachCampaign, type OutreachOverview, type OutreachQueue, type OutreachRecipient, type Paged } from '../../../infra/adminOutreachApi';
import { Badge, input, Pager, primary, secondary, type TabProps } from './shared';

type Props = TabProps & { overview?: OutreachOverview; queue?: OutreachQueue | null; campaigns: Paged<OutreachCampaign>; connected: boolean; onPage: (page: number) => void };

function CanceledCampaignAction({ campaign, busy, ask }: { campaign: OutreachCampaign; busy: boolean; ask: TabProps['ask'] }) {
  if (campaign.status !== 'CANCELED') return null;
  const started = Boolean(campaign.startedAt);
  const label = started ? 'Continuar campanha' : 'Reabrir rascunho';
  const message = started
    ? `Os destinatários ainda não atendidos de "${campaign.name}" voltarão à fila. Os envios já realizados não serão repetidos.`
    : `"${campaign.name}" voltará a ser um rascunho para você iniciar quando quiser.`;
  return <button type="button" className={primary} disabled={busy} onClick={() => ask({ title: label, message, run: () => api.action(campaign.id, 'resume') })}>{label}</button>;
}

function CampaignCard({ c, overview, queue, connected, canManage, busy, run, ask }: Omit<Props, 'campaigns' | 'onPage'> & { c: OutreachCampaign }) {
  const { list, active } = useCategories();
  const category = c.category ?? 'global';
  const name = list.find((item) => item.id === category)?.name ?? category;
  const mismatch = category !== active.id;
  const state = campaignState(c, active.id, overview, queue);
  const draft = c.status === 'DRAFT' || (c.status === 'CANCELED' && !c.startedAt);
  const needsActivation = mismatch && c.status !== 'COMPLETED' && !(c.status === 'CANCELED' && draft);
  return (
    <li className="space-y-3 rounded-2xl border border-border bg-surface p-4 text-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 break-words">
          <strong className="block text-base">{c.name.startsWith('Envio automático:') ? `Envio automático: ${name}` : c.name}</strong>
          <span className="text-xs text-text-muted">{name}</span>
        </div>
        {state ? <span className={`rounded-full px-3 py-1 text-xs font-bold ${state === 'Na fila' || state === 'Em processamento' ? 'bg-surface-2' : 'bg-warning/10 text-warning'}`}>{state}</span> : <Badge status={c.status} />}
      </div>
      {needsActivation && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/5 p-3">
        <p className="min-w-40 flex-1 text-sm">{active.id ? <>A categoria ativa é <strong>{active.name}</strong>. Para enviar nesta campanha, ative {name}.</> : 'Atualize o painel para confirmar a categoria ativa.'}</p>
        <ActivateCategory id={category} ask={ask} busy={busy} canManage={canManage} />
      </div>}
      <Metrics c={c} />
      {overview?.nextWindowAt && c.status === 'RUNNING' && !mismatch && <p>Próxima janela em {when(overview.nextWindowAt)}.</p>}
      {c.status === 'PAUSED' && c.pauseReason && <p className="text-danger">{c.pauseReason}</p>}
      <Actions {...{c, mismatch, needsActivation, connected, canManage, busy, run, ask}} />
    </li>
  );
}

function Metrics({ c }: { c: OutreachCampaign }) {
  const percent = c.recipientCount ? Math.round((c.sentCount / c.recipientCount) * 100) : 0;
  return <>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p><strong className="text-xl tabular-nums">{c.sentToday ?? '—'}</strong> enviados hoje</p>
        <span className="text-text-muted">{c.sentCount} de {c.recipientCount} enviados no total</span>
      </div>
      <div role="progressbar" aria-label="Progresso" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-accent transition-all duration-700" style={{ width: `${percent}%` }} />
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
        <span>{c.pendingCount ?? '—'} pendentes</span><span className={c.failedCount ? 'text-danger' : ''}>{c.failedCount} falhas</span><span>{c.skippedCount} pulados</span>
        {c.lastSentAt && <span>Último envio em {when(c.lastSentAt)}</span>}
      </p>
  </>;
}

type ActionsProps = TabProps & { c: OutreachCampaign; mismatch: boolean; needsActivation: boolean; connected: boolean };

function Management({ c, mismatch, needsActivation, connected, canManage, busy, run, ask }: ActionsProps) {
  const [limit, setLimit] = useState('');
  const start = () => ask({ title: 'Iniciar campanha', message: `Os envios de "${c.name}" começam dentro do horário e da cota diária.`, run: () => api.action(c.id, 'start', limit ? { limit: Number(limit) } : {}) });
  const open = ['DRAFT', 'RUNNING', 'PAUSED'].includes(c.status);

  return <>
        {canManage && c.status === 'DRAFT' && (
          <>
            <input className={`${input} sm:max-w-44`} type="number" min={1} max={5000} aria-label="Máximo de contatos" placeholder="Máximo (todos)" value={limit} onChange={(e) => setLimit(e.target.value)} />
            <button type="button" className={primary} disabled={busy || mismatch || !connected} onClick={start}>Iniciar envio</button>
          </>
        )}
        {canManage && c.status === 'RUNNING' && <button type="button" className={secondary} disabled={busy} onClick={() => run(() => api.action(c.id, 'pause'))}>Pausar</button>}
        {canManage && !mismatch && c.status === 'PAUSED' && <button type="button" className={primary} disabled={busy} onClick={() => run(() => api.action(c.id, 'resume'))}>Retomar</button>}
        {canManage && !needsActivation && <CanceledCampaignAction campaign={c} busy={busy} ask={ask} />}
        {canManage && c.status === 'CANCELED' && <button type="button" className={secondary} disabled={busy} onClick={() => ask({ title: 'Excluir campanha', message: `"${c.name}" e a lista de destinatários dela serão apagadas. Não dá para desfazer.`, run: () => api.remove(c.id) })}>Excluir</button>}
        {canManage && open && <button type="button" className={secondary} disabled={busy} onClick={() => ask({ title: 'Cancelar campanha', message: `Os envios pendentes de "${c.name}" serão interrompidos. Você poderá continuar depois.`, run: () => api.action(c.id, 'cancel') })}>Cancelar</button>}
  </>;
}

function Actions(props: ActionsProps) {
  const { c, canManage, connected } = props;
  const [recipients, setRecipients] = useState<Paged<OutreachRecipient> | null>(null);
  const [page, setPage] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (page === null) return;
    let current = true;
    api.recipients(c.id, page).then((result) => {
      if (current) { setRecipients(result); setFailed(false); }
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [c, page]);
  return <>
      <div className="grid gap-2 sm:flex sm:flex-wrap">
        <Management {...props} />
        <button type="button" className={secondary} onClick={() => { setPage(page ? null : 1); setRecipients(null); setFailed(false); }}>{page ? 'Ocultar destinatários' : 'Ver destinatários'}</button>
      </div>
      {canManage && c.status === 'DRAFT' && !connected && <p className="text-text-muted">Conecte o número para poder iniciar.</p>}
      {page && failed && <p role="alert">Não foi possível atualizar os destinatários.</p>}
      {page && !failed && !recipients && <p role="status">Buscando destinatários…</p>}
      {recipients && (
        <>
          {recipients.data.length === 0 && <p className="text-text-muted">Sem destinatários ainda.</p>}
          <ul className="divide-y divide-border">
            {recipients.data.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                <span>{r.lead.name || r.lead.phone}{r.error ? ` (${r.error})` : ''}</span><Badge status={r.status === 'SENT' ? (r.deliveredAt ? 'DELIVERED' : 'ACCEPTED') : r.status} />
              </li>
            ))}
          </ul>
          <Pager meta={recipients.meta} onPage={(next) => { setPage(next); setRecipients(null); }} />
        </>
      )}
  </>;
}

export function CampaignList({ campaigns, onPage, ...props }: Props) {
  return (
    <div className="min-w-0 space-y-3">
      <h2 className="text-lg font-bold">Campanhas</h2>
      {!props.canManage && (
        <p role="status" className="mt-2 rounded-xl border border-border bg-surface-2 p-3 text-sm text-text-muted">
          Sua conta pode consultar campanhas, mas não pode iniciar, cancelar ou continuar envios. Solicite acesso de gestão da divulgação a um administrador.
        </p>
      )}
      {campaigns.data.length === 0 && <p className="py-6 text-center text-sm text-text-muted">Nenhuma campanha ainda.</p>}
      <ul className="space-y-3">{campaigns.data.map((c) => <CampaignCard key={c.id} c={c} {...props} />)}</ul>
      <Pager meta={campaigns.meta} onPage={onPage} />
    </div>
  );
}
