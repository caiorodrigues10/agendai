import type { AppointmentFormData } from '../../schemas';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LuBot as Bot,
  LuCalendarClock as CalendarClock,
  LuCalendarDays as CalendarDays,
  LuCircleCheck as CheckCircle,
  LuChevronDown as ChevronDown,
  LuChevronLeft as ChevronLeft,
  LuChevronRight as ChevronRight,
  LuImage as ImageIcon,
  LuPhone as Phone,
  LuPlus as Plus,
  LuTrash2 as Trash2,
  LuUser as User,
  LuUsers as Users,
  LuUserX as UserX,
} from 'react-icons/lu';
import { ModalShell } from '../../components/patterns';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ThemedCalendar } from '../../components/ui/ThemedCalendar';
import { Appointment, Service, ShopSettings, StaffMember } from '../../types';
import { getErrorMessage } from '../../utils/errorMessage';
import {
  addDays,
  AvailabilitySlot,
  formatDateISO,
  getDayTimeSlots,
  getServiceDuration,
  getServiceName,
  getStaffName,
} from '../../utils/schedulingUtils';
import { AppointmentBookingModal } from './AppointmentBookingModal';
import { AppointmentCancelDialog } from './AppointmentCancelDialog';
import { AppointmentReferenceGallery } from './AppointmentReferenceGallery';
import { AppointmentRescheduleDialog } from './AppointmentRescheduleDialog';
import { buildAppointmentGrid, type AgendaView } from './appointmentGrid';
import { ImportDataShortcut } from '../dataImport';

function localDate(iso: string) {
  return new Date(iso + 'T12:00:00');
}

interface AppointmentCalendarProps {
  appointments: Appointment[];
  services: Service[];
  staff: StaffMember[];
  settings: ShopSettings;
  currentUserId?: string;
  currentUserRole?: StaffMember['role'];
  occupancy: AvailabilitySlot[];
  /** Exibe a ação "Remarcar" (exige permissão de gerenciar agendamentos). */
  canReschedule?: boolean;
  /** Id do salão — habilita combos, cupom e cotação de preço no modal. */
  barbershopId?: string | null;
  onBook: (data: AppointmentFormData) => Promise<void>;
  /** Cancela o agendamento (motivo opcional — vai no POST /appointments/:id/cancel). */
  onCancel: (id: string, reason?: string) => void | Promise<void>;
  onCheckIn: (appointment: Appointment) => void | Promise<void>;
  onNoShow: (id: string) => void | Promise<void>;
  /** Dia local validado pelo painel ao abrir a agenda por link. */
  initialDate?: string;
  onDateChange?: (date: string) => void;
  openBookingFromShortcut?: boolean;
  onCloseBookingShortcut?: () => void;
}

