/// <reference types="vitest/globals" />
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { LoginPage } from './LoginPage';
import { renderWithProviders } from '../tests/testUtils';
import type { StaffMember } from '../types';

const loginMock = vi.fn();
const registerMock = vi.fn();
const registerWithGoogleMock = vi.fn();
const loginWithGoogleMock = vi.fn();
const loginWithSavedAccountMock = vi.fn();
const forgetSavedAccountMock = vi.fn();
const navigateMock = vi.fn();
const subscriptionsMeMock = vi.hoisted(() => vi.fn());

let authState: { user: StaffMember | null; loading: boolean; restoreFailed?: boolean };
let hasStoredSessionMock = false;
let savedAccountsMock: { id: string; name: string; email: string; avatarUrl?: string }[] = [];

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: authState.user,
    loading: authState.loading,
    restoreFailed: authState.restoreFailed,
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
  referralStorage: {
    get: () => null,
    set: vi.fn(),
    clear: vi.fn(),
  },
}));

vi.mock('../infra/authStorage', () => ({
  authStorage: {
    getSavedAccounts: () => savedAccountsMock,
    hasStoredSession: () => hasStoredSessionMock,
    getUser: () => authState.user,
    getAccessToken: () => 'token-123',
  },
}));

const resendVerificationMock = vi.hoisted(() => vi.fn());

vi.mock('../infra/authApi', () => ({
  authApi: {
    checkCpf: vi.fn().mockResolvedValue({ success: true, data: { available: true } }),
    resendVerification: resendVerificationMock,
  },
}));

vi.mock('../infra/subscriptionsApi', () => ({
  subscriptionsApi: { me: subscriptionsMeMock },
}));

function resetLoginPageMocks() {
  authState = { user: null, loading: false, restoreFailed: false };
  hasStoredSessionMock = false;
  savedAccountsMock = [];
  loginMock.mockReset();
  registerMock.mockReset();
  registerWithGoogleMock.mockReset();
  loginWithGoogleMock.mockReset();
  loginWithSavedAccountMock.mockReset();
  forgetSavedAccountMock.mockReset();
  navigateMock.mockReset();
  subscriptionsMeMock.mockReset();
  subscriptionsMeMock.mockRejectedValue(new Error('offline'));
  resendVerificationMock.mockReset();
  resendVerificationMock.mockResolvedValue({ success: true, message: 'ok' });
}

