import React, { useContext, useEffect, useState } from 'react';
import { ModalShell } from '../../components/patterns';
import { Button } from '../../components/ui/Button';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { BarbershopContext } from '../../contexts/BarbershopContext';
import { useScheduling } from '../../contexts/SchedulingContext';
import { schedulingApi } from '../../infra/schedulingApi';
import type { Appointment, StaffMember } from '../../types';
import { todayISO } from '../../utils/dateRanges';
import { getErrorMessage } from '../../utils/errorMessage';
import { calendarDateKey } from '../../utils/schedulingUtils';
import { buildWhatsAppUrl } from '../../utils/whatsappUtils';
import { staffForServices } from '../shop/areaFilter';

interface Props {
  appointment: Appointment;
  staff: StaffMember[];
  onClose: () => void;
  /** Chamado ao concluir, com o novo dia (YYYY-MM-DD). */
  onDone?: (date: string) => void;
}

const formatDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR');

export function AppointmentRescheduleDialog({ appointment, staff, onClose, onDone }: Props) {
  const { rescheduleAppointment } = useScheduling();
  const currentDate = calendarDateKey(appointment.date);
  const services = useContext(BarbershopContext)?.services;
  // Só quem atende a modalidade do serviço (no combo, as de todos os serviços).
  const bookedIds = appointment.comboServiceIds?.length ? appointment.comboServiceIds : [appointment.serviceId];
  const eligible = staffForServices(staff, bookedIds.map(id => services?.find(s => s.id === id)));
  const [date, setDate] = useState(currentDate < todayISO() ? todayISO() : currentDate);
  const [staffId, setStaffId] = useState(() => {
    const current = appointment.staffId ?? '';
    const blocked = staff.some(m => m.id === current) && !eligible.some(m => m.id === current);
    return blocked ? (eligible[0]?.id ?? '') : current;
  });
  const [time, setTime] = useState('');
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slotsError, setSlotsError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setSlots(null);
    setSlotsError('');
    setTime('');
    if (!date) return;
    schedulingApi
      .getRescheduleSlots(appointment.id, date, staffId || undefined)
      .then(result => {
        if (!active) return;
        // O horário atual, com o mesmo profissional, não é uma remarcação.
        const unchanged = date === currentDate && staffId === (appointment.staffId ?? '');
        const times = result.map(slot => slot.time).filter(t => !unchanged || t !== appointment.time);
        setSlots([...new Set(times)]);
      })
      .catch(err => {
        if (active) setSlotsError(getErrorMessage(err, 'Não foi possível carregar os horários.'));
      });
    return () => {
      active = false;
    };
  }, [appointment.id, appointment.staffId, appointment.time, currentDate, date, staffId, attempt]);

  const save = async () => {
    if (!time || saving) return;
    setSaving(true);
    setError('');
    try {
      await rescheduleAppointment(appointment.id, { date, time, staffId: staffId || undefined });
      setDone(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível remarcar. Escolha outro horário.'));
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    if (saving) return;
    if (done) onDone?.(date);
    onClose();
  };

  const whatsappUrl = buildWhatsAppUrl(appointment.whatsapp ?? '');
  const message = `Olá, ${appointment.customerName}! Seu horário foi remarcado para ${date ? formatDay(date) : ''} às ${time}.`;

  return (
    <ModalShell
      open
      title={done ? 'Horário remarcado' : 'Remarcar agendamento'}
      titleId="appointment-reschedule-title"
      loading={saving}
      onClose={close}
      footer={
        done ? (
          <Button className="flex-1" onClick={close}>Concluir</Button>
        ) : (
          <>
            <Button variant="ghost" className="flex-1" disabled={saving} onClick={close}>Voltar</Button>
            <Button className="flex-1" disabled={!time} loading={saving} onClick={() => void save()}>
              Confirmar novo horário
            </Button>
          </>
        )
      }
    >
      {done ? (
        <div className="mt-2 space-y-3">
          <p role="status" className="text-sm text-text-primary">
            {appointment.customerName} agora está marcado para {formatDay(date)} às {time}.
          </p>
          {whatsappUrl && (
            <>
              <p className="text-sm text-text-secondary">O cliente não é avisado automaticamente.</p>
              <a
                href={`${whatsappUrl}?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center text-sm font-bold text-accent"
              >
                Avisar pelo WhatsApp
              </a>
            </>
          )}
        </div>
      ) : (
        <div className="mt-2 space-y-4">
          <p className="text-sm text-text-secondary">
            {appointment.customerName}, hoje marcado para {formatDay(currentDate)} às {appointment.time}.
          </p>
          <Field label="Nova data">
            <input
              type="date"
              value={date}
              min={todayISO()}
              disabled={saving}
              onChange={event => setDate(event.target.value)}
              className={FIELD_CONTROL}
            />
          </Field>
          {staff.length > 1 && (
            <Field label="Profissional">
              <select
                value={staffId}
                disabled={saving}
                onChange={event => setStaffId(event.target.value)}
                className={FIELD_CONTROL}
              >
                {!appointment.staffId && <option value="">Qualquer profissional</option>}
                {eligible.map(member => (
                  <option key={member.id} value={member.id}>{member.name}</option>
                ))}
              </select>
            </Field>
          )}
          <div>
            <p className="mb-2 text-sm font-bold text-text-primary">Novo horário</p>
            {slotsError ? (
              <div role="alert" className="text-sm text-danger">
                {slotsError}{' '}
                <button type="button" className="min-h-11 font-bold underline" onClick={() => setAttempt(n => n + 1)}>
                  Tentar de novo
                </button>
              </div>
            ) : slots === null ? (
              <p className="text-sm text-text-secondary">{date ? 'Carregando horários…' : 'Escolha uma data.'}</p>
            ) : slots.length === 0 ? (
              <p className="text-sm text-text-secondary">Nenhum horário livre neste dia. Escolha outra data.</p>
            ) : (
              <div className="grid max-h-48 grid-cols-4 gap-2 overflow-y-auto">
                {slots.map(slot => (
                  <button
                    key={slot}
                    type="button"
                    aria-pressed={time === slot}
                    disabled={saving}
                    onClick={() => setTime(slot)}
                    className={`min-h-11 rounded-lg border text-sm ${
                      time === slot ? 'border-accent bg-selection font-bold text-accent' : 'border-border bg-bg text-text-primary'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            )}
          </div>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
      )}
    </ModalShell>
  );
}
