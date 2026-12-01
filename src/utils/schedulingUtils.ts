import { Appointment, Service, ShopSettings, StaffMember, DaySchedule } from '../types';

export interface AvailabilitySlot {
  time: string;
  staffId: string | null;
  durationMinutes: number;
}

const DAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const DEFAULT_SCHEDULE: DaySchedule[] = DAY_NAMES.map(dayName => ({
  dayName,
  isOpen: dayName !== 'Domingo',
  openTime: '09:00',
  closeTime: '18:00',
}));

export function mapScheduleFromApi(
  items?: { dayOfWeek: number; isOpen: boolean; openTime: string; closeTime: string }[] | null
): DaySchedule[] {
  if (!items?.length) return DEFAULT_SCHEDULE;

  return DEFAULT_SCHEDULE.map((day, index) => {
    const item = items.find(entry => entry.dayOfWeek === index);
    if (!item) return day;
    return {
      dayName: DAY_NAMES[index],
      isOpen: item.isOpen,
      openTime: item.openTime,
      closeTime: item.closeTime,
    };
  });
}

export function mapScheduleToApi(
  schedule: DaySchedule[]
): { dayOfWeek: number; isOpen: boolean; openTime: string; closeTime: string }[] {
  return schedule.map((day, index) => ({
    dayOfWeek: index,
    isOpen: day.isOpen,
    openTime: day.openTime,
    closeTime: day.closeTime,
  }));
}

export function mapStaffFromApi(raw: Record<string, unknown>): StaffMember {
  const roleRaw = String(raw.role ?? 'EMPLOYEE').toUpperCase();
  const role: StaffMember['role'] =
    roleRaw === 'MASTER_ADMIN' || roleRaw === 'OWNER' || roleRaw === 'EMPLOYEE'
      ? roleRaw
      : 'EMPLOYEE';

  const perms = Array.isArray(raw.permissions) ? raw.permissions.map(String) : [];

  return {
    id: String(raw.id),
    name: String(raw.name),
    email: String(raw.email),
    role,
    barbershopId: raw.barbershopId ? String(raw.barbershopId) : undefined,
    avatarUrl: raw.avatarUrl ? String(raw.avatarUrl) : null,
    permissions: perms as any,
  };
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function generateTimeSlots(openTime?: string, closeTime?: string, interval = 30): string[] {
  if (!openTime || !closeTime) return [];
  const slots: string[] = [];
  let [currHour, currMinute] = openTime.split(':').map(Number);
  const [closeHour, closeMinute] = closeTime.split(':').map(Number);

  while (currHour < closeHour || (currHour === closeHour && currMinute < closeMinute)) {
    slots.push(`${currHour.toString().padStart(2, '0')}:${currMinute.toString().padStart(2, '0')}`);
    currMinute += interval;
    if (currMinute >= 60) {
      currHour += 1;
      currMinute -= 60;
    }
  }
  return slots;
}

export function getDaySchedule(
  date: Date,
  schedule?: ShopSettings['schedule'] | null
): DaySchedule {
  const safeSchedule = schedule?.length ? schedule : DEFAULT_SCHEDULE;
  const dayOfWeek = date.getDay();
  return safeSchedule[dayOfWeek] ?? DEFAULT_SCHEDULE[dayOfWeek];
}

export function isShopDayClosed(date: Date, settings?: ShopSettings | null): boolean {
  return !getDaySchedule(date, settings?.schedule).isOpen;
}

export function isSlotAvailable(
  time: string,
  staffId: string | null | undefined,
  occupancy: AvailabilitySlot[],
  staffCount: number
): boolean {
  const occupied = Array.isArray(occupancy) ? occupancy : [];
  if (staffCount <= 0) return false;
  const chairs = staffCount;

  const slotStart = timeToMinutes(time);

  const conflicts = occupied.filter(slot => {
    const occupiedStart = timeToMinutes(slot.time);
    const occupiedEnd = occupiedStart + slot.durationMinutes;
    const checkEnd = slotStart + 30;
    const overlaps = slotStart < occupiedEnd && occupiedStart < checkEnd;
    if (!overlaps) return false;

    if (staffId && staffId !== 'any') {
      return !slot.staffId || slot.staffId === staffId;
    }
    return true;
  });

  if (staffId && staffId !== 'any') {
    return conflicts.length === 0;
  }

  const busyAtTime = occupied.filter(slot => {
    const occupiedStart = timeToMinutes(slot.time);
    const occupiedEnd = occupiedStart + slot.durationMinutes;
    return slotStart < occupiedEnd && occupiedStart < slotStart + 30;
  }).length;

  return busyAtTime < chairs;
}

export function getServiceDuration(serviceId: string, services: Service[]): number {
  return services.find(s => s.id === serviceId)?.avgTimeMinutes ?? 30;
}

export function getStaffName(staffId: string | null | undefined, staff: StaffMember[]): string {
  if (!staffId || staffId === 'any') return 'Qualquer';
  return staff.find(s => s.id === staffId)?.name ?? 'Profissional';
}

export function getServiceName(serviceId: string, services: Service[]): string {
  return services.find(s => s.id === serviceId)?.name ?? 'Serviço';
}

/** `@db.Date` chega como `YYYY-MM-DD` ou `YYYY-MM-DDT00:00:00.000Z`. A grade compara só o dia. */
export function calendarDateKey(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'string') {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
    if (match) return match[1];
  }
  return '';
}

export function mapAppointmentFromApi(raw: any): Appointment {
  return {
    id: raw.id,
    barbershopId: raw.barbershopId,
    customerName: raw.customerName,
    whatsapp: raw.whatsapp,
    serviceId: raw.serviceId,
    staffId: raw.staffId ?? 'any',
    date: calendarDateKey(raw.date),
    time: typeof raw.time === 'string' ? raw.time.slice(0, 5) : raw.time,
    createdAt: raw.createdAt ?? Date.now(),
    status: (raw.status ?? 'confirmed').toLowerCase(),
    source: raw.source,
    serviceName: raw.serviceName,
    staffName: raw.staffName,
    serviceDurationMinutes: raw.serviceDurationMinutes,
    clientId: raw.clientId ?? null,
    clientPackageId: raw.clientPackageId ?? null,
    reservedProducts: Array.isArray(raw.reservedProducts) ? raw.reservedProducts : [],
    referenceImagesCount: Number(raw.referenceImagesCount) || 0,
  };
}
