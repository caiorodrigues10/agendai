/// <reference types="vitest/globals" />
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  FiscalHealthPanel,
  isValidMunicipalityCode,
  summarizeFiscalVolume,
} from './FiscalHealthPanel';
import type { FiscalShopHealth } from '../../infra/fiscalAdminApi';

const mocks = vi.hoisted(() => ({
  getHealth: vi.fn(),
  provision: vi.fn(),
}));

vi.mock('../../infra/fiscalAdminApi', () => ({
  fiscalAdminApi: {
    getHealth: mocks.getHealth,
    provision: mocks.provision,
  },
}));

const SHOP_WITH_PROJECT: FiscalShopHealth = {
  barbershopId: '11111111-1111-4111-8111-111111111111',
  name: 'Barbearia Central',
  provider: 'focusnfe',
  environment: 'homologation',
  enabled: true,
  projectId: '33333333-3333-4333-8333-333333333333',
  certificateExpiresAt: new Date(Date.now() - 86_400_000).toISOString(),
  errors: 1,
  pending: 2,
  authorized: 10,
  deliveryFailures: 3,
};

const SHOP_WITHOUT_PROJECT: FiscalShopHealth = {
  barbershopId: '44444444-4444-4444-8444-444444444444',
  name: 'Studio Norte',
  provider: 'focusnfe',
  environment: 'production',
  enabled: false,
  projectId: null,
  certificateExpiresAt: null,
  errors: 7,
  pending: 4,
  authorized: 20,
  deliveryFailures: 9,
};

const NEXT_CURSOR = '55555555-5555-4555-8555-555555555555';

function mockFirstPage() {
  mocks.getHealth.mockResolvedValueOnce({
    success: true,
    data: { shops: [SHOP_WITH_PROJECT, SHOP_WITHOUT_PROJECT], nextCursor: NEXT_CURSOR },
  });
}

