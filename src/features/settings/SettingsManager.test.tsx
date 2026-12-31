/// <reference types="vitest/globals" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { SettingsManager } from './SettingsManager';
import type { ShopSettings } from '../../types';

/** O assistente real dispara importação em background; aqui só importa a seção. */
vi.mock('../dataImport', () => ({
  DataImportWizard: () => <div>Assistente de importação</div>,
}));
vi.mock('./SalonWhatsAppConnection', () => ({
  SalonWhatsAppConnection: ({ whatsapp }: { whatsapp: string }) => (
    <output data-testid="pairing">{whatsapp}</output>
  ),
}));
vi.mock('./SalonBotSection', () => ({ SalonBotSection: () => null }));
vi.mock('./WeatherForecastCard', () => ({ WeatherForecastCard: () => null }));
vi.mock('./OwnerBotSection', () => ({ OwnerBotSection: () => <input aria-label="Rascunho assistente" /> }));
vi.mock('./QueueAlertSettings', () => ({ QueueAlertSettings: () => null }));
vi.mock('../notifications', () => ({
  OwnerNotificationsPanel: () => null,
  PushNotificationsPanel: () => <h3>Notificações no dispositivo</h3>,
}));

const settings: ShopSettings = {
  shopName: 'Barbearia Central',
  whatsapp: '',
  schedule: [],
};

const tab = (label: string) => screen.getByRole('tab', { name: label });

describe('Telefone do estabelecimento', () => {
  const field = () => screen.getByLabelText(/Telefone do salão/);
  const onSave = vi.fn();
  beforeEach(() => onSave.mockClear());
  const form = (whatsapp: string, barbershopId = 'shop-1') => (
    <MemoryRouter initialEntries={['/app/settings?section=shop']}>
      <SettingsManager
        settings={{ ...settings, whatsapp }}
        barbershopId={barbershopId}
        onSave={onSave}
        onNotify={vi.fn()}
      />
    </MemoryRouter>
  );

  it('aceita o telefone do cadastro quando chega, sem trocar o rascunho por uma atualização', () => {
    const { rerender } = render(form(''));
    rerender(form('+55 17 98765-4321'));
    expect(field()).toHaveValue('(17) 98765-4321');
    fireEvent.change(field(), { target: { value: '21976543210' } });
    rerender(form('11988887777'));
    expect(field()).toHaveValue('(21) 97654-3210');
    fireEvent.click(tab('WhatsApp'));
    expect(screen.getByTestId('pairing')).toHaveTextContent('(11) 98888-7777');
    expect(screen.queryByText('Salvar número de avisos')).toBeNull();
    fireEvent.click(tab('Estabelecimento'));
    expect(field()).toHaveValue('(21) 97654-3210');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('descarta o rascunho ao mudar de unidade e salva apenas o número nacional', async () => {
    const { rerender } = render(form('11988887777'));
    fireEvent.change(field(), { target: { value: '' } });
    rerender(form('11977776666'));
    expect(field()).toHaveValue('');
    rerender(form('5532345678', 'shop-2'));
    expect(field()).toHaveValue('(55) 3234-5678');
    fireEvent.change(field(), { target: { value: '+55 55 91234-5678' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar estabelecimento' }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ whatsapp: '55912345678' }))
    );
  });

  it('mostra erro junto ao telefone e permite corrigir antes de salvar', async () => {
    render(form('11988887777'));
    fireEvent.change(field(), { target: { value: '11' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar estabelecimento' }));
    expect(field()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Informe o DDD e o número completo.');
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.change(field(), { target: { value: '11987654321' } });
    expect(field()).not.toHaveAttribute('aria-invalid', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar estabelecimento' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  });
});

function HistoryControls() {
  const { search } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output data-testid="query">{search}</output>
      <button type="button" onClick={() => navigate(-1)}>
        Voltar
      </button>
    </>
  );
}

function renderSettings(query = '', showNotifications = false) {
  return render(
    <MemoryRouter initialEntries={[`/app/settings${query}`]}>
      <HistoryControls />
      <SettingsManager
        settings={settings}
        barbershopId="shop-1"
        showNotifications={showNotifications}
        onSave={vi.fn()}
        onNotify={vi.fn()}
      />
    </MemoryRouter>
  );
}

describe('SettingsManager — atalho ?section=', () => {
  it('restaura a seção ao voltar e preserva os demais parâmetros', () => {
    renderSettings('?section=whatsapp&origem=perfil');
    expect(tab('WhatsApp')).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(tab('Importar dados'));
    expect(screen.getByTestId('query')).toHaveTextContent('?section=import&origem=perfil');
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(tab('WhatsApp')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('query')).toHaveTextContent('?section=whatsapp&origem=perfil');
  });

  it('carrega só a conexão ao abrir e mantém os dados ao recolher o assistente', () => {
    renderSettings('?section=whatsapp');
    expect(screen.getByTestId('pairing')).toBeVisible();
    expect(screen.queryByLabelText('Rascunho assistente')).toBeNull();
    const button = screen.getByRole('button', { name: /Assistente Agenda Já/ });
    fireEvent.click(button);
    fireEvent.change(screen.getByLabelText('Rascunho assistente'), { target: { value: 'teste' } });
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(screen.getByLabelText('Rascunho assistente')).toHaveValue('teste');
  });

  it('abre o painel do dono pelo link da notificação de teste', () => {
    renderSettings('?section=notifications', true);
    expect(
      screen.getByRole('heading', { name: 'Notificações no dispositivo' })
    ).toBeInTheDocument();
  });

  it('mantém Conta quando o painel não está disponível', () => {
    renderSettings('?section=notifications');
    expect(tab('Conta')).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByText('Notificações no dispositivo')).toBeNull();
  });

  it('?section=import abre a seção Importar dados', () => {
    renderSettings('?section=import');
    expect(tab('Importar dados')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Conta')).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('heading', { name: 'Importar dados' })).toBeInTheDocument();
    expect(screen.getByText('Assistente de importação')).toBeInTheDocument();
  });

  it('sem ?section= continua começando em Conta', () => {
    renderSettings();
    expect(tab('Conta')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).not.toHaveTextContent('Assistente de importação');
  });

  it('mantém o rótulo acessível e as 10 abas de sempre', () => {
    renderSettings('?section=import');
    expect(screen.getByRole('tablist', { name: 'Seções de configurações' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(10);
  });
});