describe('LoginPage (usabilidade)', () => {
  beforeEach(resetLoginPageMocks);

  it('renderiza formulário de login com e-mail e senha', () => {
    renderWithProviders(<LoginPage />, { route: '/login' });
    expect(screen.getByPlaceholderText(/seu@email\.com/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Sua senha')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /entrar/i }).length).toBeGreaterThan(0);
  });

  it('permite novo login quando a sessão anterior não pôde ser restaurada', () => {
    authState.restoreFailed = true;
    renderWithProviders(<LoginPage />, { route: '/login' });
    expect(screen.getByPlaceholderText(/seu@email\.com/i)).toBeInTheDocument();
    expect(screen.queryByText('Não foi possível confirmar sua sessão')).not.toBeInTheDocument();
  });

  it('mostra validação ao submeter login vazio', () => {
    renderWithProviders(<LoginPage />, { route: '/login' });
    const submit = screen.getAllByRole('button', { name: /entrar/i })[0];
    fireEvent.click(submit);
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('aceita login com senha existente de 6 caracteres (a política é só de senha nova)', async () => {
    loginMock.mockResolvedValue({ ok: true });
    renderWithProviders(<LoginPage />, { route: '/login' });

    fireEvent.change(screen.getByPlaceholderText(/seu@email\.com/i), {
      target: { value: 'caio@example.com' },
    });
    // Senha legada: 6 caracteres, montada por partes.
    fireEvent.change(screen.getByPlaceholderText('Sua senha'), { target: { value: `abc${123}` } });

    fireEvent.click(screen.getAllByRole('button', { name: /entrar/i })[0]);
    await waitFor(() => expect(loginMock).toHaveBeenCalledTimes(1));
    expect(loginMock.mock.calls[0][1]).toBe(`abc${123}`);
    expect(screen.queryByText(/8 caracteres/i)).not.toBeInTheDocument();
  });

  it('redireciona sessão master restaurada direto para o painel master', async () => {
    authState = {
      loading: false,
      user: {
        id: 'admin-1',
        name: 'Admin',
        email: 'admin@example.com',
        role: 'MASTER_ADMIN',
      } as StaffMember,
    };

    renderWithProviders(<LoginPage />, { route: '/login' });

    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith('/master/work', { replace: true });
    });
  });

  it('honra o deep link preservado (location.state.from) após autenticação', async () => {
    authState = {
      loading: false,
      user: {
        id: 'owner-1',
        name: 'Caio',
        email: 'caio@example.com',
        role: 'OWNER',
      } as StaffMember,
    };

    renderWithProviders(<LoginPage />, {
      route: '/login',
      entryState: { from: { pathname: '/app/financeiro' } },
    });

    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith('/app/financeiro', { replace: true });
    });
    expect(navigateMock).not.toHaveBeenCalledWith('/app/queue', { replace: true });
  });

  it('ignora deep link de rota de outro papel e cai no painel do usuário', async () => {
    authState = {
      loading: false,
      user: {
        id: 'emp-1',
        name: 'João',
        email: 'joao@example.com',
        role: 'EMPLOYEE',
      } as StaffMember,
    };

    renderWithProviders(<LoginPage />, {
      route: '/login',
      entryState: { from: { pathname: '/master/tickets' } },
    });

    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith('/app/queue', { replace: true });
    });
    expect(navigateMock).not.toHaveBeenCalledWith('/master/tickets', { replace: true });
  });

  it.each(['login', 'register'] as const)('oculta %s até resolver sessão e assinatura', async mode => {
    authState = { user: null, loading: true };
    savedAccountsMock = [{ id: 'user-1', name: 'Caio', email: 'caio@example.com' }];
    let finish!: () => void;
    subscriptionsMeMock.mockReturnValueOnce(new Promise(resolve => {
      finish = () => resolve({ subscription: { status: 'ACTIVE' } });
    }));
    const { rerender, container } = renderWithProviders(<LoginPage mode={mode} />, {
      route: mode === 'login' ? '/login' : '/cadastro',
    });
    const expectPending = () => {
      expect(screen.getByRole('status', { name: 'Carregando' })).toBeInTheDocument();
      expect(container.querySelector('form')).toBeNull();
      expect(screen.queryByText(/acessos recentes|comece pelo seu acesso|bem-vindo de volta/i)).toBeNull();
    };
    expectPending();
    authState.user = { ...savedAccountsMock[0], role: 'OWNER' } as StaffMember;
    rerender(<LoginPage mode={mode} />);
    expectPending();
    expect(subscriptionsMeMock).not.toHaveBeenCalled();

    authState.loading = false;
    rerender(<LoginPage mode={mode} />);
    expectPending();
    expect(subscriptionsMeMock).toHaveBeenCalledTimes(1);
    expect(navigateMock).not.toHaveBeenCalled();
    await act(async () => { finish(); });
    expect(navigateMock).toHaveBeenCalledWith('/app/queue', { replace: true });
    expectPending();
  });

  it('libera o cadastro assim que a restauração termina sem usuário', () => {
    authState.loading = true;
    const { rerender } = renderWithProviders(<LoginPage mode="register" />, { route: '/cadastro' });
    expect(screen.queryByPlaceholderText('João Silva')).toBeNull();
    authState.loading = false;
    rerender(<LoginPage mode="register" />);
    expect(screen.getByPlaceholderText('João Silva')).toBeVisible();
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('mostra os planos sem montar o cadastro quando o período de teste terminou', async () => {
    authState.user = { id: 'owner', role: 'OWNER' } as StaffMember;
    subscriptionsMeMock.mockResolvedValueOnce({
      trial: { isExpired: true },
      plans: [{ id: 'plan', name: 'Plano', price: 10, billingCycle: 'MONTHLY' }],
    });
    const { container } = renderWithProviders(<LoginPage mode="register" />, { route: '/cadastro' });
    expect(await screen.findByRole('dialog', { name: /período de teste encerrado/i })).toBeVisible();
    expect(container.querySelector('form')).toBeNull();
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('ignora a assinatura que chega depois de a sessão terminar', async () => {
    authState.user = { id: 'owner', role: 'OWNER' } as StaffMember;
    let finish!: () => void;
    subscriptionsMeMock.mockReturnValueOnce(new Promise(resolve => {
      finish = () => resolve({ subscription: { status: 'ACTIVE' } });
    }));
    const { rerender } = renderWithProviders(<LoginPage />, { route: '/login' });
    authState.user = null;
    rerender(<LoginPage />);
    await act(async () => { finish(); });
    expect(navigateMock).not.toHaveBeenCalled();
    expect(screen.getByPlaceholderText('seu@email.com')).toBeInTheDocument();
  });

  it('renderiza passo 1 do cadastro com campos de acesso', () => {
    renderWithProviders(<LoginPage mode="register" />, { route: '/cadastro' });
    expect(screen.getByPlaceholderText('João Silva')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('000.000.000-00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continuar/i })).toBeInTheDocument();
  });

  const fillRegisterAndSubmit = async () => {
    fireEvent.focus(screen.getByPlaceholderText('seu@email.com'));
    fireEvent.change(screen.getByPlaceholderText('João Silva'), {
      target: { value: 'João Silva' },
    });
    fireEvent.change(screen.getByPlaceholderText('seu@email.com'), {
      target: { value: 'caio@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('000.000.000-00'), {
      target: { value: '52998224725' },
    });
    fireEvent.focus(screen.getByPlaceholderText('Crie uma senha segura'));
    fireEvent.change(screen.getByPlaceholderText('Crie uma senha segura'), {
      target: { value: 'senha123' },
    });
    // Aceites são da etapa 1 (junto com a criação da conta).
    fireEvent.click(screen.getByLabelText(/li e aceito os termos de uso/i));
    fireEvent.click(screen.getByLabelText(/concordo que meus dados sejam usados/i));
    fireEvent.click(screen.getByRole('button', { name: /continuar/i }));

    // Etapa 2 — segmento obrigatório.
    await waitFor(() => {
      expect(screen.getByRole('radio', { name: /barbearia/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('radio', { name: /barbearia/i }));
    fireEvent.click(screen.getByRole('button', { name: /continuar/i }));

    // Etapa 3 — dados do negócio (placeholder no vocabulário do segmento).
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Nome da sua barbearia')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByPlaceholderText('Nome da sua barbearia'), {
      target: { value: 'Barbearia Teste' },
    });
    fireEvent.change(screen.getByPlaceholderText('(11) 99999-9999'), {
      target: { value: '(11) 99999-9999' },
    });
    fireEvent.change(screen.getByPlaceholderText('São Paulo'), {
      target: { value: 'São Paulo' },
    });

    registerMock.mockImplementation(async () => {
      authState.user = {
        id: 'owner-1',
        name: 'João Silva',
        email: 'caio@example.com',
        role: 'OWNER',
      } as StaffMember;
      return { ok: true };
    });
    fireEvent.click(screen.getByRole('button', { name: /criar minha conta/i }));
  };

  it('após cadastro por e-mail mostra tela de confirmação e não redireciona', async () => {
    renderWithProviders(<LoginPage mode="register" />, { route: '/cadastro' });
    await fillRegisterAndSubmit();

    await waitFor(() => {
      expect(screen.getByText('Confira seu e-mail')).toBeInTheDocument();
    });
    expect(screen.getByText(/caio@example\.com/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reenviar link/i })).toBeInTheDocument();
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('permite reenviar o link de verificação e continuar para o painel', async () => {
    renderWithProviders(<LoginPage mode="register" />, { route: '/cadastro' });
    await fillRegisterAndSubmit();

    await waitFor(() => {
      expect(screen.getByText('Confira seu e-mail')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /reenviar link/i }));
    await waitFor(() => {
      expect(resendVerificationMock).toHaveBeenCalledWith('token-123');
      expect(screen.getByText(/link reenviado/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /já confirmei, entrar no painel/i }));
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalled();
    });
  });
});

describe('LoginPage (segurança do deep link)', () => {
  beforeEach(() => {
    authState = { user: null, loading: false };
    hasStoredSessionMock = false;
    savedAccountsMock = [];
    navigateMock.mockReset();
    subscriptionsMeMock.mockReset();
    subscriptionsMeMock.mockRejectedValue(new Error('offline'));
  });

  it('recusa deep link externo construído com barra invertida (open redirect)', async () => {
    authState = {
      loading: false,
      user: {
        id: 'owner-1',
        name: 'Caio',
        email: 'caio@example.com',
        role: 'OWNER',
      } as StaffMember,
    };

    renderWithProviders(<LoginPage />, {
      route: '/login',
      entryState: { from: { pathname: '/\\evil.com' } },
    });

    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalled();
    });
    expect(navigateMock).not.toHaveBeenCalledWith('/\\evil.com', { replace: true });
  });
});

describe('LoginPage (sessão persistente)', () => {
  beforeEach(resetLoginPageMocks);

  it('"manter conectado" ligado por padrão e controla a persistência enviada ao login', async () => {
    loginMock.mockResolvedValue({ ok: true });
    renderWithProviders(<LoginPage />, { route: '/login' });

    fireEvent.change(screen.getByPlaceholderText(/seu@email\.com/i), {
      target: { value: 'caio@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Sua senha'), { target: { value: 'senhaForte123' } });

    expect(screen.getByLabelText(/manter conectado/i)).toBeChecked();

    fireEvent.click(screen.getAllByRole('button', { name: /entrar/i })[0]);
    await waitFor(() => expect(loginMock).toHaveBeenCalledTimes(1));
    expect(loginMock.mock.calls[0][3]).toBe(true);

    fireEvent.click(screen.getByLabelText(/manter conectado/i));
    expect(screen.getByLabelText(/manter conectado/i)).not.toBeChecked();

    fireEvent.click(screen.getAllByRole('button', { name: /entrar/i })[0]);
    await waitFor(() => expect(loginMock).toHaveBeenCalledTimes(2));
    expect(loginMock.mock.calls[1][3]).toBe(false);
  });

  it('clique na conta salva troca de sessão sem pedir senha', async () => {
    savedAccountsMock = [{ id: 'user-9', name: 'Caio', email: 'caio@example.com' }];
    loginWithSavedAccountMock.mockResolvedValue({ ok: true });

    renderWithProviders(<LoginPage />, { route: '/login' });

    expect(await screen.findByText(/acessos recentes/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /caio@example\.com/i }));

    await waitFor(() => expect(loginWithSavedAccountMock).toHaveBeenCalledWith('user-9'));
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('pede só a senha da conta escolhida e permite voltar aos outros acessos', async () => {
    savedAccountsMock = [
      { id: 'user-1', name: 'Ana', email: 'ana@example.com' },
      { id: 'user-2', name: 'Bia', email: 'bia@example.com' },
    ];
    const message = 'Confirme sua senha para continuar.';
    loginWithSavedAccountMock.mockImplementationOnce(async () => {
      savedAccountsMock = savedAccountsMock.slice(0, 1);
      return { ok: false, reauthenticate: true, message };
    });
    renderWithProviders(<LoginPage />, { route: '/login' });
    fireEvent.click(screen.getByRole('button', { name: /bia@example\.com/i }));

    expect(await screen.findByDisplayValue('bia@example.com')).toBeVisible();
    expect(screen.getByText(message)).toHaveAttribute('role', 'status');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const password = screen.getByPlaceholderText('Sua senha');
    expect(password).toHaveValue('');
    expect(password).toHaveFocus();
    expect(loginMock).not.toHaveBeenCalled();
    fireEvent.change(password, { target: { value: 'senha-anterior' } });
    fireEvent.click(screen.getByRole('button', { name: /voltar aos acessos recentes/i }));
    expect(await screen.findByRole('button', { name: /ana@example\.com/i })).toBeInTheDocument();
    expect(screen.queryByText('bia@example.com')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /usar outra conta/i }));
    expect(await screen.findByPlaceholderText('seu@email.com')).toHaveValue('');
    expect(screen.getByPlaceholderText('Sua senha')).toHaveValue('');
    expect(screen.queryByText(message)).not.toBeInTheDocument();
  });

  it('mantém o acesso recente disponível para nova tentativa em erro temporário', async () => {
    savedAccountsMock = [{ id: 'user-1', name: 'Ana', email: 'ana@example.com' }];
    loginWithSavedAccountMock.mockResolvedValueOnce({ ok: false, message: 'Servidor indisponível.' });
    renderWithProviders(<LoginPage />, { route: '/login' });
    fireEvent.click(screen.getByRole('button', { name: /ana@example\.com/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Servidor indisponível.');
    expect(screen.getByRole('button', { name: /ana@example\.com/i })).toBeEnabled();
    expect(screen.queryByPlaceholderText('Sua senha')).not.toBeInTheDocument();
  });
});
