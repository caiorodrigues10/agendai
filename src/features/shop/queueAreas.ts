import { useEffect, useState } from 'react';
import { BEAUTY_SEGMENTS, ServiceArea, serviceAreasApi } from '../../infra/serviceAreasApi';
import type { Service } from '../../types';

/** `OTHER`: serviço sem modalidade em salão que não tem uma principal. */
export type QueueArea = ServiceArea | 'OTHER';
/** `''` é a aba "Todos". */
export type AreaTab = QueueArea | '';

const MAIN_AREA: Record<string, ServiceArea> = {
  HAIR_SALON: 'HAIR',
  NAIL_STUDIO: 'NAILS',
  LASH_BROW_STUDIO: 'LASH',
};
const ORDER: ServiceArea[] = ['HAIR', 'NAILS', 'LASH'];

/** Serviço sem modalidade marcada entra na principal do segmento do salão. */
export const areaOfService = (
  serviceId: string,
  services: Service[],
  segment?: string | null
): QueueArea => services.find(s => s.id === serviceId)?.area ?? MAIN_AREA[segment ?? ''] ?? 'OTHER';

/** Modalidades do salão: as salvas no cadastro e as usadas nos serviços ativos. */
export function useShopAreas(
  barbershopId: string | null | undefined,
  segment: string | null | undefined,
  services: Service[]
): ServiceArea[] {
  const [saved, setSaved] = useState<ServiceArea[]>([]);
  const beauty = Boolean(segment && BEAUTY_SEGMENTS.includes(segment));

  useEffect(() => {
    setSaved([]);
    if (!barbershopId || !beauty) return;
    let active = true;
    const load = () =>
      serviceAreasApi
        .get(barbershopId)
        .then(res => active && setSaved(res.data.areas.map(a => a.area)))
        .catch(() => undefined);
    void load();
    window.addEventListener('agendai:staff-changed', load);
    return () => {
      active = false;
      window.removeEventListener('agendai:staff-changed', load);
    };
  }, [barbershopId, beauty]);

  if (!beauty) return [];
  return ORDER.filter(
    area =>
      saved.includes(area) ||
      services.some(s => s.active !== false && areaOfService(s.id, services, segment) === area)
  );
}

/**
 * A API ordena a espera do salão inteiro. Converte a posição escolhida dentro
 * da aba para a posição na fila geral, sem tirar as outras filas do lugar.
 */
export function toGlobalInsertAt(
  allWaiting: string[],
  tabWaiting: string[],
  id: string,
  insertAt: number
): number {
  const all = allWaiting.filter(other => other !== id);
  const tab = tabWaiting.filter(other => other !== id);
  if (insertAt < tab.length) return all.indexOf(tab[insertAt]);
  const last = tab[tab.length - 1];
  return last ? all.indexOf(last) + 1 : all.length;
}
