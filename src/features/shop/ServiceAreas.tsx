import React, { useEffect, useState } from 'react';
import { ModalShell } from '../../components/patterns';
import {
  AREA_LABELS,
  AreaConfig,
  AreaDay,
  AreaStaff,
  BEAUTY_SEGMENTS,
  ServiceArea,
  serviceAreasApi,
} from '../../infra/serviceAreasApi';
import { getErrorMessage } from '../../utils/errorMessage';

const AREAS: ServiceArea[] = ['HAIR', 'NAILS', 'LASH'];
const DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MAIN: Record<string, ServiceArea> = {
  HAIR_SALON: 'HAIR',
  NAIL_STUDIO: 'NAILS',
  LASH_BROW_STUDIO: 'LASH',
};
const defaultWeek = (): AreaDay[] =>
  DAYS.map((_, dayOfWeek) => ({ dayOfWeek, isOpen: dayOfWeek !== 0, openTime: '09:00', closeTime: '18:00' }));

// Fechar o convite vale para as próximas visitas neste navegador.
const dismissedKey = (id: string) => `agendai:areas-prompt-dismissed:${id}`;
const wasDismissed = (id: string) => {
  try {
    return localStorage.getItem(dismissedKey(id)) === '1';
  } catch {
    return false;
  }
};
const rememberDismissed = (id: string) => {
  try {
    localStorage.setItem(dismissedKey(id), '1');
  } catch {
    // Sem armazenamento, fecha só até a próxima visita.
  }
};

interface Props {
  barbershopId: string;
  segment: string;
  initial: AreaConfig[];
  team?: AreaStaff[];
  onSaved: (areas: AreaConfig[]) => void;
}

