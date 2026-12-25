import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { authApi, type AuthResponse, RegisterPayload, RegisterWithGooglePayload } from '../infra/authApi';
import { authStorage, SwitchOrigin } from '../infra/authStorage';
import { disconnectPushOnLogout, verifyDeviceAccount } from '../infra/pushDevice';
import { impersonationStorage, ImpersonationStartPayload } from '../infra/impersonationStorage';
import { ApiError, refreshAccessToken } from '../infra/apiClient';
import { organizationsApi } from '../infra/organizationsApi';
import { getErrorMessage, isNetworkError } from '../utils/errorMessage';
import { StaffMember } from '../types';
import { usersApi } from '../infra/usersApi';
import { useBarbershopFilters } from './BarbershopFiltersContext';
import { BLOCK_INFO_STORAGE_KEY } from '../utils/accessBlockedStorage';

export type AuthResult = { ok: true; message?: string } | { ok: false; message: string; reauthenticate?: boolean };

interface AuthContextValue {
  user: StaffMember | null;
  loading: boolean;
  restoreFailed: boolean;
  retrySession: () => void;
  login: (email: string, password: string, recaptchaToken?: string, rememberMe?: boolean) => Promise<AuthResult>;
  loginWithGoogle: (idToken: string) => Promise<AuthResult>;
  loginWithPhone: (phone: string, code: string) => Promise<AuthResult & { unregistered?: boolean }>;
  loginWithSavedAccount: (userId: string) => Promise<AuthResult>;
  forgetSavedAccount: (userId: string) => Promise<void>;
  register: (data: RegisterPayload & { recaptchaToken?: string }) => Promise<AuthResult>;
  registerWithGoogle: (data: RegisterWithGooglePayload & { recaptchaToken?: string }) => Promise<AuthResult>;
  logout: () => void;
  hasRole: (roles: StaffMember['role'][]) => boolean;
  updateUserAvatar: (avatarUrl: string | null) => void;
  updateUserProfile: (payload: { email?: string; currentPassword?: string; newPassword?: string }) => Promise<void>;
  refreshUser: () => Promise<void>;
  /** Troca o salão ativo da sessão (Multiunidades → "Acessar"). */
  switchShop: (orgId: string, barbershopId: string) => Promise<AuthResult>;
  /** Volta para o salão de origem gravado na primeira troca. */
  switchBack: () => Promise<AuthResult>;
  /** Sessão original gravada na primeira troca; null = nunca trocou. */
  switchOrigin: SwitchOrigin | null;
  /** Salão sob visão temporária (impersonation); null = sem sessão temporária. */
  impersonationShop: { id: string; name: string } | null;
  /** Entra na sessão somente-leitura de 30min devolvida por /admin/accounts/:id/impersonate. */
  startImpersonation: (payload: ImpersonationStartPayload) => void;
  /** Encerra a sessão temporária e restaura o master (nunca chama logout no backend). */
  exitImpersonation: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const isTemporaryAuthError = (err: unknown) =>
  err instanceof ApiError &&
  (err.statusCode === 0 ||
    err.code === 'NETWORK_ERROR' ||
    err.code === 'AUTH_REFRESH_BLOCKED' ||
    err.statusCode === 429 ||
    err.statusCode >= 500);

// Evita spinner infinito no boot quando o backend não responde: após o
// timeout, o erro é tratado como temporário (mantém sessão local em cache).
const AUTH_BOOT_TIMEOUT_MS = 10_000;
const withAuthBootTimeout = <T,>(promise: Promise<T>, ms = AUTH_BOOT_TIMEOUT_MS): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      timer = setTimeout(
        () => reject(new ApiError('Tempo esgotado ao carregar a sessão.', 0, 'NETWORK_ERROR')),
        ms,
      );
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
};

