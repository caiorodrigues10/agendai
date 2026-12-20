/// <reference types="vitest/globals" />
import { apiFetch } from './apiClient';
import { invoicesApi, type FiscalSettings } from './invoicesApi';

vi.mock('./apiClient', () => ({ apiClient: vi.fn(), apiFetch: vi.fn() }));
const currentUser = vi.hoisted(() => vi.fn());
vi.mock('./selectedShopStore', () => ({ getSelectedBarbershopId: () => 'shop-a' }));
vi.mock('./authStorage', () => ({
  authStorage: { getUser: currentUser, getAccessToken: () => 'test-token' },
}));

const fetchRequest = vi.mocked(apiFetch);

it('inclui o salão selecionado no XML de cancelamento do master e usa a sessão do dono no ZIP', async () => {
  currentUser.mockReturnValueOnce({ role: 'MASTER_ADMIN' }).mockReturnValueOnce({ role: 'OWNER' });
  const blob = new Blob(['x']);
  fetchRequest.mockResolvedValue({ ok: true, blob: async () => blob } as Response);
  expect(await invoicesApi.download('nota-a', 'cancel')).toBe(blob);
  expect(fetchRequest).toHaveBeenCalledWith(
    '/api/invoices/nota-a/xml?barbershopId=shop-a&type=cancel',
    { method: 'GET' },
    'test-token'
  );
  expect((await invoicesApi.downloadAccountingZip('2026-08')).blob).toBe(blob);
  expect(fetchRequest).toHaveBeenCalledWith(
    '/api/invoices/accounting?month=2026-08',
    { method: 'GET' },
    'test-token'
  );
});

const settings = {
  legalName: 'Loja Teste',
  cnpj: '12345678000190',
  certificateUploaded: true,
  certificateExpiresAt: '2027-01-01T00:00:00.000Z',
} as unknown as FiscalSettings;

const jsonResponse = (body: unknown, ok = true, status = 200) =>
  ({ ok, status, json: async () => body }) as Response;

describe('invoicesApi.uploadCertificate', () => {
  beforeEach(() => vi.clearAllMocks());

  it('repassa a mensagem do servidor quando o upload é recusado', async () => {
    fetchRequest.mockResolvedValue(
      jsonResponse(
        { success: false, message: 'Senha do certificado incorreta. Confira e envie novamente.' },
        false,
        400
      )
    );
    const file = new File(['x'], 'cert.pfx');
    await expect(invoicesApi.uploadCertificate(file, 'errada')).rejects.toThrow(
      'Senha do certificado incorreta. Confira e envie novamente.'
    );
    expect(fetchRequest).toHaveBeenCalledWith(
      '/api/invoices/fiscal-settings/certificate',
      expect.objectContaining({ method: 'POST' }),
      'test-token'
    );
  });

  it('cai na mensagem genérica quando a resposta não tem JSON legível', async () => {
    fetchRequest.mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => {
        throw new Error('invalid json');
      },
    } as unknown as Response);
    const file = new File(['x'], 'cert.pfx');
    await expect(invoicesApi.uploadCertificate(file, 'senha')).rejects.toThrow(
      'Não foi possível enviar o certificado. Confira o arquivo e a senha.'
    );
  });

  it('devolve as configurações quando o servidor aceita o certificado', async () => {
    fetchRequest.mockResolvedValue(jsonResponse({ success: true, data: settings }));
    const file = new File(['x'], 'cert.pfx');
    await expect(invoicesApi.uploadCertificate(file, 'senha')).resolves.toEqual(settings);
  });
});
