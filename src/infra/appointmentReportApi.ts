import { apiClient } from './apiClient';
import { authStorage } from './authStorage';
import { buildQuery } from '../utils/query';

export type ReportCondition = 'rain' | 'sun' | 'other' | 'unknown';
export type ReportPeriod = 7 | 30 | 90;

export interface ReportAppointment {
  id: string;
  time: string;
  customerName: string;
  status: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
  service: { id: string; name: string };
}

export interface AppointmentReport {
  start: string;
  end: string;
  days: {
    date: string;
    condition: ReportCondition;
    precipitationMm: number | null;
    appointments: ReportAppointment[];
  }[];
}

export async function getAppointmentReport(barbershopId: string, days: ReportPeriod) {
  const response = await apiClient<{ data: AppointmentReport }>(
    `/api/barbershop/appointment-report${buildQuery({ barbershopId, days })}`,
    'GET',
    undefined,
    authStorage.getAccessToken() || '',
  );
  return response.data;
}