describe('FiscalHealthPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.provision.mockResolvedValue({ success: true, data: { projectId: 'novo-projeto' } });
  });

  it('mantém a leitura sem habilitar provisionamento para perfil financeiro', async () => {
    mockFirstPage();
    render(<FiscalHealthPanel canProvision={false} />);
    expect(await screen.findByText('Barbearia Central')).toBeInTheDocument();
    for (const button of screen.getAllByRole('button', { name: /Provisionar homologação/ })) {
      expect(button).toBeDisabled();
    }
    expect(mocks.provision).not.toHaveBeenCalled();
  });

  it('exibe volume por unidade e resumo somente com contagens dos últimos 30 dias', async () => {
    mockFirstPage();
    render(<FiscalHealthPanel />);

    expect(await screen.findByText('Barbearia Central')).toBeInTheDocument();
    expect(screen.getByText('Studio Norte')).toBeInTheDocument();
    expect(screen.getByText('Homologação')).toBeInTheDocument();
    expect(screen.getByText('Produção')).toBeInTheDocument();
    expect(screen.getByText('Habilitada')).toBeInTheDocument();
    expect(screen.getByText('Desabilitada')).toBeInTheDocument();
    expect(screen.getByText('Certificado vencido')).toBeInTheDocument();
    expect(screen.getByText('Sem projeto')).toBeInTheDocument();

    // Resumo: authorized 10+20, pending 2+4, errors 1+7, deliveryFailures 3+9.
    expect(screen.getByText('30')).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('8')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();

    // Nenhum custo é exibido: somente volume.
    expect(document.body.textContent).not.toContain('R$');

    // Unidade com projeto não pode ser provisionada de novo.
    const buttons = screen.getAllByRole('button', { name: 'Provisionar homologação' });
    expect(buttons[0]).toBeDisabled();
    expect(buttons[1]).not.toBeDisabled();
  });

  it('pagina pelo cursor com “carregar mais” sem duplicar unidades', async () => {
    mockFirstPage();
    mocks.getHealth.mockResolvedValueOnce({
      success: true,
      data: { shops: [SHOP_WITHOUT_PROJECT], nextCursor: null },
    });
    render(<FiscalHealthPanel />);

    await screen.findByText('Barbearia Central');
    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais unidades' }));

    await waitFor(() => {
      expect(mocks.getHealth).toHaveBeenCalledWith(NEXT_CURSOR);
    });
    expect(await screen.findByText('Todas as unidades carregadas.')).toBeInTheDocument();
    expect(screen.getAllByText('Studio Norte')).toHaveLength(1);
  });

  it('exige confirmação explícita e código IBGE de 7 dígitos antes de provisionar em homologação', async () => {
    mockFirstPage();
    render(<FiscalHealthPanel />);

    await screen.findByText('Studio Norte');
    fireEvent.click(screen.getAllByRole('button', { name: 'Provisionar homologação' })[1]);

    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByText(/Homologação apenas — não é produção/)).toBeInTheDocument();
    expect(
      within(dialog).getAllByText(/nova chave em nome de Studio Norte/).length
    ).toBeGreaterThan(0);

    const submit = within(dialog).getByRole('button', {
      name: 'Criar projeto em homologação',
    });
    // Sem a confirmação explícita marcada, não envia.
    expect(submit).toBeDisabled();

    fireEvent.click(within(dialog).getByLabelText(/Confirmo que desejo/));
    const codeInput = within(dialog).getByLabelText(/Código IBGE do município/);

    fireEvent.change(codeInput, { target: { value: '123' } });
    fireEvent.click(submit);

    expect(
      await within(dialog).findByText('Informe o código IBGE do município com 7 dígitos.')
    ).toBeInTheDocument();
    expect(mocks.provision).not.toHaveBeenCalled();

    fireEvent.change(codeInput, { target: { value: '3550308' } });
    mockFirstPage(); // recarregamento após o sucesso
    fireEvent.click(submit);

    await waitFor(() => {
      expect(mocks.provision).toHaveBeenCalledWith(SHOP_WITHOUT_PROJECT.barbershopId, {
        municipalityCode: '3550308',
      });
    });
    expect(
      await screen.findByText('Projeto em homologação criado para Studio Norte.')
    ).toBeInTheDocument();
  });

  it('mantém o diálogo aberto com erro quando o provisionamento falha', async () => {
    mockFirstPage();
    mocks.getHealth.mockResolvedValue({
      success: true,
      data: { shops: [SHOP_WITHOUT_PROJECT], nextCursor: null },
    });
    mocks.provision.mockRejectedValueOnce(new Error('Município não atendido.'));
    render(<FiscalHealthPanel />);

    await screen.findByText('Studio Norte');
    fireEvent.click(screen.getAllByRole('button', { name: 'Provisionar homologação' })[1]);

    const dialog = screen.getByRole('alertdialog');
    fireEvent.change(within(dialog).getByLabelText(/Código IBGE do município/), {
      target: { value: '3550308' },
    });
    fireEvent.click(within(dialog).getByLabelText(/Confirmo que desejo/));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar projeto em homologação' }));

    expect(await within(dialog).findByText('Município não atendido.')).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('mostra erro com novo carregamento quando a primeira página falha', async () => {
    mocks.getHealth.mockRejectedValueOnce(new Error('Saúde fiscal indisponível.'));
    mocks.getHealth.mockResolvedValueOnce({
      success: true,
      data: { shops: [SHOP_WITHOUT_PROJECT], nextCursor: null },
    });
    render(<FiscalHealthPanel />);

    expect(await screen.findByText('Saúde fiscal indisponível.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tentar novamente/ }));

    expect(await screen.findByText('Studio Norte')).toBeInTheDocument();
  });
});

describe('helpers fiscais', () => {
  it('valida o código IBGE com exatamente 7 dígitos', () => {
    expect(isValidMunicipalityCode('3550308')).toBe(true);
    expect(isValidMunicipalityCode(' 3550308 ')).toBe(true);
    expect(isValidMunicipalityCode('355030')).toBe(false);
    expect(isValidMunicipalityCode('35503080')).toBe(false);
    expect(isValidMunicipalityCode('35503a8')).toBe(false);
    expect(isValidMunicipalityCode('')).toBe(false);
  });

  it('soma somente o volume das unidades carregadas', () => {
    expect(summarizeFiscalVolume([SHOP_WITH_PROJECT, SHOP_WITHOUT_PROJECT])).toEqual({
      authorized: 30,
      pending: 6,
      errors: 8,
      deliveryFailures: 12,
    });
    expect(summarizeFiscalVolume([])).toEqual({
      authorized: 0,
      pending: 0,
      errors: 0,
      deliveryFailures: 0,
    });
  });
});
