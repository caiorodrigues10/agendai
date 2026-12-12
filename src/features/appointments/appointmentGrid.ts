import type { Appointment, StaffMember } from '../../types';

export type AgendaView = 'salon' | 'professional';

interface GridInput {
  appointments: Appointment[];
  selectedDate: string;
  staff: StaffMember[];
  view: AgendaView;
  selectedStaffId: string;
}

function createColumn(id: string | null, label: string) {
  return { id, label, byTime: new Map<string, Appointment[]>() };
}

export function buildAppointmentGrid({
  appointments,
  selectedDate,
  staff,
  view,
  selectedStaffId,
}: GridInput) {
  const knownStaff = new Set(staff.map(member => member.id));
  const columns =
    view === 'professional'
      ? [createColumn(selectedStaffId === 'any' ? null : selectedStaffId, 'Horários')]
      : [
          ...staff.map(member => createColumn(member.id, member.name)),
          createColumn(null, 'Sem prof.'),
        ];
  const byStaff = new Map(columns.map(column => [column.id, column]));
  let appointmentCount = 0;

  for (const appointment of appointments) {
    if (appointment.date !== selectedDate || appointment.status === 'cancelled') continue;
    appointmentCount++;

    const { staffId, time } = appointment;
    // Um profissional selecionado ainda pode estar fora da lista durante o carregamento.
    const assigned = staffId && staffId !== 'any' && (knownStaff.has(staffId) || byStaff.has(staffId));
    const column = byStaff.get(assigned ? staffId : null);
    if (!column) continue;

    const slot = column.byTime.get(time);
    if (slot) slot.push(appointment);
    else column.byTime.set(time, [appointment]);
  }

  return { columns, appointmentCount };
}
