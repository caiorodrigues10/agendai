import React, { useEffect, useState } from 'react';
import { apiClient } from '../../../infra/apiClient';
import { authStorage } from '../../../infra/authStorage';

type Row = { label: string; revenue: number; count: number };
const brl = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Serviços concluídos no mês, separados por modalidade. Some com uma só. */
export const AreaRevenueCard: React.FC<{ barbershopId: string; period: string }> = ({ barbershopId, period }) => {
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    let active = true;
    setRows([]);
    apiClient<{ data: Row[] }>(
      `/api/barbershops/${barbershopId}/profit/by-area/${period}`,
      'GET',
      undefined,
      authStorage.getAccessToken() || ''
    )
      .then(response => active && setRows(Array.isArray(response?.data) ? response.data : []))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [barbershopId, period]);

  if (!rows.length) return null;
  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <h3 className="font-bold text-text-primary">Faturamento por modalidade</h3>
      <p className="mb-3 mt-1 text-xs text-text-muted">Serviços concluídos no mês. Produtos não entram.</p>
      <ul className="space-y-2">
        {rows.map(row => (
          <li key={row.label} className="flex items-baseline justify-between gap-4">
            <span className="text-text-primary">
              {row.label}
              <span className="ml-2 text-xs text-text-muted">
                {row.count} {row.count === 1 ? 'atendimento' : 'atendimentos'}
              </span>
            </span>
            <span className="shrink-0 font-bold tabular-nums text-text-primary">{brl(row.revenue)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};
