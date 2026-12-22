import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
});

it('renova após recarregar pelo mesmo domínio do login e mantém as demais rotas na API', async () => {
  vi.stubEnv('VITE_API_URL', 'https://api.example.com');
  vi.stubEnv('VITE_SAME_ORIGIN_AUTH', 'true');
  const request = vi.fn(async () => Response.json({ accessToken: 'novo', user: { id: 'u1' } }));
  vi.stubGlobal('fetch', request);
  const { apiClient, refreshAccessToken } = await import('./apiClient');
  await apiClient('/api/auth/login', 'POST', {});
  expect(await refreshAccessToken()).toBe('novo');
  await apiClient('/api/clients');
  expect(request).toHaveBeenNthCalledWith(1, '/api/auth/login', expect.objectContaining({ credentials: 'include' }));
  expect(request).toHaveBeenNthCalledWith(2, '/api/auth/refresh', expect.objectContaining({ credentials: 'include' }));
  expect(request).toHaveBeenNthCalledWith(3, 'https://api.example.com/api/clients', expect.anything());
});
