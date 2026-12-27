import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type HealthAlert } from '../../../infra/adminOutreachApi';

/** Problemas que pedem ação, de todos os números. Atualiza a cada 60 s. */
export function HealthAlerts() {
  const [rows, setRows] = useState<HealthAlert[]>([]);

  useEffect(() => {
    let current = true;
    const load = () => {
      if (document.hidden) return;
      api.health().then((data) => { if (current) setRows(data); }).catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 60_000);
    return () => { current = false; window.clearInterval(timer); };
  }, []);

  if (!rows.length) return null;
  return (
    <ul role="alert" className="space-y-2">
      {rows.map((r) => (
        <li key={`${r.channel}-${r.kind}`} className="rounded-xl border border-danger p-3 text-sm text-danger">
          <strong className="block">{r.channel ? `Número ${r.channel.replace('cat-', '')}` : 'Número principal'}</strong>
          {r.message}
        </li>
      ))}
    </ul>
  );
}