const normalizeRole = (role: unknown): StaffMember['role'] => {
  const normalized = typeof role === 'string' ? role.toUpperCase() : role;
  return (normalized === 'ADMIN' ? 'MASTER_ADMIN' : normalized) as StaffMember['role'];
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const normalizeUser = (u: unknown): StaffMember => {
    const raw = u as StaffMember;
    return { ...raw, role: normalizeRole(raw.role) };
  };

  const [user, setUser] = useState<StaffMember | null>(() => {
    const stored = authStorage.getAccessToken() && authStorage.getUser();
    return stored ? normalizeUser(stored) : null;
  });
  const [loading, setLoading] = useState(true);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retrySession = useCallback(() => {
    setRestoreFailed(false);
    setLoading(true);
    setAttempt(current => current + 1);
  }, []);
  useEffect(() => {
    if (!restoreFailed) return;
    window.addEventListener('online', retrySession);
    const timer = attempt === 0 ? window.setTimeout(retrySession, 1500) : undefined;
    return () => {
      window.removeEventListener('online', retrySession);
      window.clearTimeout(timer);
    };
  }, [attempt, restoreFailed, retrySession]);
  // O logout apaga o cookie na resposta. O próximo login precisa ser enviado depois dela.
  const pendingLogout = useRef<Promise<unknown> | null>(null);
  // Provider fica dentro de BarbershopFiltersProvider: dá para trocar o tenant
  // direto daqui (limpa e recarrega dados ligados ao barbershopId).
  const { setBarbershopId } = useBarbershopFilters();
  const [switchOrigin, setSwitchOrigin] = useState<SwitchOrigin | null>(() => authStorage.getSwitchOrigin());
  const [impersonationShop, setImpersonationShop] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const revision = authStorage.getRevision();
    const isCurrent = () => !cancelled && revision === authStorage.getRevision();
    const init = async () => {
      const token = authStorage.getAccessToken();
      const cachedUser = authStorage.getUser();
      let success = false;

      if (token) {
        try {
          const me = await withAuthBootTimeout(authApi.me(token));
          if (!isCurrent()) return;
          setUser(normalizeUser(me.user));
          authStorage.setUser(me.user, authStorage.isPersistent());
          success = true;
        } catch (err) {
          if (!isCurrent()) return;
          // Erros de rede / rate limit / backend indisponível: mantém sessão
          // local em vez de forçar logout — evita expulsar o usuário por
          // instabilidade temporária.
          if (isTemporaryAuthError(err)) {
            if (cachedUser) {
              setUser(normalizeUser(cachedUser));
              success = true;
            }
          }
          // 401 / token expirado → fluxo de refresh abaixo
        }
      }

      if (success) return;

      // Uma nova aba ou a limpeza parcial dos dados locais pode deixar só
      // o cookie HttpOnly. Só o servidor pode validar essa sessão.
      const privateRoute = /^\/(app|master|checkout)(?:\/|$)/.test(window.location.pathname);
      const hasSessionHint = Boolean(token || authStorage.getRefreshToken() || cachedUser || authStorage.getRememberMe());
      if (authStorage.wasSignedOut() || (!hasSessionHint && !privateRoute)) {
        setUser(null);
        return;
      }
      try {
        const refreshed = await refreshAccessToken();
        if (!isCurrent()) return;
        const refreshedUser = authStorage.getUser();
        if (refreshed && !refreshedUser) {
          setRestoreFailed(true);
          return;
        }
        setUser(refreshed && refreshedUser ? normalizeUser(refreshedUser) : null);
      } catch {
        if (!isCurrent()) return;
        // O 401 definitivo já é tratado pelo apiClient. Falha de transporte
        // não apaga o perfil nem libera uma página privada só com dados locais.
        setRestoreFailed(true);
      }
    };
    void init().finally(() => { if (!cancelled) setLoading(false); });

    // Refresh periódico: renova o access token a cada 14 minutos para
    // evitar que a sessão expire durante uso ativo do painel.
    const REFRESH_INTERVAL_MS = 14 * 60 * 1000;
    const periodicRefresh = setInterval(() => {
      const refreshToken = authStorage.getRefreshToken();
      if (!refreshToken && !authStorage.hasStoredSession()) return;
      void refreshAccessToken().catch(() => {
        // Falha silenciosa: o próximo 401 acionará refresh via apiClient
      });
    }, REFRESH_INTERVAL_MS);

    // Escuta evento disparado pelo apiClient quando refresh falha
    const onSessionExpired = () => {
      void disconnectPushOnLogout(null).catch(() => undefined);
      setRestoreFailed(false);
      setUser(null);
    };
    window.addEventListener('agendai:session-expired', onSessionExpired);
    return () => {
      cancelled = true;
      window.removeEventListener('agendai:session-expired', onSessionExpired);
      clearInterval(periodicRefresh);
    };
  }, [attempt]);

  useEffect(() => {
    if (loading || !user?.id || impersonationShop) return;
    const controller = new AbortController();
    const isOwner = user.role === 'OWNER' && Boolean(user.barbershopId);
    void verifyDeviceAccount(isOwner, controller.signal).catch(() => undefined);
    return () => controller.abort();
  }, [loading, user?.id, user?.role, user?.barbershopId, impersonationShop]);

  const persistSession = (resp: AuthResponse, rememberMe?: boolean) => {
    const effectiveRememberMe = rememberMe ?? authStorage.getRememberMe();
    authStorage.startSession();
    setRestoreFailed(false);
    authStorage.setTokens(resp.accessToken, resp.refreshToken, effectiveRememberMe);
    authStorage.setUser(resp.user, effectiveRememberMe);
    authStorage.setRememberMe(effectiveRememberMe);
    setUser(normalizeUser(resp.user));
    authStorage.upsertSavedAccount({
      id: resp.user.id,
      name: resp.user.name,
      email: resp.user.email,
      avatarUrl: 'avatarUrl' in resp.user && typeof resp.user.avatarUrl === 'string'
        ? resp.user.avatarUrl
        : undefined,
    });
    sessionStorage.removeItem(BLOCK_INFO_STORAGE_KEY);
    // Login = nova sessão no salão do próprio usuário: zera a origem de troca.
    authStorage.clearSwitchOrigin();
    setSwitchOrigin(null);
  };

  const login = async (email: string, password: string, recaptchaToken?: string, rememberMe = true): Promise<AuthResult> => {
    try {
      await pendingLogout.current;
      const resp = await authApi.login(email, password, recaptchaToken, rememberMe);
      persistSession(resp, rememberMe);
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiError && err.isAccessBlocked) {
        return { ok: false, message: getErrorMessage(err, err.message) };
      }
      return { ok: false, message: getErrorMessage(err, 'E-mail ou senha inválidos') };
    }
  };

  const loginWithSavedAccount = async (userId: string): Promise<AuthResult> => {
    try {
      await pendingLogout.current;
      const resp = await authApi.switchAccount(userId);
      persistSession(resp, true);
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 401) {
        authStorage.removeSavedAccount(userId);
        return {
          ok: false,
          reauthenticate: true,
          message: 'Entre novamente para confirmar seu acesso neste dispositivo.',
        };
      }
      return { ok: false, message: getErrorMessage(err, 'Não foi possível acessar agora. Tente novamente.') };
    }
  };

  const forgetSavedAccount = async (userId: string): Promise<void> => {
    authStorage.removeSavedAccount(userId);
    await authApi.forgetAccount(userId).catch(() => undefined);
  };

  const loginWithGoogle = async (idToken: string): Promise<AuthResult> => {
    try {
      await pendingLogout.current;
      const resp = await authApi.googleLogin(idToken);
      persistSession(resp, true);
      return { ok: true };
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.statusCode === 404 &&
        err.code === 'GOOGLE_ACCOUNT_NOT_FOUND'
      ) {
        return {
          ok: false,
          message: 'Conta não encontrada. Cadastre-se normalmente com e-mail e senha.',
        };
      }
      return { ok: false, message: getErrorMessage(err, 'Erro ao autenticar com Google.') };
    }
  };

  const loginWithPhone = async (phone: string, code: string): Promise<AuthResult & { unregistered?: boolean }> => {
    try {
      await pendingLogout.current;
      const resp = await authApi.verifyPhoneCode(phone, code);
      if (!resp.registered) return { ok: true, unregistered: true };
      persistSession(resp, true);
      return { ok: true };
    } catch (err) {
      return { ok: false, message: getErrorMessage(err, 'Erro ao entrar com o telefone.') };
    }
  };

  const register = async (data: RegisterPayload & { recaptchaToken?: string }): Promise<AuthResult> => {
    try {
      await pendingLogout.current;
      const resp = await authApi.register(data);
      persistSession(resp, true);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        message: isNetworkError(err)
          ? 'Sem conexão. Nada foi criado.'
          : getErrorMessage(err, 'Não foi possível criar sua conta. Tente novamente.'),
      };
    }
  };

  const registerWithGoogle = async (
    data: RegisterWithGooglePayload & { recaptchaToken?: string }
  ): Promise<AuthResult> => {
    try {
      await pendingLogout.current;
      const resp = await authApi.registerWithGoogle(data);
      persistSession(resp, true);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        message: isNetworkError(err)
          ? 'Sem conexão. Nada foi criado.'
          : getErrorMessage(err, 'Não foi possível criar sua conta com Google. Tente novamente.'),
      };
    }
  };

  const startImpersonation = useCallback((payload: ImpersonationStartPayload) => {
    impersonationStorage.start(payload);
    const raw = payload.user as StaffMember | null;
    if (raw) setUser(normalizeUser(raw));
    setImpersonationShop(payload.shop);
  }, []);

  const exitImpersonation = useCallback(() => {
    impersonationStorage.clear();
    const stored = authStorage.getUser();
    setUser(stored ? normalizeUser(stored) : null);
    setImpersonationShop(null);
  }, []);

  const logout = () => {
    // "Sair" durante um impersonation só encerra a visão temporária:
    // a sessão do master no storage não pode ser destruída.
    if (impersonationStorage.isActive()) {
      exitImpersonation();
      return;
    }
    const token = authStorage.getAccessToken();
    void disconnectPushOnLogout(token).catch(() => undefined);
    if (token) {
      // A limpeza local não depende da rede, mas o backend deve receber a
      // tentativa para invalidar refresh tokens e encerrar a sessão de fato.
      pendingLogout.current = authApi.logout(token).catch(() => undefined);
    }
    authStorage.markSignedOut();
    authStorage.clearTokens();
    authStorage.clearUser();
    sessionStorage.removeItem(BLOCK_INFO_STORAGE_KEY);
    setUser(null);
  };

  const hasRole = (roles: StaffMember['role'][]) => {
    if (!user) return false;
    const normalizedUserRole = user.role.toUpperCase() as StaffMember['role'];
    const normalizedRoles = roles.map(r => r.toUpperCase());
    return normalizedRoles.includes(normalizedUserRole);
  };

  const updateUserAvatar = useCallback((avatarUrl: string | null) => {
    setUser(prev => {
      if (!prev) return prev;
      const updated = { ...prev, avatarUrl };
      authStorage.setUser(updated, authStorage.isPersistent());
      return updated;
    });
  }, []);

  const updateUserProfile = useCallback(async (payload: { email?: string; currentPassword?: string; newPassword?: string }) => {
    const updated = await usersApi.updateMe(payload);
    setUser(prev => {
      if (!prev) return prev;
      const next = { ...prev, ...updated } as StaffMember;
      authStorage.setUser(next, authStorage.isPersistent());
      return next;
    });
  }, []);

  const refreshUser = useCallback(async () => {
    // Nunca sobrescrever o usuário master persistido com dados de uma
    // sessão temporária de impersonation.
    if (impersonationStorage.isActive()) return;
    const currentToken = authStorage.getAccessToken();
    if (!currentToken) return;
    const me = await authApi.me(currentToken);
    setUser(normalizeUser(me.user));
    authStorage.setUser(me.user, authStorage.isPersistent());
  }, []);

  /**
   * Troca o salão ativo da sessão (POST /organizations/:orgId/switch-shop).
   * Persiste o novo access token e o barbershopId em memória + storage e
   * atualiza o tenant dos filtros: o BarbershopContext zera serviços/equipe/
   * feed/configurações e recarrega tudo do salão novo. O refresh devolve o
   * mesmo salão (claim no refresh token), então a troca sobrevive a reload.
   */
  const switchShop = useCallback(
    async (orgId: string, barbershopId: string): Promise<AuthResult> => {
      if (!user) return { ok: false, message: 'Sessão expirada. Faça login novamente.' };
      try {
        const resp = await organizationsApi.switchShop(orgId, barbershopId);
        const nextBarbershopId = resp.user?.barbershopId ?? barbershopId;
        const nextUser = normalizeUser({ ...user, ...resp.user, barbershopId: nextBarbershopId });
        const rememberMe = authStorage.isPersistent();

        authStorage.setTokens(resp.accessToken, undefined, rememberMe);
        authStorage.setUser(nextUser, rememberMe);
        setUser(nextUser);

        // Primeira troca grava a origem; voltar para ela limpa o registro.
        const origin =
          authStorage.getSwitchOrigin() ??
          (user.barbershopId ? { barbershopId: user.barbershopId, orgId } : null);
        if (origin && nextBarbershopId === origin.barbershopId) {
          authStorage.clearSwitchOrigin();
          setSwitchOrigin(null);
        } else if (origin) {
          authStorage.setSwitchOrigin(origin);
          setSwitchOrigin(origin);
        }

        setBarbershopId(nextBarbershopId);
        return { ok: true };
      } catch (err) {
        return { ok: false, message: getErrorMessage(err, 'Não foi possível trocar de salão.') };
      }
    },
    [user, setBarbershopId],
  );

  const switchBack = useCallback(async (): Promise<AuthResult> => {
    const origin = authStorage.getSwitchOrigin();
    if (!origin) {
      return { ok: false, message: 'Não foi possível identificar o salão original.' };
    }
    return switchShop(origin.orgId, origin.barbershopId);
  }, [switchShop]);

  const value = useMemo(
    () => ({ user, loading, restoreFailed, retrySession, login, loginWithGoogle, loginWithPhone, loginWithSavedAccount, forgetSavedAccount, register, registerWithGoogle, logout, hasRole, updateUserAvatar, updateUserProfile, refreshUser, switchShop, switchBack, switchOrigin, impersonationShop, startImpersonation, exitImpersonation }),
    [user, loading, restoreFailed, retrySession, updateUserAvatar, updateUserProfile, refreshUser, switchShop, switchBack, switchOrigin, impersonationShop, startImpersonation, exitImpersonation]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

/** Acesso opcional (sem throw) — para camadas de política que funcionam fora do AuthProvider (ex.: Storybook). */
export const useAuthOptional = () => useContext(AuthContext);
