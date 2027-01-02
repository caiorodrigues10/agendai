import React from 'react';
import { AREA_LABELS } from '../../infra/serviceAreasApi';
import type { AreaTab } from './queueAreas';

export const QueueTabs: React.FC<{
  tabs: AreaTab[];
  value: AreaTab;
  onChange: (tab: AreaTab) => void;
  /** Quantos esperam em cada aba; sem isso a aba não mostra número. */
  count?: (tab: AreaTab) => number;
  className?: string;
}> = ({ tabs, value, onChange, count, className = '' }) => {
  if (!tabs.length) return null;
  return (
    <div role="group" aria-label="Filas por categoria" className={`flex flex-wrap gap-2 ${className}`}>
      {tabs.map(tab => (
        <button
          key={tab || 'all'}
          type="button"
          aria-pressed={value === tab}
          onClick={() => onChange(tab)}
          className={`flex min-h-12 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${value === tab
            ? 'border-accent bg-accent text-accent-fg'
            : 'border-border bg-surface text-text-secondary hover:border-border-strong'
          }`}
        >
          {tab === '' ? 'Todos' : tab === 'OTHER' ? 'Outros' : AREA_LABELS[tab]}
          {count && (
            <span
              aria-label={`${count(tab)} esperando`}
              className="min-w-6 rounded-full bg-bg px-1.5 py-0.5 text-xs tabular-nums text-text-primary"
            >
              {count(tab)}
            </span>
          )}
        </button>
      ))}
    </div>
  );
};
