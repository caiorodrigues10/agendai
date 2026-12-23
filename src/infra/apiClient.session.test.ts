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

it('envia os cookies ao sair e reabrir uma conta pelo domínio do aplicativo', async () => {
  vi.stubEnv('VITE_API_URL', 'https://api.example.com');
  vi.stubEnv('VITE_SAME_ORIGIN_AUTH', 'true');
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ message: 'ok' }))
    .mockResolvedValueOnce(Response.json({ code: 'SAVED_LOGIN_REQUIRED' }, { status: 401 }));
  vi.stubGlobal('fetch', request);
  const { authApi } = await import('./authApi');
  await authApi.logout('session');
  await expect(authApi.switchAccount('u1')).rejects.toMatchObject({ statusCode: 401 });
  expect(request).toHaveBeenCalledTimes(2);
  expect(request).toHaveBeenNthCalledWith(1, '/api/auth/logout', expect.objectContaining({
    credentials: 'include', method: 'POST', headers: { Authorization: 'Bearer session' },
  }));
  expect(request).toHaveBeenNthCalledWith(2, '/api/auth/switch-account', expect.objectContaining({
    credentials: 'include', method: 'POST', body: JSON.stringify({ userId: 'u1' }),
  }));
});

it('renova uma única vez quando o navegador recusa Web Locks antes de iniciar a consulta', async () => {
  const lock = vi.fn().mockRejectedValue(new DOMException('acesso negado', 'SecurityError'));
  vi.stubGlobal('navigator', { locks: { request: lock } });
  const request = vi.fn().mockResolvedValue(Response.json({ accessToken: 'novo', user: { id: 'u1' } }));
  vi.stubGlobal('fetch', request);
  const { refreshAccessToken } = await import('./apiClient');
  await expect(Promise.all([refreshAccessToken(), refreshAccessToken()])).resolves.toEqual(['novo', 'novo']);
  expect(lock).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledWith(expect.stringMatching(/\/api\/auth\/refresh$/), expect.objectContaining({
    method: 'POST', credentials: 'include', keepalive: true, cache: 'no-store',
  }));
});

it('não repete a consulta por fora do Web Lock quando a API falha dentro dele', async () => {
  const lock = vi.fn((_key: string, run: () => Promise<unknown>) => run());
  vi.stubGlobal('navigator', { locks: { request: lock } });
  const request = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
  vi.stubGlobal('fetch', request);
  const { refreshAccessToken } = await import('./apiClient');
  await expect(refreshAccessToken()).rejects.toMatchObject({ statusCode: 503 });
  expect(lock).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledOnce();
});

it('ignora o 401 atrasado da sessão anterior depois de entrar com outra conta', async () => {
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>(resolve => { finish = resolve; });
  const request = vi.fn().mockReturnValue(pending);
  vi.stubGlobal('fetch', request);
  const { authStorage } = await import('./authStorage');
  const { refreshAccessToken } = await import('./apiClient');
  const previous = refreshAccessToken();
  expect(request).toHaveBeenCalledOnce();
  authStorage.startSession();
  authStorage.setTokens('atual');
  authStorage.setUser({ id: 'u2' });
  finish(new Response(null, { status: 401 }));
  await expect(previous).resolves.toBeNull();
  expect(authStorage.getUser()).toEqual({ id: 'u2' });
  expect(authStorage.getAccessToken()).toBe('atual');
});
