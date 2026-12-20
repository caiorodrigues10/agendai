/// <reference types="vitest/globals" />

import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { LoginPage } from './LoginPage';
import { renderWithProviders } from '../tests/testUtils';

const loginMock = vi.fn();
const registerMock = vi.fn();
const registerWithGoogleMock = vi.fn();
const loginWithGoogleMock = vi.fn();
const loginWithSavedAccountMock = vi.fn();
const forgetSavedAccountMock = vi.fn();
const navigateMock = vi.fn();
const subscriptionsMeMock = vi.hoisted(() => vi.fn());

const GOOGLE_CLIENT_ID = 'test-client-id';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock };
});

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    login: loginMock,
    loginWithGoogle: loginWithGoogleMock,
    loginWithSavedAccount: loginWithSavedAccountMock,
    forgetSavedAccount: forgetSavedAccountMock,
    register: registerMock,
    registerWithGoogle: registerWithGoogleMock,
    logout: vi.fn(),
    hasRole: () => false,
  }),
}));

vi.mock('../utils/referralStorage', () => ({
  referralStorage: { get: () => null, set: vi.fn(), clear: vi.fn() },
}));

vi.mock('../infra/authStorage', () => ({
  authStorage: {
    getSavedAccounts: () => [],
    hasStoredSession: () => false,
    getUser: () => null,
    getAccessToken: () => 'token-123',
  },
}));

vi.mock('../infra/authApi', () => ({
  authApi: {
    checkCpf: vi.fn().mockResolvedValue({ success: true, data: { available: true } }),
    resendVerification: vi.fn().mockResolvedValue({ success: true, message: 'ok' }),
  },
}));

vi.mock('../infra/subscriptionsApi', () => ({
  subscriptionsApi: { me: subscriptionsMeMock },
}));

interface GisInitOptions {
  client_id?: string;
  callback?: (resp: { credential?: string }) => void;
}

function gisScripts(): HTMLScriptElement[] {
  return [...document.querySelectorAll<HTMLScriptElement>('script[src*="accounts.google.com"]')];
}

function removeGisScripts() {
  gisScripts().forEach(s => s.remove());
}

function installFakeGis() {
  const initialize = vi.fn();
  const renderButton = vi.fn();
  (window as unknown as { google?: unknown }).google = {
    accounts: { id: { initialize, renderButton } },
  };
  return { initialize, renderButton };
}

function lastInitOptions(): GisInitOptions {
  const { initialize } = (
    window as unknown as { google: { accounts: { id: { initialize: ReturnType<typeof vi.fn> } } } }
  ).google.accounts.id;
  expect(initialize).toHaveBeenCalled();
  return initialize.mock.calls[initialize.mock.calls.length - 1][0] as GisInitOptions;
}

function makeCredential(payload: Record<string, unknown>) {
  return ['header', btoa(JSON.stringify(payload)), 'signature'].join('.');
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  removeGisScripts();
  delete (window as { google?: unknown }).google;
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', GOOGLE_CLIENT_ID);
  loginWithGoogleMock.mockResolvedValue({ ok: true });
  registerWithGoogleMock.mockResolvedValue({ ok: true });
  registerMock.mockResolvedValue({ ok: true });
  loginMock.mockResolvedValue({ ok: true });
  subscriptionsMeMock.mockRejectedValue(new Error('offline'));
});

afterEach(() => {
  removeGisScripts();
  delete (window as { google?: unknown }).google;
  vi.unstubAllEnvs();
});

