import { EMPLOYEE_PERMISSIONS } from '../types';
import type {
  Appointment,
  AppointmentResponse,
  DaySchedule,
  EmployeePermission,
  Service,
  ShopSettings,
  StaffMember,
} from '../types';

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

  const permissions = Array.isArray(raw.permissions)
    ? raw.permissions.filter((value): value is EmployeePermission =>
        EMPLOYEE_PERMISSIONS.some(permission => permission === value)
      )
    : [];

  return {
    id: String(raw.id),
    name: String(raw.name),
    email: String(raw.email),
    role,
    barbershopId: raw.barbershopId ? String(raw.barbershopId) : undefined,
    avatarUrl: raw.avatarUrl ? String(raw.avatarUrl) : null,
    permissions,
    phone: raw.phone ? String(raw.phone) : null,
    ...(Array.isArray(raw.serviceAreas)
      ? { serviceAreas: raw.serviceAreas as StaffMember['serviceAreas'] }
      : {}),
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

function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

/**
 * Expediente que passa da meia-noite (ex.: 09:00–01:00): o fechamento é menor
 * que a abertura e vale para o dia seguinte. Abertura = fechamento não é válido.
 */
export function isOvernightSchedule(day: Pick<DaySchedule, 'openTime' | 'closeTime'>): boolean {
  return timeToMinutes(day.closeTime) < timeToMinutes(day.openTime);
}

/**
 * Horários do expediente PRÓPRIO do dia. Se o expediente passa da meia-noite,
 * gera da abertura até 24:00 (a madrugada é gerada por `getOvernightTailSlots`,
 * na data civil seguinte).
 */
export function generateTimeSlots(openTime?: string, closeTime?: string, interval = 30): string[] {
  if (!openTime || !closeTime) return [];
  const openMinutes = timeToMinutes(openTime);
  const closeMinutes = timeToMinutes(closeTime);
  const endMinutes = closeMinutes < openMinutes ? 24 * 60 : closeMinutes;
  const slots: string[] = [];
  for (let minute = openMinutes; minute < endMinutes; minute += interval) {
    slots.push(minutesToTime(minute));
  }
  return slots;
}

/** Expediente do dia da semana anterior ao da data informada. */
export function getPreviousDaySchedule(
  date: Date,
  schedule?: ShopSettings['schedule'] | null
): DaySchedule {
  const safeSchedule = schedule?.length ? schedule : DEFAULT_SCHEDULE;
  const previousDay = (date.getDay() + 6) % 7;
  return safeSchedule[previousDay] ?? DEFAULT_SCHEDULE[previousDay];
}

/**
 * Madrugada herdada do expediente de ontem (00:00 até o fechamento de ontem),
 * quando ontem passou da meia-noite. Esses horários pertencem à data civil de hoje.
 */
export function getOvernightTailSlots(
  date: Date,
  schedule?: ShopSettings['schedule'] | null,
  interval = 30
): string[] {
  const previous = getPreviousDaySchedule(date, schedule);
  if (!previous?.isOpen || !isOvernightSchedule(previous)) return [];
  const closeMinutes = timeToMinutes(previous.closeTime);
  const slots: string[] = [];
  for (let minute = 0; minute < closeMinutes; minute += interval) {
    slots.push(minutesToTime(minute));
  }
  return slots;
}

/** Todos os horários de uma data civil: madrugada herdada de ontem + expediente de hoje. */
export function getDayTimeSlots(
  date: Date,
  schedule?: ShopSettings['schedule'] | null,
  interval = 30
): string[] {
  const day = getDaySchedule(date, schedule);
  const own = day?.isOpen ? generateTimeSlots(day.openTime, day.closeTime, interval) : [];
  const tail = getOvernightTailSlots(date, schedule, interval);
  return Array.from(new Set([...tail, ...own])).sort((a, b) => timeToMinutes(a) - timeToMinutes(b));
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
  const opensOnItsOwn = getDaySchedule(date, settings?.schedule).isOpen;
  if (opensOnItsOwn) return false;
  // Dia sem expediente próprio, mas com madrugada herdada do dia anterior, não está fechado.
  return getOvernightTailSlots(date, settings?.schedule).length === 0;
}

/**
 * Chave que identifica a que consulta de ocupação (`/appointments/availability`)
 * os dados pertencem: dia + profissional. "Qualquer profissional" vira `any`.
 */
export function availabilityKey(date: string, staffId?: string | null): string {
  return `${date}|${staffId && staffId !== 'any' ? staffId : 'any'}`;
}

/**
 * Diz se o horário `time` está livre.
 *
 * `durationMinutes` é a duração do que está sendo agendado (serviço ou combo).
 * Sem ela, só os 30 minutos da grade são conferidos — o que deixava passar
 * combos longos que invadem o próximo agendamento do profissional.
 */
export function isSlotAvailable(
  time: string,
  staffId: string | null | undefined,
  occupancy: AvailabilitySlot[],
  staffCount: number,
  durationMinutes = 30
): boolean {
  const occupied = Array.isArray(occupancy) ? occupancy : [];
  if (staffCount <= 0) return false;
  const chairs = staffCount;

  const slotStart = timeToMinutes(time);
  const checkEnd = slotStart + Math.max(30, durationMinutes || 30);

  const overlapsSlot = (slot: AvailabilitySlot) => {
    const occupiedStart = timeToMinutes(slot.time);
    const occupiedEnd = occupiedStart + slot.durationMinutes;
    return slotStart < occupiedEnd && occupiedStart < checkEnd;
  };

  if (staffId && staffId !== 'any') {
    return !occupied.some(
      slot => overlapsSlot(slot) && (!slot.staffId || slot.staffId === staffId)
    );
  }

  return occupied.filter(overlapsSlot).length < chairs;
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

export function mapAppointmentFromApi(raw: AppointmentResponse): Appointment {
  const createdAt =
    typeof raw.createdAt === 'string' ? Date.parse(raw.createdAt) : raw.createdAt;
  return {
    id: raw.id,
    barbershopId: raw.barbershopId,
    customerName: raw.customerName,
    whatsapp: raw.whatsapp,
    addons: raw.addons,
    serviceId: raw.serviceId,
    staffId: raw.staffId ?? 'any',
    date: calendarDateKey(raw.date),
    time: typeof raw.time === 'string' ? raw.time.slice(0, 5) : raw.time,
    createdAt: createdAt != null && Number.isFinite(createdAt) ? createdAt : Date.now(),
    status: (raw.status ?? 'confirmed').toLowerCase() as Appointment['status'],
    source: raw.source,
    serviceName: raw.serviceName ?? undefined,
    staffName: raw.staffName ?? undefined,
    serviceDurationMinutes: raw.serviceDurationMinutes,
    clientId: raw.clientId ?? null,
    clientPackageId: raw.clientPackageId ?? null,
    ...(raw.comboId && {
      comboServiceIds: (raw.items ?? []).flatMap(item => (item.serviceId ? [item.serviceId] : [])),
    }),
    reservedProducts: Array.isArray(raw.reservedProducts) ? raw.reservedProducts : [],
    referenceImagesCount: Number(raw.referenceImagesCount) || 0,
  };
}
