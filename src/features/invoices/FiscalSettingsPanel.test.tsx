/// <reference types="vitest/globals" />
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FiscalSettings } from '../../infra/invoicesApi';
import { FiscalSettingsPanel } from './FiscalSettingsPanel';

const mocks = vi.hoisted(() => ({
  saveFiscalSettings: vi.fn(),
  testFiscalConnection: vi.fn(),
  uploadCertificate: vi.fn(),
}));

vi.mock('../../infra/invoicesApi', () => ({ invoicesApi: mocks }));

const settings: FiscalSettings = {
  legalName: 'Studio LTDA',
  cnpj: '11222333000181',
  municipalRegistration: '12345',
  taxRegime: 'SIMPLES_NACIONAL',
  serviceCode: '01.01',
  municipalServiceCode: '101',
  issRate: 5,
  city: 'São Paulo',
  state: 'SP',
  integrationStatus: 'ACTIVE',
  certificateUploaded: false,
  certificateExpiresAt: null,
  enabled: true,
  provider: 'SIMULATED',
  environment: 'HOMOLOGATION',
  certificateFileName: null,
  notaasKeyConfigured: false,
  autoIssue: false,
  autoEmail: false,
  autoWhatsapp: false,
  serviceTaxes: [],
};

function renderPanel(onSaved = vi.fn()) {
  render(
    <FiscalSettingsPanel
      settings={settings}
      settingsError={null}
      services={[]}
      onNotify={vi.fn()}
      onSaved={onSaved}
      onRetryLoad={vi.fn()}
    />
  );
  return onSaved;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.saveFiscalSettings.mockResolvedValue(settings);
  mocks.testFiscalConnection.mockResolvedValue({
    ok: true,
    message: 'Modo simulado: conexão dispensada.',
  });
  mocks.uploadCertificate.mockResolvedValue({
    ...settings,
    certificateUploaded: true,
    certificateFileName: 'empresa.pfx',
  });
});

describe('FiscalSettingsPanel', () => {
  it('salva auto* e imposto por serviço montando o payload esperado', async () => {
    const user = userEvent.setup();
    const onSaved = renderPanel();

    await user.click(screen.getByRole('switch', { name: 'Emissão automática' }));
    await user.click(screen.getByRole('button', { name: /Adicionar serviço/ }));
    await user.type(screen.getByPlaceholderText('ID do serviço'), 'svc-1');
    await user.type(screen.getByPlaceholderText('Ex.: 02.02'), '02.02');
    await user.type(screen.getByPlaceholderText('Ex.: 102'), '102');
    await user.type(screen.getByLabelText('ISS (%)'), '2.5');

    await user.click(screen.getByRole('button', { name: 'Salvar configuração fiscal' }));

    await waitFor(() => expect(mocks.saveFiscalSettings).toHaveBeenCalledTimes(1));
    const payload = mocks.saveFiscalSettings.mock.calls[0][0];
    expect(payload).toEqual(
      expect.objectContaining({
        legalName: 'Studio LTDA',
        cnpj: '11222333000181',
        state: 'SP',
        autoIssue: true,
        autoEmail: false,
        autoWhatsapp: false,
        serviceTaxes: [
          { serviceId: 'svc-1', serviceCode: '02.02', municipalServiceCode: '102', issRate: 2.5 },
        ],
      })
    );
    expect(onSaved).toHaveBeenCalled();
  });

  it('testa a conexão e mostra o retorno do backend', async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole('button', { name: /Testar conexão/ }));

    expect(await screen.findByText('Modo simulado: conexão dispensada.')).toBeInTheDocument();
    expect(mocks.testFiscalConnection).toHaveBeenCalledTimes(1);
  });

  it('envia o certificado A1 com a senha digitada', async () => {
    const user = userEvent.setup();
    renderPanel();
    const file = new File(['conteudo-pfx'], 'empresa.pfx', { type: 'application/x-pkcs12' });

    await user.upload(screen.getByLabelText('Arquivo do certificado'), file);
    await user.type(screen.getByLabelText('Senha do certificado'), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Enviar certificado' }));

    await waitFor(() => expect(mocks.uploadCertificate).toHaveBeenCalledTimes(1));
    expect(mocks.uploadCertificate.mock.calls[0][0]).toBe(file);
    expect(mocks.uploadCertificate.mock.calls[0][1]).toBe('senha123');
  });
});
