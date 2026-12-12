import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LuBot as Bot,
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
import { ImportDataShortcut } from '../dataImport';

type AgendaView = 'salon' | 'professional';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

interface AppointmentCalendarProps {
  appointments: Appointment[];
  services: Service[];
  staff: StaffMember[];
  settings: ShopSettings;
  currentUserId?: string;
  currentUserRole?: StaffMember['role'];
  occupancy: AvailabilitySlot[];
  /** Id do salão — habilita combos, cupom e cotação de preço no modal. */
  barbershopId?: string | null;
  onBook: (data: any) => Promise<void>;
  /** Cancela o agendamento (motivo opcional — vai no POST /appointments/:id/cancel). */
  onCancel: (id: string, reason?: string) => void | Promise<void>;
  onCheckIn: (appointment: Appointment) => void | Promise<void>;
  onNoShow: (id: string) => void | Promise<void>;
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
  barbershopId,
  onBook,
  onCancel,
  onCheckIn,
  onNoShow,
  onDateChange,
  openBookingFromShortcut,
  onCloseBookingShortcut,
}) => {
  const [selectedDate, setSelectedDate] = useState(() => formatDateISO(new Date()));
  const [hasChosenDate, setHasChosenDate] = useState(false);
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

  const [showCalendar, setShowCalendar] = useState(false);
  const calendarRef = useRef<HTMLDivElement>(null);
  const today = useMemo(() => new Date(), []);
  const [calendarMonth, setCalendarMonth] = useState(() => today.getMonth());
  const [calendarYear, setCalendarYear] = useState(() => today.getFullYear());

  const onDateChangeRef = useRef(onDateChange);
  onDateChangeRef.current = onDateChange;

  const initialDateRef = useRef(selectedDate);

  useEffect(() => {
    if (currentUserRole !== 'EMPLOYEE' && !hasMultipleStaff && view !== 'salon') {
      setView('salon');
    }
  }, [hasMultipleStaff, view, currentUserRole]);

  useEffect(() => {
    if (selectedDate === initialDateRef.current) return;
    onDateChangeRef.current?.(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (staffDropdownRef.current && !staffDropdownRef.current.contains(e.target as Node)) {
        setShowStaffDropdown(false);
      }
      if (calendarRef.current && !calendarRef.current.contains(e.target as Node)) {
        setShowCalendar(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const dateObj = useMemo(() => new Date(selectedDate + 'T12:00:00'), [selectedDate]);
  // Madrugada herdada de ontem (expediente que passa da meia-noite) + expediente de hoje.
  const timeSlots = useMemo(
    () => getDayTimeSlots(dateObj, settings.schedule),
    [dateObj, settings.schedule]
  );
  const isClosed = timeSlots.length === 0;

  const dayAppointments = useMemo(() => {
    return appointments
      .filter(a => a.date === selectedDate && a.status !== 'cancelled')
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [appointments, selectedDate]);

  const columns = useMemo(() => {
    if (view === 'professional') {
      const id = selectedStaffId === 'any' ? null : selectedStaffId;
      return [{ id, label: 'Horários' }];
    }
    const cols = staff.map(s => ({ id: s.id, label: s.name }));
    cols.push({ id: null as unknown as string, label: 'Sem prof.' });
    return cols;
  }, [view, selectedStaffId, staff]);

  const getAppointmentsForColumn = (columnId: string | null) => {
    const knownStaff = new Set(staff.map(member => member.id));
    return dayAppointments.filter(a => {
      const apptStaff = a.staffId === 'any' ? null : a.staffId;
      const unassigned = !apptStaff || apptStaff === 'any' || !knownStaff.has(apptStaff);
      if (view === 'professional') {
        const filterId = selectedStaffId === 'any' ? null : selectedStaffId;
        return apptStaff === filterId || (filterId === null && unassigned);
      }
      if (columnId === null) return unassigned;
      return apptStaff === columnId;
    });
  };

  const navigateDate = (delta: number) => {
    setSelectedDate(formatDateISO(addDays(dateObj, delta)));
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

  const calendarDays = useMemo(() => {
    const daysInMonth = getDaysInMonth(calendarYear, calendarMonth);
    const firstDay = getFirstDayOfMonth(calendarYear, calendarMonth);
    const days: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let d = 1; d <= daysInMonth; d++) days.push(d);
    return days;
  }, [calendarYear, calendarMonth]);

  const navigateCalendarMonth = (delta: number) => {
    const newDate = new Date(calendarYear, calendarMonth + delta, 1);
    setCalendarMonth(newDate.getMonth());
    setCalendarYear(newDate.getFullYear());
  };

  const selectCalendarDay = (day: number) => {
    const iso = formatDateISO(new Date(calendarYear, calendarMonth, day));
    setSelectedDate(iso);
    setShowCalendar(false);
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-text-primary flex items-center gap-2">
          <CalendarDays className="text-text-secondary" size={20} />
          Agenda
        </h3>
        <Button variant="primary" size="sm" onClick={() => setShowBooking(true)}>
          <Plus size={16} /> Novo
        </Button>
      </div>

      <section className="rounded-2xl border border-border bg-surface p-4 sm:p-6" aria-label="Escolha o dia da agenda">
        <h4 className="mb-1 text-base font-bold text-text-primary">Calendário</h4>
        <p className="mb-5 text-sm text-text-secondary">
          {hasChosenDate ? 'Selecione outro dia para ver os agendamentos.' : 'Escolha um dia para ver os agendamentos.'}
        </p>
        <div className="flex justify-center">
          <ThemedCalendar
            value={selectedDate}
            onChange={date => {
              if (date === selectedDate) onDateChangeRef.current?.(date);
              setSelectedDate(date);
              setHasChosenDate(true);
            }}
          />
        </div>
      </section>

      {hasChosenDate && <>

        {hasMultipleStaff && (
          <div className="flex bg-surface p-1 rounded-xl border border-border">
            <button
              onClick={() => setView('salon')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all ${view === 'salon' ? 'bg-surface-2 text-text-primary' : 'text-text-muted'
                }`}
            >
              <Users size={14} /> Salão
            </button>
            <button
              onClick={() => setView('professional')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all ${view === 'professional' ? 'bg-surface-2 text-text-primary' : 'text-text-muted'
                }`}
            >
              <User size={14} /> Profissional
            </button>
          </div>
        )}

        {view === 'professional' && (
          <div ref={staffDropdownRef} className="relative">
            <button
              onClick={() => setShowStaffDropdown(!showStaffDropdown)}
              className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 text-text-primary text-sm flex items-center justify-between hover:border-accent/50 transition-colors"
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
                    className={`w-full px-4 py-2.5 text-sm text-left flex items-center gap-2 transition-colors ${selectedStaffId === 'any'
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
                    className={`w-full px-4 py-2.5 text-sm text-left flex items-center gap-2 transition-colors ${selectedStaffId === s.id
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

        <div className="relative" ref={calendarRef}>
          <div className="flex items-center justify-between bg-surface border border-border rounded-xl p-3">
            <button
              type="button"
              aria-label="Dia anterior"
              onClick={() => navigateDate(-1)}
              className="min-h-11 min-w-11 p-2 text-text-secondary hover:text-text-primary hover:bg-surface-2 rounded-lg transition-colors"
            >
              <ChevronLeft size={20} />
            </button>
            <div className="text-center">
              <button
                onClick={() => setSelectedDate(formatDateISO(new Date()))}
                className="text-xs text-accent font-bold hover:underline mb-0.5"
              >
                {selectedDate === formatDateISO(new Date()) ? 'Hoje' : 'Voltar para hoje'}
              </button>
              <button
                onClick={() => {
                  setCalendarMonth(dateObj.getMonth());
                  setCalendarYear(dateObj.getFullYear());
                  setShowCalendar(!showCalendar);
                }}
                className="text-sm font-bold text-text-primary capitalize flex items-center gap-1 mx-auto hover:text-accent transition-colors"
              >
                <CalendarDays size={14} className="text-text-secondary" />
                {dateLabel}
              </button>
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

          {showCalendar && (
            <div className="absolute z-30 left-1/2 -translate-x-1/2 mt-2 w-72 bg-surface border border-border rounded-xl shadow-2xl p-3 animate-fade-in">
              <div className="flex items-center justify-between mb-3">
                <button
                  type="button"
                  aria-label="Mês anterior"
                  onClick={() => navigateCalendarMonth(-1)}
                  className="min-h-11 min-w-11 p-1.5 text-text-secondary hover:text-text-primary hover:bg-surface-2 rounded-lg transition-colors"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="text-sm font-bold text-text-primary">
                  {MONTH_NAMES[calendarMonth]} {calendarYear}
                </span>
                <button
                  type="button"
                  aria-label="Próximo mês"
                  onClick={() => navigateCalendarMonth(1)}
                  className="min-h-11 min-w-11 p-1.5 text-text-secondary hover:text-text-primary hover:bg-surface-2 rounded-lg transition-colors"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-0.5 mb-1">
                {WEEKDAYS.map(d => (
                  <div key={d} className="text-2xs font-bold text-text-muted text-center py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-0.5">
                {calendarDays.map((day, i) => {
                  if (day === null) return <div key={`empty-${i}`} />;
                  const iso = formatDateISO(new Date(calendarYear, calendarMonth, day));
                  const isSelected = iso === selectedDate;
                  const isToday = iso === formatDateISO(new Date());
                  return (
                    <button
                      key={day}
                      onClick={() => selectCalendarDay(day)}
                      className={`aspect-square text-xs font-medium rounded-lg flex items-center justify-center transition-all ${isSelected
                          ? 'bg-accent text-accent-fg font-bold'
                          : isToday
                            ? 'bg-accent/10 text-accent font-bold'
                            : 'text-text-primary hover:bg-surface-2'
                        }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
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

            <div className="max-h-[420px] overflow-y-auto">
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
                    const colAppts = getAppointmentsForColumn(col.id).filter(a => a.time === slot);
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

        {dayAppointments.length === 0 && !isClosed && (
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
                <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent">
                  <Bot size={10} /> via WhatsApp
                </p>
              )}
              {selectedAppt.reservedProducts && selectedAppt.reservedProducts.length > 0 && (
                <div className="rounded-xl border border-border bg-bg p-3">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-text-muted">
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
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setActionError('');
                    setConfirmAction('checkin');
                  }}
                  className="flex-1 py-2.5 bg-accent/10 hover:bg-accent/20 text-accent border border-accent/30 rounded-xl text-xs font-bold flex items-center justify-center gap-1"
                >
                  <CheckCircle size={14} /> Check-in
                </button>
                <button
                  aria-label="Cancelar agendamento"
                  onClick={() => {
                    setActionError('');
                    setConfirmAction('cancel');
                  }}
                  className="px-4 py-2.5 bg-danger/10 hover:bg-danger/20 text-danger border border-danger/30 rounded-xl text-xs font-bold"
                >
                  <Trash2 size={14} />
                </button>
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