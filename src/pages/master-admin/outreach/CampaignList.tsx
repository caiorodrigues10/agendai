import { useCategories } from './useCategories';
import React, { useState } from 'react';
import { adminOutreachApi as api, type OutreachCampaign, type OutreachRecipient, type Paged } from '../../../infra/adminOutreachApi';
import { Badge, card, input, Pager, primary, secondary, type TabProps } from './shared';

type Props = TabProps & { campaigns: Paged<OutreachCampaign>; connected: boolean; onPage: (page: number) => void };

function CanceledCampaignAction({ campaign, busy, ask }: { campaign: OutreachCampaign; busy: boolean; ask: TabProps['ask'] }) {
  if (campaign.status !== 'CANCELED') return null;
  const started = Boolean(campaign.startedAt);
  const label = started ? 'Continuar campanha' : 'Reabrir rascunho';
  const message = started
    ? `Os destinatários ainda não atendidos de "${campaign.name}" voltarão à fila. Os envios já realizados não serão repetidos.`
    : `"${campaign.name}" voltará a ser um rascunho para você iniciar quando quiser.`;
  return <button type="button" className={primary} disabled={busy} onClick={() => ask({ title: label, message, run: () => api.action(campaign.id, 'resume') })}>{label}</button>;
}

function CampaignCard({ c, connected, canManage, busy, run, ask }: Omit<Props, 'campaigns' | 'onPage'> & { c: OutreachCampaign }) {
  const [limit, setLimit] = useState('');
  const [recipients, setRecipients] = useState<Paged<OutreachRecipient> | null>(null);
  const percent = c.recipientCount ? Math.round((c.sentCount / c.recipientCount) * 100) : 0;
  const show = (page = 1) => run(async () => setRecipients(await api.recipients(c.id, page)));
  const start = () => ask({ title: 'Iniciar campanha', message: `Os envios de "${c.name}" começam dentro do horário e da cota diária.`, run: () => api.action(c.id, 'start', limit ? { limit: Number(limit) } : {}) });
  const open = ['DRAFT', 'RUNNING', 'PAUSED'].includes(c.status);

  return (
    <li className="space-y-3 rounded-xl border border-border p-4 text-sm">
      <div className="flex items-center justify-between gap-2"><strong className="text-base">{c.name}</strong><CategoryTag id={c.category ?? 'global'} canManage={canManage} busy={busy} run={run} /><Badge status={c.status} /></div>
      <div role="progressbar" aria-label="Progresso" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-accent transition-all duration-700" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-text-muted">{c.sentCount} de {c.recipientCount} enviados, {c.failedCount} falhas, {c.skippedCount} pulados</p>
      {c.pauseReason && <p className="text-danger">{c.pauseReason}</p>}
      <div className="flex flex-wrap gap-2">
        {canManage && c.status === 'DRAFT' && (
          <>
            <input className={`${input} max-w-44`} type="number" min={1} max={5000} aria-label="Máximo de contatos" placeholder="Máximo (todos)" value={limit} onChange={(e) => setLimit(e.target.value)} />
            <button type="button" className={primary} disabled={!connected} onClick={start}>Iniciar envio</button>
          </>
        )}
        {canManage && c.status === 'RUNNING' && <button type="button" className={secondary} disabled={busy} onClick={() => run(() => api.action(c.id, 'pause'))}>Pausar</button>}
        {canManage && c.status === 'PAUSED' && <button type="button" className={primary} disabled={busy} onClick={() => run(() => api.action(c.id, 'resume'))}>Retomar</button>}
        {canManage && <CanceledCampaignAction campaign={c} busy={busy} ask={ask} />}
        {canManage && open && <button type="button" className={secondary} disabled={busy} onClick={() => ask({ title: 'Cancelar campanha', message: `Os envios pendentes de "${c.name}" serão interrompidos. Você poderá continuar depois.`, run: () => api.action(c.id, 'cancel') })}>Cancelar</button>}
        <button type="button" className={secondary} onClick={() => (recipients ? setRecipients(null) : void show())}>{recipients ? 'Ocultar destinatários' : 'Ver destinatários'}</button>
      </div>
      {canManage && c.status === 'DRAFT' && !connected && <p className="text-text-muted">Conecte o número para poder iniciar.</p>}
      {recipients && (
        <>
          {recipients.data.length === 0 && <p className="text-text-muted">Sem destinatários ainda.</p>}
          <ul className="divide-y divide-border">
            {recipients.data.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                <span>{r.lead.name || r.lead.phone}{r.error ? ` (${r.error})` : ''}</span><Badge status={r.status} />
              </li>
            ))}
          </ul>
          <Pager meta={recipients.meta} onPage={(page) => void show(page)} />
        </>
      )}
    </li>
  );
}

function CategoryTag({ id, canManage, busy, run }: { id: string; canManage: boolean; busy: boolean; run: TabProps['run'] }) {
  const { list, active } = useCategories();
  const category = list.find((c) => c.id === id);
  const stopped = id !== active.id;
  if (!stopped) return <span className="text-xs text-text-muted">{category?.name ?? id} · ativa</span>;
  return (
    <span className="flex items-center gap-2 text-xs text-danger">
      {category?.name ?? id} · parada
      {canManage && <button type="button" className={`${secondary} min-h-8 px-2 text-xs`} disabled={busy} onClick={() => void run(async () => {
        await api.activate(id);
        window.dispatchEvent(new Event('outreach-settings-saved'));
      }, 'Categoria reativada. A fila será reavaliada agora.')}>Ativar categoria</button>}
    </span>
  );
}

export function CampaignList({ campaigns, onPage, ...props }: Props) {
  return (
    <div className={card}>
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
