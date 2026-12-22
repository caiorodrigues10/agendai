import { apiClient } from './apiClient';
import { authStorage } from './authStorage';

function token(): string {
  return authStorage.getAccessToken() || '';
}

export interface FiscalShopHealth {
  barbershopId: string;
  name: string;
  provider: string;
  environment: string;
  enabled: boolean;
  projectId: string | null;
  certificateExpiresAt: string | null;
  /** Contagens dos últimos 30 dias. */
  errors: number;
  pending: number;
  authorized: number;
  overdue?: number;
  productionCount?: number;
  estimatedCostCents?: number | null;
  deliveryFailures: number;
}

export interface FiscalHealthAdminData {
  shops: FiscalShopHealth[];
  nextCursor: string | null;
}

export interface FiscalHealthAdminResponse {
  success: true;
  data: FiscalHealthAdminData;
}

export interface FiscalProvisionBody {
  /** Código IBGE do município, 7 dígitos. */
  municipalityCode: string;
}

export interface FiscalProvisionResponse {
  success: boolean;
  data: Record<string, unknown> | null;
}

export function buildFiscalHealthQuery(cursor?: string | null): URLSearchParams {
  const params = new URLSearchParams();
  if (cursor) params.set('cursor', cursor);
  return params;
}

export const fiscalAdminApi = {
  getHealth(cursor?: string | null): Promise<FiscalHealthAdminResponse> {
    const search = buildFiscalHealthQuery(cursor).toString();
    const queryString = search ? `?${search}` : '';
    return apiClient<FiscalHealthAdminResponse>(
      `/api/invoices/health-admin${queryString}`,
      'GET',
      undefined,
      token()
    );
  },

  /**
   * Provisiona um novo projeto fiscal em homologação (nunca produção) para a
   * unidade, com nova chave em nome da empresa. O painel exige confirmação
   * explícita antes de chamar este endpoint.
   */
  provision(barbershopId: string, body: FiscalProvisionBody): Promise<FiscalProvisionResponse> {
    const params = new URLSearchParams({ barbershopId });
    return apiClient<FiscalProvisionResponse>(
      `/api/invoices/provision?${params.toString()}`,
      'POST',
      body,
      token()
    );
  },
};
