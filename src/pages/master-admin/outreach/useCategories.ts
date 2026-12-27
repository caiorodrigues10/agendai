import { createContext, useContext } from 'react';
import { ALL_SEGMENTS, getSegmentConfig } from '../../../shared/segments';
import type { OutreachCategory } from '../../../infra/adminOutreachApi';

/** Uma categoria por ramo da aplicação. Barbearia mantém o id 'global', que já tem os contatos antigos. */
const segmentId = (s: string) => (s === 'BARBERSHOP' ? 'global' : `cat-${s.toLowerCase().replace(/_/g, '').slice(0, 20)}`);

export function withSegments(saved: OutreachCategory[]): OutreachCategory[] {
  const preset = ALL_SEGMENTS.map((s) => ({ id: segmentId(s), active: false, ...saved.find((c) => c.id === segmentId(s)), name: getSegmentConfig(s).labels.segmentLabel }));
  // Categorias criadas à mão antes continuam na lista.
  return [...preset, ...saved.filter((c) => !preset.some((p) => p.id === c.id))];
}

/** Na aba de um número próprio, a categoria dela é sempre a "ativa". */
export function categoryState(saved: OutreachCategory[], channel = '') {
  const all = withSegments(saved);
  const list = channel ? all.map((c) => ({ ...c, active: c.id === channel })) : all;
  const active = list.find((c) => c.active);
  return { list, channel, active: active ?? { id: '', name: 'Não confirmada', active: false } as OutreachCategory };
}

export const Categories = createContext(categoryState([]));
export const useCategories = () => useContext(Categories);
