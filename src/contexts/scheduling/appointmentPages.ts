import { schedulingApi, type ListAppointmentsResult } from '../../infra/schedulingApi';
import { formatDateISO, mapAppointmentFromApi } from '../../utils/schedulingUtils';

/** Paginação da agenda: 100 por página, cap de 10 páginas (1000 registros). */
const APPOINTMENTS_PAGE_SIZE = 100;
const APPOINTMENTS_MAX_PAGES = 10;

export type AppointmentRange = { date: string } | { from: string; to: string };

export function defaultAppointmentRange(): AppointmentRange {
  const today = new Date();
  return { date: formatDateISO(today) };
}

export async function loadAppointmentPages(
  barbershopId: string,
  range: AppointmentRange,
  signal: AbortSignal
) {
  const items: ListAppointmentsResult['items'] = [];
  let totalPages = 1;
  for (let page = 1; page <= APPOINTMENTS_MAX_PAGES; page += 1) {
    const result = await schedulingApi.listAppointments(
      {
        barbershopId,
        ...range,
        page,
        limit: APPOINTMENTS_PAGE_SIZE,
        ...(page > 1 ? { includeTotal: 'false' as const } : {}),
      },
      signal
    );
    if (signal.aborted) return;
    items.push(...result.items);
    if (page === 1) totalPages = result.meta.totalPages || 1;
    if (page >= totalPages) break;
  }
  const truncated = totalPages > APPOINTMENTS_MAX_PAGES;
  if (truncated) {
    console.warn(
      `Agenda truncada: ${totalPages} páginas excedem o limite de ${APPOINTMENTS_MAX_PAGES * APPOINTMENTS_PAGE_SIZE} registros.`
    );
  }
  return { appointments: items.map(mapAppointmentFromApi), truncated };
}
