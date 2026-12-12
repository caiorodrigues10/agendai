import type React from 'react';
import { LuRefreshCw as RefreshCw } from 'react-icons/lu';

export const StaleBanner: React.FC<{ onRefresh: () => void }> = ({ onRefresh }) => (
  <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-text-primary">
    <span>Dados podem estar desatualizados.</span>
    <button
      type="button"
      onClick={onRefresh}
      className="inline-flex items-center gap-1 text-sm font-medium text-text-primary underline-offset-4 hover:underline"
    >
      <RefreshCw size={14} aria-hidden="true" /> Atualizar
    </button>
  </div>
);
