/// <reference types="vitest/globals" />
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SettingsManager } from './SettingsManager';
import type { ShopSettings } from '../../types';

/** O assistente real dispara importação em background; aqui só importa a seção. */
vi.mock('../dataImport', () => ({
  DataImportWizard: () => <div>Assistente de importação</div>,
}));
vi.mock('./SalonWhatsAppConnection', () => ({ SalonWhatsAppConnection: () => null }));
vi.mock('./OwnerBotSection', () => ({ OwnerBotSection: () => null }));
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

function renderSettings(query = '', showNotifications = false) {
  return render(
    <MemoryRouter initialEntries={[`/app/settings${query}`]}>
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
  it('abre o painel do dono pelo link da notificação de teste', () => {
    renderSettings('?section=notifications', true);
    expect(screen.getByRole('heading', { name: 'Notificações no dispositivo' })).toBeInTheDocument();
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
