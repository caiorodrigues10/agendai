import React, { useEffect, useState } from 'react';
import { apiClient } from '../../infra/apiClient';
import { AREA_LABELS, AreaConfig } from '../../infra/serviceAreasApi';

const DAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/** Quadro de horários por modalidade na página pública. Só com duas ou mais. */
export const AreaHours: React.FC<{ barbershopId?: string | null }> = ({ barbershopId }) => {
  const [areas, setAreas] = useState<AreaConfig[]>([]);

  useEffect(() => {
    let active = true;
    setAreas([]);
    if (!barbershopId) return;
    apiClient<{ data: { areas: AreaConfig[] } }>(`/api/barbershops/${barbershopId}/area-hours`, 'GET')
      .then(response => active && setAreas(response?.data?.areas ?? []))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [barbershopId]);

  if (areas.length < 2) return null;
  return (
    <details className="mb-4 rounded-xl border border-border bg-surface px-4">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold text-text-primary">
        Horários por modalidade
      </summary>
      <div className="grid gap-4 pb-4 sm:grid-cols-3">
        {areas.map(({ area, schedule }) => (
          <div key={area}>
            <h3 className="mb-1 text-sm font-bold text-text-primary">{AREA_LABELS[area]}</h3>
            <dl className="text-sm text-text-secondary">
              {schedule.map(day => (
                <div key={day.dayOfWeek} className="flex justify-between gap-3">
                  <dt>{DAYS[day.dayOfWeek]}</dt>
                  <dd className="tabular-nums">{day.isOpen ? `${day.openTime} às ${day.closeTime}` : 'Fechado'}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </details>
  );
};