describe('LoginPage — botão Google (item 1b/2f)', () => {
  it('sem VITE_GOOGLE_CLIENT_ID o botão some em silêncio no login e no cadastro', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');

    const { unmount } = renderWithProviders(<LoginPage />, { route: '/login' });
    expect(screen.queryByRole('button', { name: /entrar com google/i })).toBeNull();
    expect(screen.queryByText(/não foi possível/i)).toBeNull();
    unmount();

    renderWithProviders(<LoginPage mode="register" />, { route: '/cadastro' });
    expect(screen.queryByRole('button', { name: /cadastrar com google/i })).toBeNull();
  });

  it.each(['login', 'register'] as const)('usa botão oficial em %s', async mode => {
    const { renderButton } = installFakeGis();
    renderWithProviders(<LoginPage mode={mode} />, {
      route: mode === 'login' ? '/login' : '/cadastro',
    });
    await waitFor(() =>
      expect(renderButton).toHaveBeenCalledWith(
        expect.any(HTMLElement),
        expect.objectContaining({ text: mode === 'login' ? 'signin_with' : 'signup_with' })
      )
    );
  });

  it('permite tentar novamente após falha de rede', async () => {
    renderWithProviders(<LoginPage />, { route: '/login' });
    const [script] = gisScripts();
    script.onerror?.(new Event('error'));

    fireEvent.click(await screen.findByRole('button', { name: /tentar novamente/i }));
    const [retry] = gisScripts();
    expect(retry).not.toBe(script);
    const { renderButton } = installFakeGis();
    retry.onload?.(new Event('load'));
    await waitFor(() => expect(renderButton).toHaveBeenCalledTimes(1));
    expect(loginWithGoogleMock).not.toHaveBeenCalled();
  });

  it('GIS carregado: initialize usa o client_id e o callback chama loginWithGoogle', async () => {
    renderWithProviders(<LoginPage />, { route: '/login' });

    const [script] = gisScripts();
    const { initialize } = installFakeGis();
    script.onload?.(new Event('load'));

    await waitFor(() => expect(initialize).toHaveBeenCalledTimes(1));
    expect(lastInitOptions().client_id).toBe(GOOGLE_CLIENT_ID);

    act(() => {
      lastInitOptions().callback?.({ credential: 'fake-google-credential' });
    });
    await waitFor(() => expect(loginWithGoogleMock).toHaveBeenCalledWith('fake-google-credential'));
  });
});

describe('LoginPage — renderButton e erros do login Google', () => {
  it('ignora respostas após sair do login', async () => {
    const { initialize } = installFakeGis();
    const { unmount } = renderWithProviders(<LoginPage />, { route: '/login' });
    await waitFor(() => expect(initialize).toHaveBeenCalled());
    unmount();
    act(() => {
      lastInitOptions().callback?.({ credential: 'old' });
    });
    expect(loginWithGoogleMock).not.toHaveBeenCalled();
  });

  it('falha do loginWithGoogle exibe a mensagem devolvida pelo AuthContext', async () => {
    const { initialize } = installFakeGis();

    loginWithGoogleMock.mockResolvedValue({
      ok: false,
      message: 'Conta não encontrada. Cadastre-se normalmente com e-mail e senha.',
    });
    renderWithProviders(<LoginPage />, { route: '/login' });

    await waitFor(() => expect(initialize).toHaveBeenCalled());
    const { callback } = lastInitOptions();
    act(() => {
      callback?.({ credential: 'fake-google-credential' });
    });

    await waitFor(() =>
      expect(
        screen.getByText('Conta não encontrada. Cadastre-se normalmente com e-mail e senha.')
      ).toBeInTheDocument()
    );
    expect(loginWithGoogleMock).toHaveBeenCalledTimes(1);
  });

  it('sem google.accounts.id no window a mensagem de erro é explícita', async () => {
    renderWithProviders(<LoginPage />, { route: '/login' });

    gisScripts()[0].onload?.(new Event('load'));
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(loginWithGoogleMock).not.toHaveBeenCalled();
  });

  it('não inicializa o GIS duas vezes na mesma montagem', async () => {
    const { initialize } = installFakeGis();
    renderWithProviders(<LoginPage />, { route: '/login' });

    await waitFor(() => expect(initialize).toHaveBeenCalledTimes(1));
  });
});

describe('LoginPage — cadastro com Google', () => {
  it('callback no cadastro preenche o e-mail e entra no modo Google', async () => {
    const { initialize } = installFakeGis();

    renderWithProviders(<LoginPage mode="register" />, { route: '/cadastro' });

    await waitFor(() => expect(initialize).toHaveBeenCalled());
    const { callback } = lastInitOptions();
    act(() => {
      callback?.({ credential: makeCredential({ email: 'dono@salao.com', name: 'Dono Teste' }) });
    });

    await waitFor(() =>
      expect(screen.getByPlaceholderText('seu@email.com')).toHaveValue('dono@salao.com')
    );
    // Modo Google: o e-mail fica travado e aparece o atalho de voltar à senha.
    expect(screen.getByRole('button', { name: /usar e-mail e senha/i })).toBeInTheDocument();
    expect(registerWithGoogleMock).not.toHaveBeenCalled();
  });
});
