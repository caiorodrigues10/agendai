import { useEffect, useState, type ReactNode } from 'react';
import { ShopFloorControls } from '../shop';
import { useBarbershop } from '../../contexts/BarbershopContext';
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
  queueList: ReactNode;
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
  const { settings, isShopOpen } = useBarbershop();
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
  // No celular o formulário fica recolhido para a fila aparecer primeiro.
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!hasAgenda) return;
    void refreshAppointments(today);
    void loadAvailability(today);
  }, [hasAgenda, today, refreshAppointments, loadAvailability]);

  const inChair = queue.find(q => q.status === 'in_chair');
  const stats: [string, string | number][] = [
    ...(hasQueue
      ? ([
        ['Esperando', queue.filter(q => q.status === 'waiting').length],
        ['Em atendimento', inChair?.customerName.split(' ')[0] ?? 'Livre'],
        ['Espera estimada', aiInsight?.estimatedWait ?? '--'],
        ['Atendidos', completedCount],
      ] as [string, string | number][])
      : []),
    ...(hasAgenda
      ? ([[
        'Agendados',
        appointments.filter(
          a => calendarDateKey(a.date) === today && ['confirmed', 'checked_in'].includes(a.status)
        ).length,
      ]] as [string, number][])
      : []),
  ];

  return (
    <div className="@container space-y-4">
      <header className="rounded-2xl border border-border bg-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            {settings?.shopName && (
              <p className="break-words text-sm font-semibold text-text-secondary">{settings.shopName}</p>
            )}
            <h1 id="staff-today-title" className="font-display text-2xl font-bold sm:text-3xl">Hoje</h1>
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
        <a href="#recursos-do-painel" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-accent">
          Ver todas as áreas
        </a>
      </header>

      {modes.length > 0 && (
        <Button className="w-full @4xl:hidden" aria-expanded={adding} onClick={() => setAdding(!adding)}>
          {adding ? 'Fechar cadastro' : 'Adicionar cliente'}
        </Button>
      )}

      <div className="grid items-start gap-4 @4xl:grid-cols-5">
        {(modes.length > 0 || isOwnerOrAdmin) && (
          <div className="min-w-0 space-y-4 @4xl:col-span-2">
            {modes.length > 0 && (
              <div className={adding ? '' : 'hidden @4xl:block'}>
                <QuickEntry
                  modes={modes}
                  resetKey={resetKey}
                  onJoin={onJoin}
                  onMoreOptions={() => onOpen('appointments?novo=1')}
                  onNotify={onNotify}
                />
              </div>
            )}
            {isOwnerOrAdmin && (
              <div className="hidden @4xl:block">
                <ShopFloorControls variant="compact" onNotify={onNotify} />
              </div>
            )}
          </div>
        )}
        <div className={`min-w-0 space-y-4 ${modes.length > 0 || isOwnerOrAdmin ? '@4xl:col-span-3' : '@4xl:col-span-5'}`}>
          {hasQueue && (
            <section aria-labelledby="today-queue-title">
              <div className="mb-2 flex items-center justify-between">
                <h2 id="today-queue-title" className="text-lg font-bold text-text-primary">Fila ao vivo</h2>
                <span className={`flex items-center gap-2 text-sm ${queueStale ? 'text-warning' : 'text-success'}`}>
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-current motion-safe:animate-pulse" />
                  {queueStale ? 'Sem atualização' : 'Atualizando sozinha'}
                </span>
              </div>
              {queueList}
            </section>
          )}
          {hasAgenda && <TodayAgenda onOpenAgenda={() => onOpen('appointments')} onNotify={onNotify} />}
          {isOwnerOrAdmin && (
            <div className="@4xl:hidden">
              <ShopFloorControls variant="compact" onNotify={onNotify} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}