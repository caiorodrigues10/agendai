import { useEffect, useState } from 'react';
import { getQueueInsight } from '../../services/geminiService';
import type { AIInsight, QueueItem, Service } from '../../types';
import { areaOfService, waitForArea, type QueueArea } from './queueAreas';

const ORDER: QueueArea[] = ['HAIR', 'NAILS', 'LASH', 'OTHER'];

/**
 * Página pública: com mais de uma modalidade, a cliente vê uma fila por vez
 * (a dela, se já entrou). Sem isso, fila e espera continuam as do salão.
 */
export function usePublicQueueAreas(
  queue: QueueItem[],
  services: Service[],
  segment: string | null | undefined,
  clientId: string | undefined,
  shopInsight: AIInsight | null,
  staff: { id: string; serviceAreas?: string[]; role?: string }[] = []
) {
  const areaOf = (serviceId: string) => areaOfService(serviceId, services, segment);
  const active = queue.filter(q => q.status === 'waiting' || q.status === 'in_chair');
  const found = new Set([
    ...services.filter(s => s.active !== false).map(s => areaOf(s.id)),
    ...active.map(q => areaOf(q.serviceId)),
  ]);
  const tabs = found.size > 1 ? ORDER.filter(area => found.has(area)) : [];
  const [chosen, setArea] = useState<QueueArea | null>(null);
  const mine = active.find(q => q.customerId === clientId);
  const area: QueueArea | '' =
    chosen && tabs.includes(chosen)
      ? chosen
      : tabs.length
        ? mine
          ? areaOf(mine.serviceId)
          : tabs[0]
        : '';
  const inArea = (item: QueueItem) => !area || areaOf(item.serviceId) === area;

  const [areaInsight, setAreaInsight] = useState<AIInsight | null>(null);
  // Texto, não a lista: `services` pode ser recriado a cada render.
  const key = area
    ? active
      .filter(inArea)
      .map(q => `${q.id}:${q.status}:${services.find(s => s.id === q.serviceId)?.avgTimeMinutes}:${q.addonsMinutes ?? 0}`)
      .join('|')
    : '';
  useEffect(() => {
    if (!area) return;
    let current = true;
    void getQueueInsight(queue.filter(inArea), services).then(
      insight => current && setAreaInsight(insight)
    );
    return () => {
      current = false;
    };
    // `key` resume o que muda na fila da aba.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, area]);

  // Salão com uma fila só também conta quantas profissionais atendem nela.
  const shown = area || (found.size === 1 ? [...found][0] : null);
  const base = area ? areaInsight : shopInsight;

  return {
    tabs,
    area,
    setArea: (tab: QueueArea | '') => setArea(tab || null),
    /** Depois de entrar, mostra a fila em que a pessoa entrou. */
    showService: (serviceId: string) => setArea(areaOf(serviceId)),
    inArea,
    waitingIn: (tab: QueueArea | '') =>
      active.filter(q => q.status === 'waiting' && areaOf(q.serviceId) === tab).length,
    insight:
      shown && base && staff.length
        ? { ...base, estimatedWait: `${waitForArea(queue, services, segment, staff, shown)} min` }
        : base,
  };
}
