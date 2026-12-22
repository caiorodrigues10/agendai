import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { authStorage } from '../infra/authStorage';
import { apiClient } from '../infra/apiClient';
import { authApi } from '../infra/authApi';
import { organizationsApi } from '../infra/organizationsApi';
import { AuthProvider, useAuth } from './AuthContext';
import { BarbershopFiltersProvider } from './BarbershopFiltersContext';

vi.mock('../infra/apiClient', async importOriginal => ({
  ...(await importOriginal<typeof import('../infra/apiClient')>()),
  apiClient: vi.fn(),
}));

afterEach(() => {
  authStorage.clearTokens();
  authStorage.clearUser();
  vi.unstubAllGlobals();
});

const endpoint = 'https://push.example/device';
const statusPath = '/api/notifications/push/subscriptions/status';
const owner = {
  id: 'u1',
  role: 'OWNER',
  name: 'Caio',
  email: 'test@example.com',
  barbershopId: 'shop',
};

async function renderAuth() {
  const unsubscribe = vi.fn().mockResolvedValue(true);
  const pushManager = { getSubscription: async () => ({ endpoint, unsubscribe }) };
  vi.stubGlobal('navigator', {
    serviceWorker: { getRegistration: async () => ({ active: {}, pushManager }) },
  });
  vi.spyOn(authApi, 'me').mockResolvedValue({ user: owner });
  const logout = vi.spyOn(authApi, 'logout').mockResolvedValue({ message: 'ok' });
  authStorage.setAccessToken('session');
  const { result } = renderHook(useAuth, {
    wrapper: ({ children }) => (
      <BarbershopFiltersProvider>
        <AuthProvider>{children}</AuthProvider>
      </BarbershopFiltersProvider>
    ),
  });
  await waitFor(() => expect(result.current.loading).toBe(false));
  return { result, unsubscribe, logout };
}

it('ao sair, revoga o push local sem depender da rede ou renovar o token encerrado', async () => {
  vi.mocked(apiClient).mockRejectedValue(new Error('offline'));
  const { result, unsubscribe, logout } = await renderAuth();
  act(() => result.current.logout());
  expect(result.current.user).toBeNull();
  expect(authStorage.getAccessToken()).toBeNull();
  expect(logout).toHaveBeenCalledWith('session');
  await waitFor(() => expect(unsubscribe).toHaveBeenCalledOnce());
  expect(apiClient).toHaveBeenCalledWith(
    '/api/notifications/push/subscriptions',
    'DELETE',
    { endpoint },
    'session',
    { retried: true }
  );
});

it('espera a resposta de sair antes de abrir uma conta salva no mesmo navegador', async () => {
  const { result, logout } = await renderAuth();
  let finishLogout!: () => void;
  logout.mockReturnValueOnce(new Promise(resolve => {
    finishLogout = () => resolve({ message: 'ok' });
  }));
  const switchAccount = vi.spyOn(authApi, 'switchAccount').mockResolvedValue({
    user: { ...owner, id: 'u2' },
    accessToken: 'next-login',
  });
  act(() => result.current.logout());
  const next = result.current.loginWithSavedAccount('u2');
  await Promise.resolve();
  expect(result.current.user).toBeNull();
  expect(switchAccount).not.toHaveBeenCalled();
  await act(async () => {
    finishLogout();
    expect(await next).toEqual({ ok: true });
  });
  expect(result.current.user?.id).toBe('u2');
  expect(authStorage.getAccessToken()).toBe('next-login');
});

it('revalida o vínculo ao trocar de unidade e revoga um dispositivo de outro salão', async () => {
  const api = vi.mocked(apiClient);
  api.mockResolvedValueOnce({ success: true, data: { enabled: true } })
    .mockResolvedValueOnce({ success: true, data: { enabled: false } });
  vi.spyOn(organizationsApi, 'switchShop').mockResolvedValue({
    accessToken: 'second-shop',
    user: { ...owner, barbershopId: 'shop-2' },
  });
  const { result, unsubscribe } = await renderAuth();
  await waitFor(() => expect(api).toHaveBeenCalledWith(statusPath, 'POST', { endpoint }, 'session'));
  expect(unsubscribe).not.toHaveBeenCalled();
  await act(async () => { await result.current.switchShop('org', 'shop-2'); });
  await waitFor(() => expect(unsubscribe).toHaveBeenCalledOnce());
  expect(api).toHaveBeenLastCalledWith(statusPath, 'POST', { endpoint }, 'second-shop');
});

it('ignora uma resposta atrasada da conta anterior depois de um novo login', async () => {
  let resolveOld!: (value: unknown) => void;
  const api = vi.mocked(apiClient);
  api.mockReturnValueOnce(new Promise(resolve => { resolveOld = resolve; }))
    .mockResolvedValueOnce({ success: true, data: { enabled: true } });
  vi.spyOn(authApi, 'switchAccount').mockResolvedValue({
    accessToken: 'next-login',
    user: { ...owner, id: 'u2' },
  });
  const { result, unsubscribe } = await renderAuth();
  await waitFor(() => expect(api).toHaveBeenCalledOnce());
  await act(async () => { await result.current.loginWithSavedAccount('u2'); });
  await waitFor(() => expect(api).toHaveBeenLastCalledWith(statusPath, 'POST', { endpoint }, 'next-login'));
  await act(async () => { resolveOld({ success: true, data: { enabled: false } }); });
  expect(unsubscribe).not.toHaveBeenCalled();
});
