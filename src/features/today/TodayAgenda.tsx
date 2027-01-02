import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { SectionError } from '../../components/patterns/states/SectionError';
import { useBarbershop } from '../../contexts/BarbershopContext';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { useScheduling } from '../../contexts/SchedulingContext';
import { usePermissions } from '../../hooks/usePermissions';
import type { Appointment } from '../../types';
import { todayISO } from '../../utils/dateRanges';
import { getErrorMessage } from '../../utils/errorMessage';
import { calendarDateKey, getServiceName } from '../../utils/schedulingUtils';
import { buildWhatsAppUrl } from '../../utils/whatsappUtils';
import { AppointmentCancelDialog } from '../appointments/AppointmentCancelDialog';
import { AppointmentRescheduleDialog } from '../appointments/AppointmentRescheduleDialog';

interface TodayAgendaProps {
  onOpenAgenda: () => void;
  /** Mostra só os horários da aba escolhida. */
  include?: (appointment: Appointment) => boolean;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function TodayAgenda({ onOpenAgenda, onNotify, include = () => true }: TodayAgendaProps) {
  const { services, staff } = useBarbershop();
  const { barbershopId } = useBarbershopFilters();
  const {
    appointments,
    appointmentsState,
    appointmentsError,
    refreshAppointments,
    checkInAppointment,
    markAppointmentNoShow,
    cancelAppointment,
  } = useScheduling();
  const { hasPermission, isOwnerOrAdmin } = usePermissions();
  const canManage = isOwnerOrAdmin || hasPermission('APPOINTMENTS_MANAGE');
  const canCancel = isOwnerOrAdmin || hasPermission('APPOINTMENTS_CANCEL');
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
  const [noShow, setNoShow] = useState<Appointment | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const today = todayISO();
  const list = appointments
    .filter(a => calendarDateKey(a.date) === today && ['confirmed', 'checked_in'].includes(a.status))
    .filter(include)
    .sort((a, b) => a.time.localeCompare(b.time));

  const run = async (id: string, action: () => Promise<void>, ok: string) => {
    setBusyId(id);
    try {
      await action();
      onNotify(ok);
    } catch (err) {
      onNotify(getErrorMessage(err, 'Ação não concluída.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-labelledby="today-agenda-title" className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="today-agenda-title" className="text-lg font-bold text-text-primary">Agenda de hoje</h2>
        <Button variant="ghost" size="sm" onClick={onOpenAgenda}>Ver agenda completa</Button>
      </div>
      {appointmentsState === 'error' && (
        <SectionError
          message={appointmentsError ?? 'Não foi possível carregar a agenda.'}
          onRetry={() => void refreshAppointments(today)}
        />
      )}
      {list.length === 0 && appointmentsState !== 'error' && (
        <EmptyState
          title={appointmentsState === 'loading' ? 'Carregando agenda…' : 'Nenhum horário marcado para hoje.'}
        />
      )}
      <ul className="divide-y divide-border">
        {list.map(appt => {
          const whatsappUrl = buildWhatsAppUrl(appt.whatsapp ?? '');
          const staffName = appt.staffName ?? staff.find(s => s.id === appt.staffId)?.name;
          return (
            <li key={appt.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="w-14 text-lg font-bold tabular-nums text-text-primary">{appt.time}</span>
              <span className="min-w-40 flex-1">
                <span className="block font-semibold text-text-primary">{appt.customerName}</span>
                {appt.responsibleName && (
                  <span className="block text-sm font-semibold text-accent">
                    Dependente de {appt.responsibleName}
                  </span>
                )}
                <span className="block text-sm text-text-secondary">
                  {appt.serviceName ?? getServiceName(appt.serviceId, services)}
                  {staffName ? ` com ${staffName}` : ''}
                </span>
              </span>
              <span className="flex flex-wrap gap-2">
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-accent"
                  >
                    WhatsApp
                  </a>
                )}
                {appt.status === 'checked_in' ? (
                  <span className="self-center text-sm font-bold text-success">Já chegou</span>
                ) : (
                  <>
                    {canManage && (
                      <>
                        <Button
                          size="sm"
                          loading={busyId === appt.id}
                          onClick={() =>
                            void run(appt.id, () => checkInAppointment(appt), 'Check-in realizado!')
                          }
                        >
                          Chegou
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => setRescheduling(appt)}>Remarcar</Button>
                        <Button variant="ghost" size="sm" onClick={() => setNoShow(appt)}>Faltou</Button>
                      </>
                    )}
                    {canCancel && (
                      <Button variant="ghost" size="sm" onClick={() => setCancelling(appt)}>Cancelar</Button>
                    )}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {rescheduling && (
        <AppointmentRescheduleDialog
          appointment={rescheduling}
          staff={staff}
          onClose={() => setRescheduling(null)}
        />
      )}
      <AppointmentCancelDialog
        open={cancelling !== null}
        appointment={cancelling}
        barbershopId={barbershopId}
        loading={busyId !== null}
        onCancel={() => setCancelling(null)}
        onConfirm={async reason => {
          const target = cancelling!;
          await run(target.id, () => cancelAppointment(target.id, reason), 'Agendamento cancelado.');
          setCancelling(null);
        }}
      />
      <ConfirmDialog
        open={noShow !== null}
        title="Cliente não compareceu?"
        message={`Marcar falta para ${noShow?.customerName ?? ''}.`}
        confirmLabel="Marcar falta"
        variant="danger"
        onCancel={() => setNoShow(null)}
        onConfirm={() => {
          const target = noShow!;
          setNoShow(null);
          void run(target.id, () => markAppointmentNoShow(target.id), 'Falta registrada.');
        }}
      />
    </section>
  );
}