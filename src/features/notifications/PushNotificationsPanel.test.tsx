import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../infra/apiClient';
import { authStorage } from '../../infra/authStorage';
import { PushNotificationsPanel } from './PushNotificationsPanel';

vi.mock('../../infra/apiClient', () => ({ apiClient: vi.fn() }));

const api = vi.mocked(apiClient);
const endpoint = 'https://push.example/device';
const statusPath = '/api/notifications/push/subscriptions/status';
const enabled = { success: true, data: { enabled: true } };
const keys = { p256dh: 'example-public-key', auth: 'example-auth' };
const onNotify = vi.fn();

function mockDevice(
  permission: NotificationPermission = 'granted',
  active = true,
  userAgent = 'test-agent'
) {
  const unsubscribe = vi.fn().mockResolvedValue(true);
  const subscription = { endpoint, unsubscribe, toJSON: () => ({ endpoint, keys }) };
  const pushManager = {
    getSubscription: vi.fn().mockResolvedValue(active ? subscription : null),
    subscribe: vi.fn().mockResolvedValue(subscription),
  };
  const registration = { active: {}, pushManager };
  const getRegistration = vi.fn().mockResolvedValue(registration);
  const requestPermission = vi.fn().mockResolvedValue('granted');
  vi.stubGlobal('Notification', { permission, requestPermission });
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('navigator', {
    userAgent,
    serviceWorker: { ready: Promise.resolve(registration), getRegistration },
  });
  return { requestPermission, getRegistration, unsubscribe, pushManager };
}

beforeEach(() => {
  api.mockReset().mockResolvedValue(enabled);
  authStorage.setAccessToken('access');
});

afterEach(() => {
  authStorage.clearTokens();
  vi.unstubAllGlobals();
});

