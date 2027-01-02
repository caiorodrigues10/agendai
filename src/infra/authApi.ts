import { apiClient } from './apiClient';
import type { BusinessSegment, TargetAudience } from '@/shared/segments';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  barbershopId?: string;
  emailVerified?: boolean;
  active?: boolean;
  createdAt?: string;
  /** Permissões de funcionário (EMPLOYEE). OWNER/MASTER_ADMIN: indefinido (acesso total implícito). */
  permissions?: string[];
  /** Permissões internas do painel master (MASTER_ADMIN). Vazio = acesso total. */
  internalPermissions?: string[];
}

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken?: string;
}

export interface RegisterPayload {
  ownerName: string;
  email: string;
  password: string;
  cpf: string;
  barbershopName: string;
  whatsapp: string;
  /** Obrigatório no form; opcional na API (compat com cliente antigo). */
  businessSegment?: BusinessSegment;
  /** Visual escolhido no cadastro (cabeleireiro e manicure). */
  themePreset?: string;
  /** Texto livre quando o segmento é OTHER. O backend normaliza e corta em 80. */
  businessSegmentOther?: string | null;
  /** Público atendido. Em PETSHOP não se aplica e o backend recusa. */
  targetAudience?: TargetAudience | null;
  address?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  cnpj?: string;
  referralCode?: string;
  termsVersion: string;
  termsAccepted: boolean;
  marketingOptIn?: boolean;
  lgpdConsent: boolean;
  schedule?: { dayOfWeek: number; isOpen: boolean; openTime: string; closeTime: string }[];
  serviceAreas?: ('HAIR' | 'NAILS' | 'LASH')[];
}

export type RegisterWithGooglePayload = Omit<RegisterPayload, 'email' | 'password'> & {
  idToken: string;
};

export type SessionStatus = 'active' | 'revoked' | 'expired';

export interface MySession {
  id: string;
  deviceLabel: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  status: SessionStatus;
  revokedAt: string | null;
  revokedReason: string | null;
  current: boolean;
}

/** Número que pode receber o código de senha; o servidor só entrega mascarado. */
export interface RecoveryNumber {
  id: string;
  masked: string;
  kind: 'account' | 'main' | 'extra';
}

export const authApi = {
  login: (email: string, password: string, recaptchaToken?: string, rememberMe = true) =>
    apiClient<AuthResponse>('/api/auth/login', 'POST', { email, password, recaptchaToken, rememberMe }),
  register: (payload: RegisterPayload & { recaptchaToken?: string }) =>
    apiClient<AuthResponse>('/api/auth/register', 'POST', payload),
  registerWithGoogle: (payload: RegisterWithGooglePayload & { recaptchaToken?: string }) =>
    apiClient<AuthResponse>('/api/auth/register-google', 'POST', payload),
  checkCpf: (cpf: string) =>
    apiClient<{ success: boolean; data: { available: boolean } }>(
      `/api/auth/check-cpf?cpf=${encodeURIComponent(cpf)}`,
      'GET'
    ),
  refresh: (refreshToken?: string) =>
    apiClient<AuthResponse>('/api/auth/refresh', 'POST', { refreshToken }),
  me: (token: string) => apiClient<{ user: AuthUser }>('/api/auth/me', 'GET', undefined, token, { retried: true }),
  logout: (token: string) =>
    apiClient<{ message: string }>('/api/auth/logout', 'POST', undefined, token, {
      signal: AbortSignal.timeout?.(10_000),
    }),
  googleLogin: (idToken: string) =>
    apiClient<AuthResponse>('/api/auth/google', 'POST', { idToken }),
  sendPhoneCode: (phone: string, recaptchaToken?: string) =>
    apiClient<{ success: boolean }>('/api/auth/phone/send-code', 'POST', { phone, recaptchaToken }),
  verifyPhoneCode: (phone: string, code: string) =>
    apiClient<({ registered: true } & AuthResponse) | { registered: false }>('/api/auth/phone/verify', 'POST', { phone, code }),
  forgotPassword: (email: string, recaptchaToken?: string) =>
    apiClient<{ message: string }>('/api/auth/forgot-password', 'POST', { email, recaptchaToken }),
  recoveryNumbers: (email: string, recaptchaToken?: string) =>
    apiClient<{ numbers: RecoveryNumber[] }>('/api/auth/forgot-password/whatsapp/numbers', 'POST', { email, recaptchaToken }),
  forgotPasswordWhatsApp: (email: string, recaptchaToken?: string, numberId?: string) =>
    apiClient<{ message: string }>('/api/auth/forgot-password/whatsapp', 'POST', { email, recaptchaToken, numberId }),
  confirmRecoveryCode: (email: string, code: string) =>
    apiClient<{ resetToken: string }>('/api/auth/forgot-password/whatsapp/confirm', 'POST', { email, code }),
  resetPassword: (token: string, newPassword: string) =>
    apiClient<{ message: string }>('/api/auth/reset-password', 'POST', { token, newPassword }),
  /** Convite de dono de salão (página pública /convite/:token). */
  acceptInvite: (token: string, newPassword: string) =>
    apiClient<{ success: boolean; message: string }>('/api/auth/accept-invite', 'POST', {
      token,
      newPassword,
    }),
  switchAccount: (userId: string) =>
    apiClient<AuthResponse>('/api/auth/switch-account', 'POST', { userId }),
  forgetAccount: (userId: string) =>
    apiClient<{ message: string }>('/api/auth/forget-account', 'POST', { userId }),
  resendVerification: (token: string) =>
    apiClient<{ success: boolean; message: string }>('/api/auth/resend-verification', 'POST', {}, token),
  verificationNumbers: (token: string) =>
    apiClient<{ numbers: RecoveryNumber[] }>('/api/auth/verify-whatsapp/numbers', 'GET', undefined, token),
  sendWhatsAppCode: (token: string, numberId?: string) =>
    apiClient<{ phoneHint: string; resendInSeconds: number }>('/api/auth/verify-whatsapp/send', 'POST', { numberId }, token),
  confirmWhatsAppCode: (code: string, token: string) =>
    apiClient<{ success: boolean }>('/api/auth/verify-whatsapp/confirm', 'POST', { code }, token),
  mySessions: (token: string) =>
    apiClient<{ success: boolean; data: MySession[] }>('/api/auth/sessions', 'GET', undefined, token),
  revokeMySession: (id: string, payload: { reason?: string; confirmSelf?: boolean }, token: string) =>
    apiClient<{ success: boolean; data: { id: string; revoked: boolean; current: boolean } }>(
      `/api/auth/sessions/${id}`,
      'DELETE',
      payload,
      token
    ),
  /** Encerra todas as outras sessões, mantendo a atual ("Encerrar todos os outros dispositivos"). */
  revokeOtherSessions: (payload: { reason?: string }, token: string) =>
    apiClient<{ success: boolean; data: { revoked: number; currentKept: boolean } }>(
      '/api/auth/sessions/revoke-others',
      'POST',
      payload,
      token
    ),
};
