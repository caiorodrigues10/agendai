import React, { useState } from 'react';
import { adminOutreachApi as api, type OutreachLead, type OutreachOverview, type Paged } from '../../../infra/adminOutreachApi';
import { Funnel, LEVEL_LABEL } from './Funnel';
import { useCategories } from './useCategories';
import { Badge, card, input, LABEL, Pager, secondary, type TabProps } from './shared';

export interface LeadFilter { page: number; status: string; search: string; level?: number }

interface Props extends Pick<TabProps, 'canManage' | 'ask'> {
  leads: Paged<OutreachLead>;
  counts: OutreachOverview['leads'];
  filter: LeadFilter;
  onFilter: (filter: LeadFilter) => void;
  channel?: string;
}

export function LeadList({ leads, counts, filter, onFilter, channel, canManage, ask }: Props) {
  const { list } = useCategories();
  const [typed, setTyped] = useState(filter.search);
  return (
    <div className={card}>
      <Funnel channel={channel} canManage={canManage} level={filter.level} onLevel={(level) => onFilter({ ...filter, page: 1, level })} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {(['NEW', 'SENT', 'REPLIED', 'OPTED_OUT', 'INVALID'] as const).map((s) => (
          <button key={s} type="button" aria-pressed={filter.status === s} className={`rounded-xl border p-3 text-left ${filter.status === s ? 'border-accent bg-surface-2' : 'border-border'}`} onClick={() => onFilter({ ...filter, page: 1, status: filter.status === s ? '' : s })}>
            <strong className="block text-2xl">{counts[s] ?? 0}</strong>
            <span className="text-xs text-text-muted">{LABEL[s]}</span>
          </button>
        ))}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); onFilter({ ...filter, page: 1, search: typed.trim() }); }}>
        <input className={input} maxLength={80} aria-label="Buscar contato" placeholder="Buscar por nome ou telefone" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button type="submit" className={secondary}>Buscar</button>
      </form>
      {leads.data.length === 0 && <p className="py-6 text-center text-sm text-text-muted">Nenhum contato aqui ainda.</p>}
      <ul className="divide-y divide-border">
        {leads.data.map((lead) => (
          <li key={lead.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 font-bold">{(lead.name || '?').charAt(0).toUpperCase()}</span>
            <span className="min-w-0 flex-1">
              <strong className="block">{lead.name || 'Sem nome'}</strong>
              <span className="text-text-muted">{lead.phone} · {list.find((c) => c.id === (lead.category ?? 'global'))?.name ?? lead.category}{lead.source ? `, ${lead.source}` : ''}{lead.score !== undefined ? `, ${LEVEL_LABEL[lead.score]}` : ''}</span>
            </span>
            <span className="flex w-full items-center justify-between gap-3 pl-13 sm:w-auto sm:pl-0">
              <Badge status={lead.status} />
            {canManage && lead.status !== 'OPTED_OUT' && (
              <button type="button" className={secondary} onClick={() => ask({ title: 'Bloquear contato', message: `${lead.name || lead.phone} não receberá mais mensagens.`, run: () => api.optOut(lead.id) })}>Bloquear</button>
            )}
            </span>
          </li>
        ))}
      </ul>
      <Pager meta={leads.meta} onPage={(page) => onFilter({ ...filter, page })} />
    </div>
  );
}
