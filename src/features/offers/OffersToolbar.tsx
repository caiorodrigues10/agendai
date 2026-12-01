import React from 'react';
import {
  LuBadgePercent as BadgePercent,
  LuPackage as Package,
  LuPlus as Plus,
} from 'react-icons/lu';
import { Tabs } from '../../components/patterns/Tabs';
import { STATUS_LABELS } from './OfferLists';
import { PromotionStatus } from '../../infra/offersApi';

/**
 * Cabeçalho do painel de ofertas: título, ação de criação e filtros.
 *
 * Separado do `OffersManager` para manter cada função dentro do limite de
 * linhas do lint do painel.
 */

export type OffersTab = 'combos' | 'promocoes';

export interface OffersToolbarProps {
  tab: OffersTab;
  onTabChange: (tab: OffersTab) => void;
  statusFilter: PromotionStatus | '';
  onStatusFilterChange: (status: PromotionStatus | '') => void;
  onCreate: () => void;
}

/** Título + botão de criação da aba atual. */
const OffersHeader: React.FC<{ tab: OffersTab; onCreate: () => void }> = ({ tab, onCreate }) => (
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h3 className="text-lg font-bold text-text-primary">Combos e Promoções</h3>
      <p className="text-xs text-text-secondary">
        Monte ofertas do seu salão. O preço final é sempre calculado pelo servidor no
        agendamento.
      </p>
    </div>
    <button
      type="button"
      onClick={onCreate}
      className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-2 text-xs font-bold text-accent-fg"
    >
      <Plus size={14} />
      {tab === 'combos' ? 'Novo combo' : 'Nova promoção'}
    </button>
  </div>
);

/** Filtro por status das promoções (só aparece na aba de promoções). */
const StatusFilter: React.FC<{
  value: PromotionStatus | '';
  onChange: (status: PromotionStatus | '') => void;
}> = ({ value, onChange }) => (
  <div className="flex flex-wrap gap-1.5">
    <button
      type="button"
      onClick={() => onChange('')}
      aria-pressed={value === ''}
      className={`rounded-lg border px-2.5 py-1.5 text-2xs font-bold ${
        value === ''
          ? 'border-accent bg-accent/15 text-text-primary'
          : 'border-border text-text-secondary hover:bg-surface-2'
      }`}
    >
      Todas
    </button>
    {(Object.keys(STATUS_LABELS) as PromotionStatus[]).map(status => (
      <button
        key={status}
        type="button"
        onClick={() => onChange(status)}
        aria-pressed={value === status}
        className={`rounded-lg border px-2.5 py-1.5 text-2xs font-bold ${
          value === status
            ? 'border-accent bg-accent/15 text-text-primary'
            : 'border-border text-text-secondary hover:bg-surface-2'
        }`}
      >
        {STATUS_LABELS[status]}
      </button>
    ))}
  </div>
);

/** Cabeçalho + abas + filtro por status. */
export const OffersToolbar: React.FC<OffersToolbarProps> = ({
  tab,
  onTabChange,
  statusFilter,
  onStatusFilterChange,
  onCreate,
}) => (
  <>
    <OffersHeader tab={tab} onCreate={onCreate} />

    <Tabs
      ariaLabel="Combos e promoções"
      value={tab}
      onChange={id => onTabChange(id as OffersTab)}
      className="w-full"
      items={[
        { id: 'combos', label: 'Combos', icon: <Package size={14} /> },
        { id: 'promocoes', label: 'Promoções', icon: <BadgePercent size={14} /> },
      ]}
    />

    {tab === 'promocoes' && (
      <StatusFilter value={statusFilter} onChange={onStatusFilterChange} />
    )}
  </>
);
