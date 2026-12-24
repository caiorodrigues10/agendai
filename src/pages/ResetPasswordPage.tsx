import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../infra/authApi';
import { getErrorMessage } from '../utils/errorMessage';
import { getPendingResetToken } from '../utils/resetTokenUrl';
import {
  meetsNewPasswordPolicy,
  NEW_PASSWORD_RULE_HINT,
} from '../utils/passwordPolicy';
import { Logo } from '../components/ui/Logo';
import { ThemeToggle } from '../components/infra/ThemeToggle';
import { PasswordInput } from '../components/ui/PasswordInput';
import { SectionError } from '../components/patterns/states/SectionError';
import {
  LuArrowRight as ArrowRight,
  LuLockKeyhole as LockKeyhole,
  LuCircleAlert as AlertCircle,
  LuLoaderCircle as Loader2,
} from 'react-icons/lu';

/** Mobile: conteúdo no topo (o teclado não empurra o layout) e respeitando a área segura. */
const pageClass =
  'min-h-dvh bg-bg flex items-start sm:items-center justify-center px-5 pt-[calc(env(safe-area-inset-top)+4rem)] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-4 relative';

const toggleClass = 'absolute right-4 top-[calc(env(safe-area-inset-top)+0.75rem)] sm:top-4';

/** Mobile: sem "cartão" (borda, sombra e fundo só a partir de sm). */
const cardClass =
  'w-full max-w-[420px] max-sm:bg-transparent sm:rounded-3xl sm:border sm:border-border sm:bg-surface sm:shadow-2xl';

const primaryBtnClass =
  'w-full min-h-12 max-sm:min-h-14 py-4 bg-accent text-accent-fg hover:bg-accent-hover shadow-lg shadow-accent/20 rounded-xl font-bold text-xs max-sm:text-sm uppercase tracking-widest flex items-center justify-center gap-3 transition-all duration-300 disabled:opacity-60';

/**
 * Teclado virtual: ao focar um campo no mobile/tablet, rola até ele ficar visível
 * (espera a animação do teclado). Protegido para jsdom (sem matchMedia/scrollIntoView).
 */
const handleFieldFocus = (e: React.FocusEvent<HTMLElement>) => {
  const target = e.target;
  if (!(target instanceof HTMLInputElement)) return;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 1024px)').matches) return;
  const reduceMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.setTimeout(() => {
    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }, 300);
};