export const ServiceAreasForm: React.FC<Props> = ({ barbershopId, segment, initial, team = [], onSaved }) => {
  const main = MAIN[segment];
  const [areas, setAreas] = useState<AreaConfig[]>(
    initial.length ? initial : main ? [{ area: main, schedule: defaultWeek() }] : []
  );
  const [staff, setStaff] = useState<AreaStaff[]>(team);
  const toggleStaff = (id: string, area: ServiceArea) =>
    setStaff(list =>
      list.map(m =>
        m.id !== id
          ? m
          : { ...m, areas: m.areas.includes(area) ? m.areas.filter(a => a !== area) : [...m.areas, area] }
      )
    );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const toggle = (area: ServiceArea) =>
    setAreas(list =>
      list.some(a => a.area === area)
        ? list.filter(a => a.area !== area)
        : [...list, { area, schedule: list[0]?.schedule.map(d => ({ ...d })) ?? defaultWeek() }]
    );

  const setDay = (area: ServiceArea, dayOfWeek: number, change: Partial<AreaDay>) =>
    setAreas(list =>
      list.map(a =>
        a.area !== area
          ? a
          : { ...a, schedule: a.schedule.map(d => (d.dayOfWeek === dayOfWeek ? { ...d, ...change } : d)) }
      )
    );

  const save = async () => {
    setSaving(true);
    setMessage('');
    try {
      const response = await serviceAreasApi.save(
        barbershopId,
        areas,
        staff.map(({ id, areas }) => ({ id, areas }))
      );
      setMessage('Modalidades salvas.');
      window.dispatchEvent(new Event('agendai:staff-changed'));
      onSaved(response.data.areas);
    } catch (error) {
      setMessage(getErrorMessage(error, 'Não foi possível salvar as modalidades.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="text-sm text-text-secondary">O que o seu salão oferece?</legend>
        {AREAS.map(area => (
          <label key={area} className="flex min-h-11 items-center gap-3 rounded-xl border border-border bg-bg px-4">
            <input type="checkbox" checked={areas.some(a => a.area === area)} onChange={() => toggle(area)} />
            <span className="text-sm text-text-primary">{AREA_LABELS[area]}</span>
          </label>
        ))}
      </fieldset>

      {areas.map((config, index) => (
        <fieldset key={config.area} className="space-y-2 rounded-xl border border-border p-3">
          <legend className="px-1 text-sm font-bold text-text-primary">Horário: {AREA_LABELS[config.area]}</legend>
          {index > 0 && (
            <button
              type="button"
              className="text-sm font-medium text-accent"
              onClick={() =>
                setAreas(list =>
                  list.map(a => (a.area === config.area ? { ...a, schedule: list[0].schedule.map(d => ({ ...d })) } : a))
                )
              }
            >
              Usar o mesmo horário de {AREA_LABELS[areas[0].area]}
            </button>
          )}
          {config.schedule.map(day => (
            <div key={day.dayOfWeek} className="flex items-center gap-2 text-sm text-text-primary">
              <label className="flex w-16 items-center gap-2">
                <input
                  type="checkbox"
                  checked={day.isOpen}
                  onChange={e => setDay(config.area, day.dayOfWeek, { isOpen: e.target.checked })}
                />
                {DAYS[day.dayOfWeek]}
              </label>
              {day.isOpen ? (
                (['openTime', 'closeTime'] as const).map(field => (
                  <input
                    key={field}
                    type="time"
                    aria-label={`${AREA_LABELS[config.area]}, ${DAYS[day.dayOfWeek]}, ${field === 'openTime' ? 'abre' : 'fecha'}`}
                    className="min-h-11 rounded-lg border border-border bg-bg px-2"
                    value={day[field]}
                    onChange={e => setDay(config.area, day.dayOfWeek, { [field]: e.target.value })}
                  />
                ))
              ) : (
                <span className="text-text-muted">Fechado</span>
              )}
            </div>
          ))}
        </fieldset>
      ))}

      {areas.length > 1 && staff.length > 1 && (
        <fieldset className="space-y-3 rounded-xl border border-border p-3">
          <legend className="px-1 text-sm font-bold text-text-primary">Quem atende cada modalidade</legend>
          <p className="text-sm text-text-secondary">Quem ficar sem nenhuma marcação atende todas.</p>
          {staff.map(member => (
            <div key={member.id} role="group" aria-label={member.name}>
              <p className="text-sm font-semibold text-text-primary">{member.name}</p>
              <div className="flex flex-wrap gap-x-4">
                {areas.map(({ area }) => (
                  <label key={area} className="flex min-h-11 items-center gap-2 text-sm text-text-primary">
                    <input type="checkbox" checked={member.areas.includes(area)} onChange={() => toggleStaff(member.id, area)} />
                    {AREA_LABELS[area]}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </fieldset>
      )}

      {message && <p role="status" className="text-sm text-text-secondary">{message}</p>}
      <button
        type="button"
        disabled={saving || !areas.length}
        onClick={save}
        className="min-h-11 w-full rounded-xl bg-accent font-bold text-accent-fg disabled:opacity-60"
      >
        {saving ? 'Salvando…' : 'Salvar modalidades'}
      </button>
    </div>
  );
};

/**
 * `prompt`: abre uma vez para o dono que ainda não respondeu (logo após o cadastro).
 * Sem `prompt`: seção fixa em Configurações.
 */
export const ServiceAreas: React.FC<{ barbershopId?: string | null; segment?: string | null; prompt?: boolean }> = ({
  barbershopId,
  segment,
  prompt,
}) => {
  const [areas, setAreas] = useState<AreaConfig[] | null>(null);
  const [team, setTeam] = useState<AreaStaff[]>([]);
  const [closed, setClosed] = useState(false);
  const enabled = Boolean(barbershopId && segment && BEAUTY_SEGMENTS.includes(segment));

  useEffect(() => {
    let active = true;
    setAreas(null);
    if (!enabled) return;
    serviceAreasApi
      .get(barbershopId!)
      .then(response => {
        if (!active) return;
        setTeam(response.data.staff ?? []);
        setAreas(response.data.areas);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [barbershopId, enabled]);

  if (!enabled || !areas) return null;
  const form = (
    <ServiceAreasForm
      barbershopId={barbershopId!}
      segment={segment!}
      initial={areas}
      team={team}
      onSaved={saved => {
        setAreas(saved);
        setClosed(true);
      }}
    />
  );

  if (!prompt) {
    return (
      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="mb-3 text-lg font-bold text-text-primary">Modalidades do salão</h2>
        {form}
      </section>
    );
  }
  if (closed || areas.length || wasDismissed(barbershopId!)) return null;
  return (
    <ModalShell
      open
      variant="sheet"
      titleId="service-areas-title"
      onClose={() => {
        rememberDismissed(barbershopId!);
        setClosed(true);
      }}
      title={<h2 className="text-lg font-bold">Seu salão também oferece outros serviços?</h2>}
      body={form}
    />
  );
};