describe('PushNotificationsPanel', () => {
  it('orienta a instalar na tela de início do iPhone sem pedir permissão no Safari', async () => {
    const { requestPermission } = mockDevice('default', false, 'iPhone');
    vi.stubGlobal('PushManager', undefined);
    render(<PushNotificationsPanel onNotify={onNotify} />);
    expect(await screen.findByText(/Adicionar à Tela de Início/)).toBeInTheDocument();
    expect(requestPermission).not.toHaveBeenCalled();
    expect(api).not.toHaveBeenCalled();
  });

  it('não consulta inscrições sem suporte a push', async () => {
    const { pushManager } = mockDevice();
    vi.stubGlobal('PushManager', undefined);
    render(<PushNotificationsPanel onNotify={onNotify} />);
    expect(await screen.findByText(/instale/i)).toBeInTheDocument();
    expect(pushManager.getSubscription).not.toHaveBeenCalled();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('orienta a desbloquear a permissão sem pedi-la de novo', async () => {
    const { requestPermission } = mockDevice('denied');
    render(<PushNotificationsPanel onNotify={onNotify} />);
    expect(await screen.findByText(/bloqueadas/i)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('permite tentar de novo quando o worker não está ativo', async () => {
    const { getRegistration } = mockDevice();
    getRegistration.mockResolvedValueOnce(undefined);
    render(<PushNotificationsPanel onNotify={onNotify} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByRole('button', { name: 'Enviar teste' })).toBeEnabled();
  });

  it('não assume que a assinatura do navegador pertence à conta atual', async () => {
    mockDevice();
    api.mockResolvedValueOnce({ success: true, data: { enabled: false } });
    render(<PushNotificationsPanel onNotify={onNotify} />);
    expect(await screen.findByRole('button', { name: 'Ativar notificações' })).toBeEnabled();
    expect(api).toHaveBeenCalledWith(statusPath, 'POST', { endpoint }, 'access');
    expect(screen.queryByRole('button', { name: 'Enviar teste' })).toBeNull();
  });

  it('preserva a assinatura e permite nova consulta após falha de rede', async () => {
    const { unsubscribe } = mockDevice();
    api.mockRejectedValueOnce(new Error('offline'));
    render(<PushNotificationsPanel onNotify={onNotify} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByRole('button', { name: 'Enviar teste' })).toBeEnabled();
    expect(unsubscribe).not.toHaveBeenCalled();
  });

  it('pede permissão a partir do clique e desfaz a inscrição se o servidor falhar', async () => {
    const { requestPermission, unsubscribe } = mockDevice('default', false);
    api
      .mockResolvedValueOnce({ data: { publicKey: 'AQID' } })
      .mockRejectedValueOnce(new Error('offline'));
    render(<PushNotificationsPanel onNotify={onNotify} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ativar notificações' }));
    expect(requestPermission).toHaveBeenCalledOnce();
    await waitFor(() => expect(onNotify).toHaveBeenCalledWith(expect.any(String), 'error'));
    expect(api).toHaveBeenCalledWith(
      '/api/notifications/push/subscriptions',
      'POST',
      {
        endpoint,
        keys,
        userAgent: 'test-agent',
      },
      'access'
    );
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Enviar teste' })).toBeNull();
  });

  it('usa a permissão já concedida e respeita o limite de 500 caracteres do navegador', async () => {
    const { pushManager, requestPermission } = mockDevice('granted', false, 'x'.repeat(510));
    api
      .mockResolvedValueOnce({ success: true, data: { publicKey: 'AQID' } })
      .mockResolvedValueOnce({ success: true, data: { enabled: true } });
    pushManager.subscribe.mockImplementationOnce(async () => {
      pushManager.getSubscription.mockResolvedValue({ endpoint });
      return { endpoint, toJSON: () => ({ keys }) };
    });
    render(<PushNotificationsPanel onNotify={onNotify} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ativar notificações' }));
    expect(await screen.findByRole('button', { name: 'Enviar teste' })).toBeEnabled();
    expect(requestPermission).not.toHaveBeenCalled();
    expect(onNotify).toHaveBeenCalledWith(expect.any(String), 'success');
    expect(api).toHaveBeenCalledWith(
      '/api/notifications/push/subscriptions',
      'POST',
      {
        endpoint,
        keys,
        userAgent: 'x'.repeat(500),
      },
      'access'
    );
  });

  it('exige confirmação da ativação antes de anunciar sucesso', async () => {
    const { unsubscribe } = mockDevice('granted', false);
    api
      .mockResolvedValueOnce({ success: true, data: { publicKey: 'AQID' } })
      .mockResolvedValueOnce({ success: false });
    render(<PushNotificationsPanel onNotify={onNotify} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ativar notificações' }));
    await waitFor(() => expect(onNotify).toHaveBeenCalled());
    expect(onNotify).toHaveBeenCalledWith(expect.any(String), 'error');
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it('não cria uma inscrição quando falta a chave do servidor', async () => {
    const { pushManager } = mockDevice('granted', false);
    api.mockResolvedValueOnce({ success: true, data: { publicKey: null } });
    render(<PushNotificationsPanel onNotify={onNotify} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ativar notificações' }));
    await waitFor(() =>
      expect(onNotify).toHaveBeenCalledWith(expect.stringMatching(/servidor/), 'error')
    );
    expect(pushManager.subscribe).not.toHaveBeenCalled();
  });

  it.each([
    { sent: 0, skipped: false, result: 'error' },
    { sent: 1, skipped: true, result: 'error' },
    { sent: 1, skipped: false, result: 'success' },
  ])(
    'envio ao aparelho atual com sent=$sent e skipped=$skipped',
    async ({ sent, skipped, result }) => {
      mockDevice();
      api.mockResolvedValueOnce(enabled).mockResolvedValueOnce({ success: true, data: { sent, skipped } });
      render(<PushNotificationsPanel onNotify={onNotify} />);
      fireEvent.click(await screen.findByRole('button', { name: 'Enviar teste' }));
      await waitFor(() => expect(onNotify).toHaveBeenCalledWith(expect.any(String), result));
      expect(api).toHaveBeenCalledWith(
        '/api/notifications/push/test',
        'POST',
        { endpoint },
        'access'
      );
    }
  );

  it('desativa localmente mesmo quando a exclusão remota falha', async () => {
    const { unsubscribe, pushManager } = mockDevice();
    unsubscribe.mockImplementation(async () => {
      pushManager.getSubscription.mockResolvedValue(null);
      return true;
    });
    api.mockResolvedValueOnce(enabled).mockRejectedValueOnce(new Error('offline'));
    render(<PushNotificationsPanel onNotify={onNotify} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Desativar neste dispositivo' }));
    await waitFor(() => expect(onNotify).toHaveBeenCalledWith(expect.any(String), 'error'));
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(await screen.findByRole('button', { name: 'Ativar notificações' })).toBeEnabled();
  });
});
