import React from 'react';
import { LuPlus as Plus } from 'react-icons/lu';

/**
 * Cabeçalho do painel de promoções: título e ação de criação.
 *
 * Separado do `OffersManager` para manter cada função dentro do limite de
 * linhas do lint do painel.
 */

export interface OffersToolbarProps {
  onCreate: () => void;
}

/** Título + botão de criação. */
export const OffersToolbar: React.FC<OffersToolbarProps> = ({ onCreate }) => (
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h3 className="text-lg font-bold text-text-primary">Promoções</h3>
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
      Nova promoção
    </button>
  </div>
);