/** Check que se desenha: o círculo primeiro, depois o traço (estilos em index.css). */
const SuccessCheck: React.FC = () => (
  <svg viewBox="0 0 80 80" aria-hidden="true" className="success-check mx-auto mb-4 h-20 w-20 text-success">
    <circle className="success-check__fill" cx="40" cy="40" r="36" fill="currentColor" opacity="0.12" />
    <circle
      className="success-check__ring"
      cx="40" cy="40" r="36" pathLength={1}
      fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"
      transform="rotate(-90 40 40)"
    />
    <path
      className="success-check__mark"
      d="M25 41.5 35.5 52 56 30" pathLength={1}
      fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"
    />
  </svg>
);

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // Captura uma única vez: no browser real o entry já removeu o ?token= da URL
  // (o valor fica em memória); nos testes/MemoryRouter ele ainda está na URL.
  const [token] = useState(
    () => searchParams.get('token') ?? getPendingResetToken() ?? ''
  );

  // Remove o ?token= da URL do router logo após montar — em memória o token já
  // foi capturado acima; a URL limpa evita vazamento em analytics/referer/logs.
  useEffect(() => {
    if (!searchParams.get('token')) return;
    const next = new URLSearchParams(searchParams);
    next.delete('token');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const passwordsMatch = useMemo(
    () => newPassword.length > 0 && newPassword === confirmPassword,
    [newPassword, confirmPassword]
  );

  // O back exige token com mínimo de 32 caracteres (Zod min(32)) e senha nova
  // com 8+ caracteres, 1 letra e 1 número (política de senha nova).
  const isValid =
    token.length >= 32 &&
    meetsNewPasswordPolicy(newPassword) &&
    passwordsMatch;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    setSubmitting(true);
    setError(null);
    try {
      await authApi.resetPassword(token, newPassword);
      setSuccess(true);
    } catch (err: unknown) {
      setError(
        getErrorMessage(
          err,
          'Token inválido ou expirado. Solicite um novo link de redefinição.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Redirect automático após o sucesso — com cleanup para não navegar em dobro
  // se o usuário clicar em "Ir para o login" antes dos 3s.
  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => navigate('/login'), 3000);
    return () => clearTimeout(timer);
  }, [success, navigate]);

  if (!token) {
    return (
      <div className={pageClass}>
        <div className={toggleClass}>
          <ThemeToggle />
        </div>
        <div className={`${cardClass} py-2 text-center sm:p-8`}>
          <div className="mb-6 flex flex-col items-center gap-4">
            <Logo size="md" />
          </div>
          <AlertCircle size={32} className="text-danger mx-auto mb-4" />
          <h1 className="text-lg font-bold text-text-primary mb-2">Link inválido</h1>
          <p className="text-sm text-text-muted mb-6">
            Este link de redefinição de senha é inválido. Solicite um novo link.
          </p>
          <button
            type="button"
            onClick={() => navigate('/esqueci-senha')}
            className={primaryBtnClass}
          >
            Solicitar novo link <ArrowRight size={14} />
          </button>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className={pageClass}>
        <div className={toggleClass}>
          <ThemeToggle />
        </div>
        <div className={`${cardClass} py-2 text-center sm:p-8`}>
          <div className="mb-6 flex flex-col items-center gap-4">
            <Logo size="md" />
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-bg border border-border">
              <LockKeyhole size={10} className="text-text-muted" />
              <span className="text-2xs font-bold text-text-muted uppercase tracking-widest">
                Senha redefinida
              </span>
            </div>
          </div>
          <SuccessCheck />
          <h1 className="text-lg font-bold text-text-primary mb-2">Senha alterada com sucesso!</h1>
          <p className="text-sm text-text-muted leading-relaxed mb-6">
            Você será redirecionado para a tela de login em alguns segundos.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className={primaryBtnClass}
          >
            Ir para o login <ArrowRight size={14} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={pageClass}>
      <div className={toggleClass}>
        <ThemeToggle />
      </div>
      <div className={`${cardClass} relative flex flex-col sm:overflow-hidden`}>
        <div
          className="hidden h-1 w-full opacity-80 sm:block"
          style={{
            background: 'linear-gradient(to right, transparent, #00c2b3, transparent)',
          }}
        />
        <div className="flex flex-col items-center py-2 sm:p-8">
          <div className="mb-6 flex flex-col items-center gap-4">
            <button type="button" onClick={() => navigate('/login')} className="min-h-11 cursor-pointer lg:min-h-0">
              <Logo size="md" />
            </button>
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-bg border border-border">
              <LockKeyhole size={10} className="text-text-muted" />
              <h1 className="text-2xs font-bold text-text-muted uppercase tracking-widest">
                Redefinir senha
              </h1>
            </div>
          </div>

          {error && <SectionError message={error} className="w-full mb-4" />}

          <form onSubmit={handleSubmit} onFocusCapture={handleFieldFocus} className="w-full space-y-6">
            <div className="space-y-4">
              <p className="text-xs sm:text-2xs text-text-muted text-center leading-relaxed">
                Crie uma nova senha segura para sua conta.
              </p>

              <div className="space-y-1">
                <label
                  htmlFor="reset-new-password"
                  className="text-2xs font-bold uppercase tracking-wider text-accent"
                >
                  Nova senha
                </label>
                <PasswordInput
                  id="reset-new-password"
                  autoComplete="new-password"
                  enterKeyHint="next"
                  showStrength
                  showPassword={showPassword}
                  onToggleShow={() => setShowPassword(v => !v)}
                  placeholder={NEW_PASSWORD_RULE_HINT}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                />
                <p className="text-2xs text-text-muted">{NEW_PASSWORD_RULE_HINT}</p>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reset-confirm-password"
                  className="text-2xs font-bold uppercase tracking-wider text-accent"
                >
                  Confirmar nova senha
                </label>
                <PasswordInput
                  id="reset-confirm-password"
                  autoComplete="new-password"
                  enterKeyHint="go"
                  showPassword={showPassword}
                  onToggleShow={() => setShowPassword(v => !v)}
                  placeholder="Repita a nova senha"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  error={
                    confirmPassword.length > 0 && !passwordsMatch
                      ? 'As senhas não coincidem'
                      : undefined
                  }
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !isValid}
              className={primaryBtnClass}
            >
              {submitting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <>
                  Redefinir senha <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>

          <button
            type="button"
            onClick={() => navigate('/esqueci-senha')}
            className="mt-4 inline-flex min-h-11 items-center text-xs sm:text-2xs text-text-muted hover:text-accent transition-colors"
          >
            Solicitar um novo link
          </button>
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;