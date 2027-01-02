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

type Line = { status: string; serviceId: string };

/**
 * Espera de quem entrasse agora numa fila. No salão de beleza cada profissional
 * atende um por vez (duas na mesma modalidade, em paralelo); a dona sem
 * modalidade marcada não conta quando há outras. Quem está na cadeira conta metade.
 */
export function waitForArea(
  line: Line[],
  services: Service[],
  segment: string | null | undefined,
  staff: { id: string; serviceAreas?: string[]; role?: string }[],
  area: QueueArea
): number {
  const areaFree = new Map<QueueArea, number>();
  const staffFree = new Map<string, number>();
  const parallel = BEAUTY_SEGMENTS.includes(segment ?? '');
  const working = parallel ? staff.filter(s => s.role !== 'OWNER' || s.serviceAreas?.length) : staff;
  const pick = (key: QueueArea) => {
    const free = (id: string) => Math.max(staffFree.get(id) ?? 0, parallel ? 0 : areaFree.get(key) ?? 0);
    const does = (s: { serviceAreas?: string[] }) =>
      key === 'OTHER' || !s.serviceAreas?.length || s.serviceAreas.includes(key);
    const first = working.filter(does);
    const who = (first.length ? first : staff.filter(does))
      .sort((a, b) => free(a.id) - free(b.id) || (a.serviceAreas?.length || 9) - (b.serviceAreas?.length || 9))[0];
    return { who, start: who ? free(who.id) : areaFree.get(key) ?? 0 };
  };
  const ordered = [...line.filter(q => q.status === 'in_chair'), ...line.filter(q => q.status === 'waiting')];
  for (const item of ordered) {
    const key = areaOfService(item.serviceId, services, segment);
    const minutes = services.find(s => s.id === item.serviceId)?.avgTimeMinutes ?? 30;
    const { who, start } = pick(key);
    const end = start + (item.status === 'in_chair' ? Math.round(minutes / 2) : minutes);
    areaFree.set(key, end);
    if (who) staffFree.set(who.id, end);
  }
  return pick(area).start;
}
