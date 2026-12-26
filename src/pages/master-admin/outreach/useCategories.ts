import { useEffect, useState } from 'react';
import { adminOutreachApi as api, type OutreachCategory } from '../../../infra/adminOutreachApi';

const DEFAULT: OutreachCategory[] = [{ id: 'global', name: 'Barbearia', active: true }];

export function useCategories() {
  const [list, setList] = useState(DEFAULT);
  useEffect(() => {
    const load = () => { api.categories().then(setList).catch(() => undefined); };
    load();
    window.addEventListener('outreach-settings-saved', load);
    return () => window.removeEventListener('outreach-settings-saved', load);
  }, []);
  return { list, active: list.find((c) => c.active) ?? list[0]! };
}
