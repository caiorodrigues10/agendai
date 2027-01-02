import React from 'react';
import { AREA_LABELS, ServiceArea } from '../../infra/serviceAreasApi';
import type { Service, StaffMember } from '../../types';

const ORDER: ServiceArea[] = ['HAIR', 'NAILS', 'LASH'];

/** Modalidades presentes nos serviços. Com menos de duas não há o que filtrar. */
export const areasOf = (services: Service[]) =>
  ORDER.filter(area => services.some(service => service.area === area));

/** Profissional sem marcação atende tudo. */
export const staffForServices = (staff: StaffMember[], services: Array<Service | undefined>) =>
  staff.filter(
    member =>
      !member.serviceAreas?.length ||
      services.every(service => !service?.area || member.serviceAreas!.includes(service.area))
  );

export const AreaChips: React.FC<{
  services: Service[];
  value: ServiceArea | '';
  onChange: (area: ServiceArea | '') => void;
}> = ({ services, value, onChange }) => {
  const areas = areasOf(services);
  if (areas.length < 2) return null;
  return (
    <div role="group" aria-label="Filtrar por modalidade" className="mb-3 flex flex-wrap gap-2">
      {(['', ...areas] as const).map(area => (
        <button
          key={area || 'all'}
          type="button"
          aria-pressed={value === area}
          onClick={() => onChange(area)}
          className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${
            value === area
              ? 'border-accent bg-accent/15 text-text-primary'
              : 'border-border bg-surface text-text-secondary'
          }`}
        >
          {area ? AREA_LABELS[area] : 'Todos'}
        </button>
      ))}
    </div>
  );
};
