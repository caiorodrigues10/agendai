import { useCallback } from 'react';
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
import { AppointmentCalendar } from './AppointmentCalendar';

function parseLocalDay(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  return formatDateISO(new Date(`${value}T12:00:00`)) === value ? value : undefined;
}

export function StaffAppointmentsPanel({ onNotify }: { onNotify: (message: string) => void }) {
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
  const initialDate = parseLocalDay(params.get('date')) ?? formatDateISO(new Date());
  const handleDateChange = useCallback(
    (date: string) => {
      void refreshAppointments(date);
      void loadAvailability(date);
    },
    [refreshAppointments, loadAvailability]
  );

  if (!settings) {
    return (
      <div className="text-center py-12 bg-surface rounded-xl border border-border border-dashed">
        <p className="text-text-muted">Carregando configurações do estabelecimento...</p>
      </div>
    );
  }
  if (loading) return <ListSkeleton rows={5} hasIcon />;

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
          key={`${barbershopId}:${initialDate}`}
          initialDate={initialDate}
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
