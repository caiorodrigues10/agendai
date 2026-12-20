/// <reference types="vitest/globals" />
import {
  buildFiscalHealthQuery,
  fiscalAdminApi,
  type FiscalHealthAdminResponse,
} from './fiscalAdminApi';

const mocks = vi.hoisted(() => ({
  apiClient: vi.fn(),
  getAccessToken: vi.fn(),
}));

vi.mock('./apiClient', () => ({
  apiClient: mocks.apiClient,
}));

vi.mock('./authStorage', () => ({
  authStorage: {
    getAccessToken: mocks.getAccessToken,
  },
}));

const SHOP_ID = '11111111-1111-4111-8111-111111111111';
const CURSOR = '22222222-2222-4222-8222-222222222222';

describe('fiscalAdminApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAccessToken.mockReturnValue('master-token');
  });

  it('monta a query de cursor somente quando ele existe', () => {
    expect(buildFiscalHealthQuery().toString()).toBe('');
    expect(buildFiscalHealthQuery(null).toString()).toBe('');
    expect(buildFiscalHealthQuery(CURSOR).toString()).toBe(`cursor=${CURSOR}`);
  });

  it('consulta a saúde fiscal sem cursor na primeira página', async () => {
    const response = {
      success: true,
      data: { shops: [], nextCursor: CURSOR },
    } as FiscalHealthAdminResponse;
    mocks.apiClient.mockResolvedValueOnce(response);

    await expect(fiscalAdminApi.getHealth()).resolves.toBe(response);

    expect(mocks.apiClient).toHaveBeenCalledWith(
      '/api/invoices/health-admin',
      'GET',
      undefined,
      'master-token'
    );
  });

  it('consulta a saúde fiscal com cursor nas páginas seguintes', async () => {
    const response = {
      success: true,
      data: { shops: [], nextCursor: null },
    } as FiscalHealthAdminResponse;
    mocks.apiClient.mockResolvedValueOnce(response);

    await expect(fiscalAdminApi.getHealth(CURSOR)).resolves.toBe(response);

    expect(mocks.apiClient).toHaveBeenCalledWith(
      `/api/invoices/health-admin?cursor=${CURSOR}`,
      'GET',
      undefined,
      'master-token'
    );
  });

  it('provisiona em homologação com barbershopId na query e código IBGE no corpo', async () => {
    const response = { success: true, data: { projectId: 'proj-1' } };
    mocks.apiClient.mockResolvedValueOnce(response);

    await expect(fiscalAdminApi.provision(SHOP_ID, { municipalityCode: '3550308' })).resolves.toBe(
      response
    );

    expect(mocks.apiClient).toHaveBeenCalledWith(
      `/api/invoices/provision?barbershopId=${SHOP_ID}`,
      'POST',
      { municipalityCode: '3550308' },
      'master-token'
    );
  });
});
