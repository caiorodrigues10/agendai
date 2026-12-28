import { useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ListSkeleton } from '../../components/patterns/skeletons';
import { SectionError } from '../../components/patterns/states/SectionError';
import { StaleBanner } from '../../components/patterns/states/StaleBanner';
import { useAuth } from '../../contexts/AuthContext';
import { useBarbershop } from '../../contexts/BarbershopContext';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { useScheduling } from '../../contexts/SchedulingContext';
import { usePermissions } from '../../hooks/usePermissions';
import { formatDateISO } from '../../utils/schedulingUtils';
import { supportsAppointments, supportsQueue } from '../../utils/operationMode';
import type { EntryMode } from '../today/QuickEntry';
import { AppointmentCalendar } from './AgendaBoard';

function parseLocalDay(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  return formatDateISO(new Date(`${value}T12:00:00`)) === value ? value : undefined;
}

type QuickProps = Pick<React.ComponentProps<typeof AppointmentCalendar>, 'quick'>['quick'];

export function StaffAppointmentsPanel({ onNotify, onJoin, resetKey = 0 }: {
  onNotify: (message: string) => void;
  onJoin?: NonNullable<QuickProps>['onJoin'];
  resetKey?: number;
}) {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const { hasPermission, isOwnerOrAdmin } = usePermissions();
  const { services, staff, settings } = useBarbershop();
  const { barbershopId } = useBarbershopFilters();
  const {
    loading,
    appointments,
    appointmentsState,
    appointmentsError,
    appointmentsRetryAfter,
    appointmentsStale,
    availability,
    bookAppointment,
    cancelAppointment,
    markAppointmentNoShow,
    checkInAppointment,
    refreshAppointments,
    loadAvailability,
  } = useScheduling();
  // U03: sem `date` válido na URL, a agenda abre no calendário (mês + Hoje),
  // sem forçar o dia atual nem disparar carga. Data inválida é ignorada.
  const urlDate = parseLocalDay(params.get('date'));
  // A URL é a fonte da verdade da data: trocar o dia só a atualiza (preservando
  // `novo=1` e os demais parâmetros); a carga acontece uma única vez por troca,
  // no efeito abaixo — inclusive em link direto, recarga e voltar/avançar.
  const handleDateChange = useCallback(
    (date: string) => {
      if (date === urlDate) return;
      setParams(prev => {
        if (prev.get('date') === date) return prev;
        const next = new URLSearchParams(prev);
        next.set('date', date);
        return next;
      });
    },
    [setParams, urlDate]
  );
  const loadedDateKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!urlDate) {
      loadedDateKeyRef.current = null;
      return;
    }
    const key = `${barbershopId ?? ''}:${urlDate}`;
    if (loadedDateKeyRef.current === key) return;
    loadedDateKeyRef.current = key;
    void refreshAppointments(urlDate);
    void loadAvailability(urlDate);
  }, [urlDate, barbershopId, refreshAppointments, loadAvailability]);

  if (!settings) {
    return (
      <div className="text-center py-12 bg-surface rounded-xl border border-border border-dashed">
        <p className="text-text-muted">Carregando configurações do estabelecimento...</p>
      </div>
    );
  }
  if (loading) return <ListSkeleton rows={5} hasIcon />;

  const mode = settings.operationMode ?? 'HYBRID';
  const modes: EntryMode[] = [
    ...(supportsQueue(mode) && (isOwnerOrAdmin || hasPermission('QUEUE_MANAGE')) ? (['queue'] as const) : []),
    ...(supportsAppointments(mode) && (isOwnerOrAdmin || hasPermission('APPOINTMENTS_MANAGE')) ? (['book'] as const) : []),
  ];

  const failed = appointmentsState === 'error' && appointments.length === 0;
  const retry = () => void refreshAppointments();

  return (
    <>
      {appointmentsStale && <StaleBanner onRefresh={retry} />}
      {failed && (
        <SectionError
          message={appointmentsError ?? 'Não foi possível carregar a agenda.'}
          onRetry={retry}
          retryAfterSeconds={appointmentsRetryAfter}
        />
      )}
      <div hidden={failed}>
        <AppointmentCalendar
          quick={onJoin && { modes, resetKey, onJoin, onNotify }}
          key={String(barbershopId)}
          initialDate={urlDate}
          appointments={appointments}
          services={services}
          staff={staff}
          settings={settings}
          currentUserId={user?.id}
          currentUserRole={user?.role}
          openBookingFromShortcut={
            (isOwnerOrAdmin || hasPermission('APPOINTMENTS_MANAGE')) &&
            params.get('novo') === '1'
          }
          onCloseBookingShortcut={() => {
            const next = new URLSearchParams(params);
            next.delete('novo');
            setParams(next, { replace: true });
          }}
          occupancy={availability}
          canReschedule={isOwnerOrAdmin || hasPermission('APPOINTMENTS_MANAGE')}
          barbershopId={barbershopId}
          onBook={async d => {
            await bookAppointment(d);
            onNotify('Agendado com sucesso!');
          }}
          onCancel={async (id, reason) => {
            await cancelAppointment(id, reason);
            onNotify('Agendamento cancelado');
          }}
          onCheckIn={async appt => {
            await checkInAppointment(appt);
            onNotify('Check-in realizado!');
          }}
          onNoShow={async id => {
            await markAppointmentNoShow(id);
            onNotify('Cliente marcado como não compareceu');
          }}
          onDateChange={handleDateChange}
        />
      </div>
    </>
  );
}
