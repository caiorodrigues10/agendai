import React, { useContext, useEffect, useState } from 'react';
import { BarbershopFiltersContext } from '../../contexts/BarbershopFiltersContext';
import { AREA_LABELS, ServiceArea, serviceAreasApi } from '../../infra/serviceAreasApi';
import { getErrorMessage } from '../../utils/errorMessage';

type Data = Awaited<ReturnType<typeof serviceAreasApi.get>>['data'];

/** Modalidades do salão e de cada pessoa. Recarrega quando a equipe muda de tamanho. */
export function useTeamAreas(teamSize: number) {
  const barbershopId = useContext(BarbershopFiltersContext)?.barbershopId;
  const [data, setData] = useState<Data | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setData(null);
    if (!barbershopId) return;
    serviceAreasApi
      .get(barbershopId)
      .then(response => {
        if (active) setData(response.data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [barbershopId, teamSize]);

  const save = async (memberId: string, areas: ServiceArea[]) => {
    if (!barbershopId) return;
    setSaving(true);
    setError('');
    try {
      const response = await serviceAreasApi.saveStaff(barbershopId, memberId, areas);
      setData(response.data);
      window.dispatchEvent(new Event('agendai:staff-changed'));
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível salvar as modalidades.'));
    } finally {
      setSaving(false);
    }
  };

  return {
    offered: data?.areas.map(config => config.area) ?? [],
    byMember: Object.fromEntries((data?.staff ?? []).map(m => [m.id, m.areas])) as Record<string, ServiceArea[]>,
    saving,
    error,
    save,
  };
}

export const MemberAreas: React.FC<{ team: ReturnType<typeof useTeamAreas>; memberId: string }> = ({
  team,
  memberId,
}) => {
  const marked = team.byMember[memberId];
  if (team.offered.length < 2 || !marked) return null;
  return (
    <fieldset className="mt-2">
      <legend className="text-sm font-bold text-text-primary">Modalidades que atende</legend>
      <p className="text-xs text-text-secondary">Salva ao marcar. Sem nenhuma marcada, atende todas.</p>
      <div className="flex flex-wrap gap-x-4">
        {team.offered.map(area => (
          <label key={area} className="flex min-h-11 items-center gap-2 text-sm text-text-primary">
            <input
              type="checkbox"
              checked={marked.includes(area)}
              disabled={team.saving}
              onChange={() =>
                team.save(memberId, marked.includes(area) ? marked.filter(a => a !== area) : [...marked, area])
              }
            />
            {AREA_LABELS[area]}
          </label>
        ))}
      </div>
      {team.error && <p role="alert" className="text-xs text-danger">{team.error}</p>}
    </fieldset>
  );
};
