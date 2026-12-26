import { useEffect, useState } from 'react';
import { ALL_SEGMENTS, getSegmentConfig } from '../../../shared/segments';
import { adminOutreachApi as api, type OutreachCategory } from '../../../infra/adminOutreachApi';

/** Uma categoria por ramo da aplicação. Barbearia mantém o id 'global', que já tem os contatos antigos. */
const segmentId = (s: string) => (s === 'BARBERSHOP' ? 'global' : `cat-${s.toLowerCase().replace(/_/g, '').slice(0, 20)}`);

function withSegments(saved: OutreachCategory[]): OutreachCategory[] {
  const preset = ALL_SEGMENTS.map((s) => ({ id: segmentId(s), name: getSegmentConfig(s).labels.segmentLabel, active: saved.some((c) => c.id === segmentId(s) && c.active) }));
  // Categorias criadas à mão antes continuam na lista.
  return [...preset, ...saved.filter((c) => !preset.some((p) => p.id === c.id))];
}

const DEFAULT = withSegments([{ id: 'global', name: 'Barbearia', active: true }]);

export function useCategories() {
  const [list, setList] = useState(DEFAULT);
  useEffect(() => {
    const load = () => { api.categories().then((saved) => setList(withSegments(saved))).catch(() => undefined); };
    load();
    window.addEventListener('outreach-settings-saved', load);
    return () => window.removeEventListener('outreach-settings-saved', load);
  }, []);
  return { list, active: list.find((c) => c.active) ?? list[0]! };
}
