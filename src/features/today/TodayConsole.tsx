import { useEffect, useState, type ReactNode } from 'react';
import { LuUserPlus } from 'react-icons/lu';
import { ShopFloorControls } from '../shop';
import { ServiceAreas } from '../shop/ServiceAreas';
import { QueueTabs } from '../shop/QueueTabs';
import { areaOfService, useShopAreas, type AreaTab } from '../shop/queueAreas';
import { useBarbershop } from '../../contexts/BarbershopContext';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { useScheduling } from '../../contexts/SchedulingContext';
import { usePermissions } from '../../hooks/usePermissions';
import { Button } from '../../components/ui/Button';
import { todayISO } from '../../utils/dateRanges';
import { supportsAppointments, supportsQueue } from '../../utils/operationMode';
import { calendarDateKey } from '../../utils/schedulingUtils';
import { QuickEntry, type EntryMode } from './QuickEntry';
import { TodayAgenda } from './TodayAgenda';

interface TodayConsoleProps {
  /** Lista da fila ao vivo, a mesma da aba Fila. */
  queueList: (area: AreaTab) => ReactNode;
  resetKey: number;
  onJoin: (
    name: string,
    whatsapp: string,
    serviceId: string,
    isManualEntry?: boolean,
    petId?: string
  ) => Promise<void>;
  onOpen: (destination: string) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function TodayConsole({ queueList, resetKey, onJoin, onOpen, onNotify }: TodayConsoleProps) {
  const { settings, isShopOpen, services } = useBarbershop();
  const { barbershopId } = useBarbershopFilters();
  const { queue, queueStale, aiInsight, appointments, completedCount, refreshAppointments, loadAvailability } =
    useScheduling();
  const { hasPermission, isOwnerOrAdmin } = usePermissions();
  const operationMode = settings?.operationMode ?? 'HYBRID';
  const hasQueue = supportsQueue(operationMode);
  const hasAgenda = supportsAppointments(operationMode);
  const canQueue = hasQueue && (isOwnerOrAdmin || hasPermission('QUEUE_MANAGE'));
  const canBook = hasAgenda && (isOwnerOrAdmin || hasPermission('APPOINTMENTS_MANAGE'));
  const modes: EntryMode[] = [
    ...(canQueue ? (['queue'] as const) : []),
    ...(canBook ? (['book'] as const) : []),
  ];
  const today = todayISO();
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!hasAgenda) return;
    void refreshAppointments(today);
    void loadAvailability(today);
  }, [hasAgenda, today, refreshAppointments, loadAvailability]);

  const addButton = modes.length > 0 && (
    <Button aria-haspopup="dialog" onClick={() => setAdding(true)}>
      <LuUserPlus aria-hidden="true" />
      Adicionar cliente
    </Button>
  );

  const segment = settings?.businessSegment ?? null;
  const areas = useShopAreas(barbershopId, segment, services);
  const areaOf = (serviceId: string) => areaOfService(serviceId, services, segment);
  const todayBooked = appointments.filter(
    a => calendarDateKey(a.date) === today && ['confirmed', 'checked_in'].includes(a.status)
  );
  // "Outros" só existe se houver alguém sem modalidade para mostrar.
  const hasOther = [...queue.filter(q => q.status !== 'completed' && q.status !== 'cancelled'), ...todayBooked]
    .some(item => areaOf(item.serviceId) === 'OTHER');
  const tabs: AreaTab[] = areas.length > 1 ? ['', ...areas, ...(hasOther ? (['OTHER'] as const) : [])] : [];
  const [chosenArea, setArea] = useState<AreaTab>('');
  const area = tabs.includes(chosenArea) ? chosenArea : '';
  const inArea = (item: { serviceId: string }) => !area || areaOf(item.serviceId) === area;
  const areaQueue = queue.filter(inArea);
  const waitingIn = (tab: AreaTab) =>
    queue.filter(q => q.status === 'waiting' && (!tab || areaOf(q.serviceId) === tab)).length;

  const inChair = areaQueue.find(q => q.status === 'in_chair');
  const minutesAhead = areaQueue
    .filter(q => q.status === 'waiting' || q.status === 'in_chair')
    .reduce(
      (sum, q) => sum + (services.find(s => s.id === q.serviceId)?.avgTimeMinutes ?? 0) + (q.addonsMinutes ?? 0),
      0
    );
  const stats: [string, string | number][] = [
    ...(hasQueue
      ? ([
        ['Esperando', waitingIn(area)],
        ['Em atendimento', inChair?.customerName.split(' ')[0] ?? 'Livre'],
        ['Espera estimada', area ? `${minutesAhead} min` : (aiInsight?.estimatedWait ?? '--')],
        // O total de atendidos vem do servidor só para o salão inteiro.
        ...(area ? [] : [['Atendidos', completedCount]]),
      ] as [string, string | number][])
      : []),
    ...(hasAgenda ? ([['Agendados', todayBooked.filter(inArea).length]] as [string, number][]) : []),
  ];

  return (
    <div className="@container flex flex-col gap-4">
      <header className="rounded-2xl border border-border bg-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            {settings?.shopName && (
              <p className="break-words text-sm font-semibold text-text-secondary">{settings.shopName}</p>
            )}
            <h1 id="staff-today-title" className="font-display text-2xl font-bold sm:text-3xl">Atendimentos</h1>
            <p className="text-sm text-text-secondary first-letter:uppercase">
              {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
          </div>
          <span className={`text-sm font-bold ${isShopOpen() ? 'text-success' : 'text-danger'}`}>
            {isShopOpen() ? 'Aberto agora' : 'Fechado agora'}
          </span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-2 @xl:grid-cols-3 @4xl:grid-cols-5">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-bg px-3 py-3">
              <dt className="text-xs text-text-muted">{label}</dt>
              <dd className="truncate text-2xl font-bold tabular-nums text-text-primary">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <a href="#recursos-do-painel" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent">
            Ver todas as áreas
          </a>
          {/* Só agenda: sem a seção da fila, o botão mora aqui. */}
          {!hasQueue && addButton}
        </div>
      </header>

      <QueueTabs tabs={tabs} value={area} onChange={setArea} count={hasQueue ? waitingIn : undefined} />

      {isOwnerOrAdmin && (
        <div className="order-last @4xl:order-none">
          <ShopFloorControls variant="compact" onNotify={onNotify} />
        </div>
      )}

      {hasQueue && (
        <section aria-labelledby="today-queue-title">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="today-queue-title" className="text-lg font-bold text-text-primary">Fila ao vivo</h2>
              <span className={`flex items-center gap-2 text-sm ${queueStale ? 'text-warning' : 'text-success'}`}>
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-current motion-safe:animate-pulse" />
                {queueStale ? 'Sem atualização' : 'Atualizando sozinha'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isOwnerOrAdmin && <ServiceAreas compact barbershopId={barbershopId} segment={segment} />}
              {addButton}
            </div>
          </div>
          {queueList(area)}
        </section>
      )}
      {hasAgenda && <TodayAgenda include={inArea} onOpenAgenda={() => onOpen('appointments')} onNotify={onNotify} />}

      {modes.length > 0 && (
        <QuickEntry
          open={adding}
          onClose={() => setAdding(false)}
          modes={modes}
          resetKey={resetKey}
          area={area || undefined}
          areaOf={areaOf}
          onJoin={onJoin}
          onMoreOptions={() => onOpen('appointments?novo=1')}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}