export const AppointmentCalendar: React.FC<AppointmentCalendarProps> = ({
  appointments,
  services,
  staff,
  settings,
  currentUserId,
  currentUserRole,
  occupancy,
  canReschedule,
  barbershopId,
  onBook,
  onCancel,
  onCheckIn,
  onNoShow,
  initialDate,
  onDateChange,
  openBookingFromShortcut,
  onCloseBookingShortcut,
}) => {
  const [chosenDate, setChosenDate] = useState(initialDate);
  const selectedDate = chosenDate ?? formatDateISO(new Date());
  const [calendarMonth, setCalendarMonth] = useState(() => localDate(selectedDate));
  const calendarRef = useRef<HTMLElement>(null);
  const initialRequestSent = useRef(false);

  useEffect(() => {
    if (!initialDate || !onDateChange || initialRequestSent.current) return;
    initialRequestSent.current = true;
    onDateChange(initialDate);
  }, [initialDate, onDateChange]);

  // U03: a data inicial é a URL do painel. Mudança externa (link, voltar,
  // recarga) reaplica o dia escolhido sem remontar o componente — assim os
  // filtros (visão/profissional) sobrevivem à troca de dia. No painel, quem
  // carrega os dados a partir da URL é o efeito do painel (uma vez por
  // troca); a carga inicial disparada acima é absorvida por essa guarda.
  const syncedInitialDateRef = useRef(initialDate);
  useEffect(() => {
    if (syncedInitialDateRef.current === initialDate) return;
    syncedInitialDateRef.current = initialDate;
    setChosenDate(initialDate);
    if (initialDate) setCalendarMonth(localDate(initialDate));
  }, [initialDate]);

  const chooseDate = (date: string) => {
    setChosenDate(date);
    setCalendarMonth(localDate(date));
    onDateChange?.(date);
  };

  const hasMultipleStaff = staff.length > 1;
  const [view, setView] = useState<AgendaView>(
    currentUserRole === 'EMPLOYEE' ? 'professional' : 'salon'
  );
  const [selectedStaffId, setSelectedStaffId] = useState<string>(
    currentUserRole === 'EMPLOYEE' && currentUserId
      ? currentUserId
      : hasMultipleStaff
        ? 'any'
        : (staff[0]?.id ?? 'any')
  );
  const [showBooking, setShowBooking] = useState(false);
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
  const [confirmAction, setConfirmAction] = useState<'checkin' | 'cancel' | 'noshow' | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const confirmAppointmentAction = async () => {
    if (!selectedAppt || !confirmAction || actionLoading) return;
    setActionLoading(true);
    setActionError('');
    try {
      if (confirmAction === 'checkin') await onCheckIn(selectedAppt);
      else if (confirmAction === 'cancel') await onCancel(selectedAppt.id);
      else await onNoShow(selectedAppt.id);
      setSelectedAppt(null);
      setConfirmAction(null);
    } catch (error) {
      setActionError(getErrorMessage(error, 'Não foi possível concluir. Tente novamente.'));
    } finally {
      setActionLoading(false);
    }
  };

  /** Cancelamento pelo painel: motivo opcional + aviso sobre o WhatsApp. */
  const confirmAppointmentCancellation = async (reason: string) => {
    if (!selectedAppt || actionLoading) return;
    setActionLoading(true);
    setActionError('');
    try {
      await onCancel(selectedAppt.id, reason);
      setSelectedAppt(null);
      setConfirmAction(null);
    } catch (error) {
      setActionError(getErrorMessage(error, 'Não foi possível cancelar o agendamento. Tente novamente.'));
    } finally {
      setActionLoading(false);
    }
  };

  const [showStaffDropdown, setShowStaffDropdown] = useState(false);
  const staffDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (currentUserRole !== 'EMPLOYEE' && !hasMultipleStaff && view !== 'salon') {
      setView('salon');
    }
  }, [hasMultipleStaff, view, currentUserRole]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (staffDropdownRef.current && !staffDropdownRef.current.contains(e.target as Node)) {
        setShowStaffDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const dateObj = useMemo(() => localDate(selectedDate), [selectedDate]);
  // A madrugada pode pertencer ao expediente iniciado no dia anterior.
  const timeSlots = useMemo(
    () => getDayTimeSlots(dateObj, settings.schedule),
    [dateObj, settings.schedule]
  );
  const isClosed = timeSlots.length === 0;

  const { columns, appointmentCount } = useMemo(
    () => buildAppointmentGrid({ appointments, selectedDate, staff, view, selectedStaffId }),
    [appointments, selectedDate, staff, view, selectedStaffId]
  );
  const timeGridRef = useRef<HTMLDivElement>(null);
  const revealedAppointment = useRef<string | null>(null);

  useEffect(() => {
    revealedAppointment.current = null;
  }, [selectedDate]);

  useEffect(() => {
    if (!chosenDate || appointmentCount !== 1) return;
    const grid = timeGridRef.current;
    const card = grid?.querySelector<HTMLElement>('[data-appointment-id]');
    if (!grid || !card || grid.clientHeight === 0) return;

    const key = `${selectedDate}:${card.dataset.appointmentId}`;
    if (revealedAppointment.current === key) return;
    revealedAppointment.current = key;

    const viewport = grid.getBoundingClientRect();
    const bounds = card.getBoundingClientRect();
    if (bounds.top < viewport.top || bounds.bottom > viewport.bottom) {
      grid.scrollTop += bounds.top - viewport.top - 12;
    }
  }, [appointmentCount, chosenDate, columns, selectedDate, timeSlots]);

  const navigateDate = (delta: number) => {
    chooseDate(formatDateISO(addDays(dateObj, delta)));
  };

  const dateLabel = dateObj.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const selectedStaffName = useMemo(() => {
    if (selectedStaffId === 'any') return 'Qualquer profissional';
    return staff.find(s => s.id === selectedStaffId)?.name ?? 'Profissional';
  }, [selectedStaffId, staff]);

  return (
    <div className="flex flex-col gap-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-text-primary flex items-center gap-2">
          <CalendarDays className="text-text-secondary" size={20} />
          Agenda
        </h3>
        <Button variant="primary" size="sm" onClick={() => setShowBooking(true)}>
          <Plus size={16} /> Novo
        </Button>
      </div>

      <section
        ref={calendarRef}
        tabIndex={-1}
        className={`scroll-mt-24 rounded-2xl border border-border bg-surface p-4 sm:p-6 ${chosenDate ? 'order-last' : ''}`}
        aria-label="Escolha o dia da agenda"
      >
        <div className="mb-1 flex items-center justify-between gap-3">
          <h4 className="text-base font-bold text-text-primary">{chosenDate ? 'Ver outro dia' : 'Calendário'}</h4>
          {!chosenDate && (
            <button
              type="button"
              onClick={() => chooseDate(formatDateISO(new Date()))}
              className="min-h-11 shrink-0 rounded-full border border-border-strong px-4 text-sm font-bold text-text-primary transition-colors hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
            >
              Hoje
            </button>
          )}
        </div>
        <p className="mb-5 text-sm text-text-secondary">
          {chosenDate ? 'Toque em uma data para ver os agendamentos daquele dia.' : 'Escolha um dia para ver os agendamentos.'}
        </p>
        <ThemedCalendar
          value={selectedDate}
          month={calendarMonth}
          onMonthChange={setCalendarMonth}
          onChange={chooseDate}
        />
      </section>

      {chosenDate && <>

      {hasMultipleStaff && (
        <div role="group" aria-label="Como ver a agenda" className="flex bg-surface p-1 rounded-xl border border-border">
          <button
            type="button"
            aria-pressed={view === 'salon'}
            onClick={() => setView('salon')}
            className={`flex-1 min-h-11 py-2 text-sm font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              view === 'salon' ? 'bg-surface-2 text-text-primary' : 'text-text-secondary'
            }`}
          >
            <Users size={16} aria-hidden="true" /> Todos
          </button>
          <button
            type="button"
            aria-pressed={view === 'professional'}
            onClick={() => setView('professional')}
            className={`flex-1 min-h-11 py-2 text-sm font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              view === 'professional' ? 'bg-surface-2 text-text-primary' : 'text-text-secondary'
            }`}
          >
            <User size={16} aria-hidden="true" /> Por profissional
          </button>
        </div>
      )}

      {view === 'professional' && (
        <div ref={staffDropdownRef} className="relative">
          <button
            onClick={() => setShowStaffDropdown(!showStaffDropdown)}
            className="w-full min-h-11 bg-surface border border-border rounded-xl px-4 py-2.5 text-text-primary text-sm flex items-center justify-between hover:border-accent/50 transition-colors"
          >
            <span className="flex items-center gap-2">
              <User size={14} className="text-text-muted" />
              {selectedStaffName}
            </span>
            <ChevronDown
              size={16}
              className={`text-text-muted transition-transform ${showStaffDropdown ? 'rotate-180' : ''}`}
            />
          </button>

          {showStaffDropdown && (
            <div className="absolute z-30 w-full mt-1 bg-surface border border-border rounded-xl shadow-2xl overflow-hidden animate-fade-in">
              {currentUserRole !== 'EMPLOYEE' && (
                <button
                  onClick={() => {
                    setSelectedStaffId('any');
                    setShowStaffDropdown(false);
                  }}
                  className={`w-full min-h-11 px-4 py-2.5 text-sm text-left flex items-center gap-2 transition-colors ${
                    selectedStaffId === 'any'
                      ? 'bg-accent/10 text-accent'
                      : 'text-text-primary hover:bg-surface-2'
                  }`}
                >
                  <Users
                    size={14}
                    className={selectedStaffId === 'any' ? 'text-accent' : 'text-text-muted'}
                  />
                  Qualquer profissional
                  {selectedStaffId === 'any' && (
                    <CheckCircle size={14} className="ml-auto text-accent" />
                  )}
                </button>
              )}
              {currentUserRole !== 'EMPLOYEE' && <div className="h-px bg-border" />}
              {staff.map(s => (
                <button
                  key={s.id}
                  onClick={() => {
                    setSelectedStaffId(s.id);
                    setShowStaffDropdown(false);
                  }}
                  className={`w-full min-h-11 px-4 py-2.5 text-sm text-left flex items-center gap-2 transition-colors ${
                    selectedStaffId === s.id
                      ? 'bg-accent/10 text-accent'
                      : 'text-text-primary hover:bg-surface-2'
                  }`}
                >
                  <Avatar src={s.avatarUrl} name={s.name} size="xxs" />
                  {s.name}
                  {selectedStaffId === s.id && (
                    <CheckCircle size={14} className="ml-auto text-accent" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {view === 'professional' && hasMultipleStaff && (
        <p className="text-2xs text-text-secondary text-center -mt-2">
          Visão por profissional
        </p>
      )}

      <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-3">
        <button
          type="button"
          aria-label="Dia anterior"
          onClick={() => navigateDate(-1)}
          className="min-h-11 min-w-11 p-2 text-text-secondary hover:text-text-primary hover:bg-surface-2 rounded-lg transition-colors"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="text-center">
          <p className="text-sm font-bold text-text-primary capitalize">{dateLabel}</p>
          <div className="flex flex-wrap items-center justify-center gap-x-3">
            <button
              type="button"
              onClick={() => chooseDate(formatDateISO(new Date()))}
              className="min-h-11 text-sm font-bold text-accent hover:underline"
            >
              {selectedDate === formatDateISO(new Date()) ? 'Hoje' : 'Voltar para hoje'}
            </button>
            <button
              type="button"
              onClick={() => {
                setCalendarMonth(dateObj);
                calendarRef.current?.focus();
                calendarRef.current?.scrollIntoView?.({ block: 'start' });
              }}
              className="flex min-h-11 items-center gap-1 text-sm font-bold text-text-secondary hover:text-accent"
            >
              <CalendarDays size={14} aria-hidden="true" />
              Trocar dia
            </button>
          </div>
        </div>
        <button
          type="button"
          aria-label="Próximo dia"
          onClick={() => navigateDate(1)}
          className="min-h-11 min-w-11 p-2 text-text-secondary hover:text-text-primary hover:bg-surface-2 rounded-lg transition-colors"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {isClosed ? (
        <div className="text-center py-12 bg-surface rounded-xl border border-border border-dashed">
          <p className="text-text-muted">Salão fechado neste dia.</p>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div
            className="grid border-b border-border"
            style={{ gridTemplateColumns: `3.5rem repeat(${columns.length}, 1fr)` }}
          >
            <div className="p-2 text-2xs text-text-muted font-bold border-r border-border" />
            {columns.map(col => (
              <div
                key={String(col.id)}
                className="p-2 text-2xs text-text-secondary font-bold text-center border-r border-border last:border-r-0 truncate"
              >
                {col.label}
              </div>
            ))}
          </div>

          <div ref={timeGridRef} className="max-h-[420px] overflow-y-auto">
            {timeSlots.map(slot => (
              <div
                key={slot}
                className="grid border-b border-border/50 min-h-[2.75rem]"
                style={{ gridTemplateColumns: `3.5rem repeat(${columns.length}, 1fr)` }}
              >
                <div className="p-1.5 text-2xs text-text-muted font-mono border-r border-border flex items-start pt-2">
                  {slot}
                </div>
                {columns.map(col => {
                  const colAppts = col.byTime.get(slot) ?? [];
                  return (
                    <div
                      key={String(col.id) + slot}
                      className="p-0.5 border-r border-border/50 last:border-r-0 relative min-h-[2.75rem]"
                    >
                      {colAppts.map(appt => {
                        const duration =
                          appt.serviceDurationMinutes ??
                          getServiceDuration(appt.serviceId, services);
                        const rows = Math.max(1, Math.ceil(duration / 30));
                        return (
                          <button
                            key={appt.id}
                            data-appointment-id={appt.id}
                            onClick={() => setSelectedAppt(appt)}
                            className="absolute inset-x-0.5 top-0.5 bg-selection border border-accent/30 rounded-lg p-1.5 text-left hover:bg-accent/10 transition-colors z-10 overflow-hidden"
                            style={{ minHeight: `${rows * 2.5}rem` }}
                          >
                            <p className="text-2xs font-bold text-text-primary truncate">
                              {appt.customerName}
                            </p>
                            <p className="text-2xs text-text-secondary truncate">
                              {appt.serviceName ?? getServiceName(appt.serviceId, services)}
                            </p>
                            {appt.source === 'WHATSAPP_OWNER_BOT' && (
                              <span
                                className="mt-0.5 inline-flex items-center gap-0.5 rounded-full bg-accent/15 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-accent"
                                title="Criado pelo assistente no WhatsApp"
                              >
                                <Bot size={8} /> via WhatsApp
                              </span>
                            )}
                            {(appt.referenceImagesCount ?? 0) > 0 && (
                              <span
                                className="mt-0.5 inline-flex items-center gap-0.5 rounded-full border border-border-strong bg-surface/80 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-text-secondary"
                                title={`${appt.referenceImagesCount} imagem(ns) de referência`}
                                data-testid="appointment-reference-indicator"
                              >
                                <ImageIcon size={8} /> {appt.referenceImagesCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {appointmentCount === 0 && !isClosed && (
        <div className="py-2 text-center">
          <p className="text-sm text-text-muted">Nenhum agendamento para este dia.</p>
          {appointments.length === 0 ? (
            <div className="mt-3 flex flex-col items-center gap-2">
              <p className="text-xs text-text-muted">
                Se você já tem uma agenda cadastrada, traga tudo de uma vez.
              </p>
              <ImportDataShortcut label="Importar agenda de uma planilha" />
            </div>
          ) : null}
        </div>
      )}
      </>}

      {selectedAppt && (
        <ModalShell
          open
          titleId="appointment-detail-title"
          title={selectedAppt.customerName}
          onClose={() => setSelectedAppt(null)}
          body={
            <div className="space-y-4">
              <p className="text-sm text-accent">
                {getServiceName(selectedAppt.serviceId, services)}
              </p>
              <p className="text-xs text-text-muted mt-1">
                {selectedAppt.time} • {getStaffName(selectedAppt.staffId, staff)}
              </p>
              <p className="text-xs text-text-muted flex items-center gap-1 mt-1">
                <Phone size={10} /> {selectedAppt.whatsapp}
              </p>
              {selectedAppt.source === 'WHATSAPP_OWNER_BOT' && (
                <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-accent">
                  <Bot size={10} /> via WhatsApp
                </p>
              )}
              {selectedAppt.reservedProducts && selectedAppt.reservedProducts.length > 0 && (
                <div className="rounded-xl border border-border bg-bg p-3">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    Produtos reservados
                  </p>
                  <div className="space-y-2">
                    {selectedAppt.reservedProducts.map(item => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="font-medium text-text-primary">{item.productName}</span>
                        <span className="shrink-0 text-text-secondary">
                          {item.quantity}x R$ {item.unitPrice.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* Imagens de referência — só o dono/staff do salão vê.
                  Sem imagens e com o recurso desligado, nem monta a galeria
                  (nenhuma chamada de rede). */}
              {(settings.referenceImages?.enabled ||
                (selectedAppt.referenceImagesCount ?? 0) > 0) && (
                <AppointmentReferenceGallery
                  appointmentId={selectedAppt.id}
                  canDelete={currentUserRole === 'OWNER' || currentUserRole === 'MASTER_ADMIN'}
                  label={settings.referenceImages?.label ?? 'Imagens de referência'}
                />
              )}
              {canReschedule && selectedAppt.status === 'confirmed' && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full py-2.5"
                  onClick={() => {
                    setRescheduling(selectedAppt);
                    setSelectedAppt(null);
                  }}
                >
                  <CalendarClock size={14} /> Remarcar
                </Button>
              )}
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button className="flex-1" onClick={() => {
                  setActionError('');
                  setConfirmAction('checkin');
                }}>
                  <CheckCircle size={16} aria-hidden="true" /> Check-in
                </Button>
                <Button variant="ghost" className="text-danger hover:bg-danger/10 hover:text-danger"
                  aria-label="Cancelar agendamento" onClick={() => {
                    setActionError('');
                    setConfirmAction('cancel');
                  }}>
                  <Trash2 size={16} aria-hidden="true" /> Cancelar
                </Button>
              </div>
              {selectedAppt.status === 'confirmed' && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full py-2.5"
                  onClick={() => {
                    setActionError('');
                    setConfirmAction('noshow');
                  }}
                >
                  <UserX size={14} /> Não compareceu
                </Button>
              )}
            </div>
          }
        />
      )}

      {rescheduling && (
        <AppointmentRescheduleDialog
          appointment={rescheduling}
          staff={staff}
          onClose={() => setRescheduling(null)}
          onDone={chooseDate}
        />
      )}

      {(showBooking || openBookingFromShortcut) && (
        <AppointmentBookingModal
          services={services}
          staff={staff}
          settings={settings}
          occupancy={occupancy}
          barbershopId={barbershopId}
          defaultDate={selectedDate}
          defaultStaffId={view === 'professional' ? selectedStaffId : undefined}
          onBook={onBook}
          onClose={() => {
            setShowBooking(false);
            if (openBookingFromShortcut) onCloseBookingShortcut?.();
          }}
        />
      )}

      <AppointmentCancelDialog
        open={confirmAction === 'cancel'}
        appointment={selectedAppt}
        barbershopId={barbershopId}
        loading={actionLoading}
        error={actionError}
        onConfirm={confirmAppointmentCancellation}
        onCancel={() => {
          setConfirmAction(null);
          setActionError('');
        }}
      />

      <ConfirmDialog
        open={confirmAction === 'checkin' || confirmAction === 'noshow'}
        title={confirmAction === 'checkin' ? 'Check-in' : 'Não compareceu'}
        message={
          actionError ||
          (confirmAction === 'checkin'
            ? 'Mover para a fila de espera?'
            : 'Marcar este cliente como não compareceu?')
        }
        confirmLabel={confirmAction === 'checkin' ? 'Check-in' : 'Marcar'}
        variant="default"
        loading={actionLoading}
        onConfirm={() => void confirmAppointmentAction()}
        onCancel={() => {
          setConfirmAction(null);
          setActionError('');
        }}
      />
    </div>
  );
};
