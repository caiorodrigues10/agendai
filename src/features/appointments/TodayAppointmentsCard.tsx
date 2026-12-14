import { useEffect, useMemo, useState } from 'react';
import { LuCalendarDays as CalendarDays, LuClock as Clock } from 'react-icons/lu';
import { Button } from '../../components/ui/Button';
import type { Appointment, Service, StaffMember } from '../../types';
import { todayISO } from '../../utils/dateRanges';
import { calendarDateKey, getServiceName } from '../../utils/schedulingUtils';

/** Quantos clientes aparecem direto na tela "Hoje"; o resto fica na Agenda. */
const MAX_VISIBLE = 5;

interface TodayAppointmentsCardProps {
  appointments: Appointment[];
  services: Service[];
  staff: StaffMember[];
  isOpen: boolean;
  onOpenAgenda: () => void;
}

function currentTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

/**
 * Resumo do dia para quem abre o painel: quem vem hoje, a que horas e para qual
 * serviço. Cancelados, concluídos e faltas não entram — só quem ainda importa.
 */
export function TodayAppointmentsCard({
  appointments,
  services,
  staff,
  isOpen,
  onOpenAgenda,
}: TodayAppointmentsCardProps) {
  const [now, setNow] = useState(currentTime);

  useEffect(() => {
    const id = window.setInterval(() => setNow(currentTime()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const today = todayISO();
  const showStaffName = staff.length > 1;

  const todays = useMemo(
    () =>
      appointments
        .filter(
          a =>
            calendarDateKey(a.date) === today &&
            (a.status === 'confirmed' || a.status === 'checked_in')
        )
        .sort((a, b) => a.time.localeCompare(b.time)),
    [appointments, today]
  );

  const visible = todays.slice(0, MAX_VISIBLE);
  const hidden = todays.length - visible.length;
  const nextId = todays.find(a => a.status === 'confirmed' && a.time >= now)?.id;

  const summary =
    todays.length === 0
      ? 'Ninguém agendado para hoje.'
      : todays.length === 1
        ? '1 cliente agendado para hoje.'
        : `${todays.length} clientes agendados para hoje.`;

  return (
    <section
      aria-labelledby="today-appointments-title"
      className="rounded-2xl border border-border bg-surface p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="today-appointments-title" className="text-lg font-bold text-text-primary">
            Agenda de hoje
          </h2>
          <p className="mt-0.5 text-sm text-text-secondary">{summary}</p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-sm font-bold ${isOpen ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
            }`}
        >
          {isOpen ? 'Aberto agora' : 'Fechado agora'}
        </span>
      </div>

      {visible.length > 0 && (
        <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
          {visible.map(appt => {
            const isNext = appt.id === nextId;
            const serviceName = appt.serviceName ?? getServiceName(appt.serviceId, services);
            const staffName = showStaffName
              ? (appt.staffName ?? staff.find(s => s.id === appt.staffId)?.name)
              : undefined;
            return (
              <li
                key={appt.id}
                className={`flex items-center gap-3 p-3 ${isNext ? 'bg-selection' : ''}`}
              >
                <span className="flex w-16 shrink-0 items-center gap-1 text-base font-bold text-text-primary">
                  <Clock size={14} aria-hidden="true" className="text-text-muted" />
                  {appt.time}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold text-text-primary">
                    {appt.customerName}
                  </span>
                  <span className="block truncate text-sm text-text-secondary">
                    {serviceName}
                    {staffName ? ` com ${staffName}` : ''}
                  </span>
                </span>
                {appt.status === 'checked_in' ? (
                  <span className="shrink-0 text-sm font-bold text-success">Já chegou</span>
                ) : isNext ? (
                  <span className="shrink-0 text-sm font-bold text-accent">Próximo</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={onOpenAgenda}>
          <CalendarDays aria-hidden="true" />
          {todays.length === 0 ? 'Abrir a agenda' : 'Ver agenda completa'}
        </Button>
        {hidden > 0 && (
          <span className="text-sm text-text-secondary">
            e mais {hidden} {hidden === 1 ? 'cliente' : 'clientes'} hoje
          </span>
        )}
      </div>
    </section>
  );
}