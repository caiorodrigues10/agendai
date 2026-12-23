import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from './apiClient';
import { authStorage } from './authStorage';
import { subscriptionsApi } from './subscriptionsApi';

vi.mock('./apiClient', () => ({ apiClient: vi.fn() }));
vi.mock('./authStorage', () => ({ authStorage: { getAccessToken: vi.fn() } }));

afterEach(() => vi.resetAllMocks());

const initial = () => subscriptionsApi.me({ sharePending: true });

it('compartilha somente a consulta simultânea da mesma sessão e libera após a resposta', async () => {
  vi.mocked(authStorage.getAccessToken).mockReturnValue('session-1');
  vi.mocked(apiClient).mockResolvedValue({ data: { trial: { isExpired: false } } });
  const first = initial();
  expect(initial()).toBe(first);
  expect(apiClient).toHaveBeenCalledTimes(1);
  await first;
  await initial();
  expect(apiClient).toHaveBeenCalledTimes(2);
});

it('trocar de sessão não reaproveita a resposta anterior, mesmo se ela falhar', async () => {
  vi.mocked(authStorage.getAccessToken).mockReturnValueOnce('session-1').mockReturnValue('session-2');
  vi.mocked(apiClient).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({
    data: { subscription: { status: 'ACTIVE' } },
  });
  const first = initial();
  const next = initial();
  await expect(first).rejects.toThrow('offline');
  await expect(next).resolves.toEqual({ subscription: { status: 'ACTIVE' } });
  expect(apiClient).toHaveBeenCalledTimes(2);
});
