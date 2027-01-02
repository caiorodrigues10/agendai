import { apiClient } from './apiClient';

export interface ServiceAddonOption {
  serviceId: string;
  addonId: string;
  name: string;
  unitPrice: number;
  durationMinutes: number;
}

type Data<T> = { success: boolean; data: T };
export const addonsApi = {
  /** Adicionais liberados online, de todos os serviços do salão. */
  listPublic: (barbershopId: string) =>
    apiClient<Data<ServiceAddonOption[]>>(
      `/api/appointments/public/addons?barbershopId=${barbershopId}`
    ).then(res => res.data),
};
