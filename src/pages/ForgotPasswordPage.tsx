import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../infra/authApi';
import { getRecaptchaToken } from '../utils/recaptcha';
import { getErrorMessage } from '../utils/errorMessage';
import { Logo } from '../components/ui/Logo';
import { RecaptchaNotice } from '../components/patterns/RecaptchaNotice';
import { ThemeToggle } from '../components/infra/ThemeToggle';
import { SectionError } from '../components/patterns/states/SectionError';
import {
  LuArrowRight as ArrowRight,
  LuLockKeyhole as LockKeyhole,
  LuMail as Mail,
  LuLoaderCircle as Loader2,
  LuCircleCheck as CheckCircle,
} from 'react-icons/lu';

const inputClass = (hasError: boolean) =>
  `w-full min-h-12 bg-bg border rounded-xl py-3 pl-10 pr-4 text-text-primary text-sm
   outline-none transition-all placeholder:text-text-muted
   focus:shadow-[0_0_15px_rgba(16,185,129,0.15)]
   ${hasError
    ? 'border-danger/40 text-danger focus:border-danger'
    : 'border-border focus:border-accent/50 hover:border-border-strong'
  }`;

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

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!isValidEmail) return;
    setSubmitting(true);
    setError(null);
    try {
      const token = await getRecaptchaToken('forgot_password');
      await authApi.forgotPassword(trimmedEmail, token);
      setSuccess(true);
    } catch (err) {
      // O back responde 200 genérico para e-mail inexistente (anti-enumeração);
      // qualquer erro aqui é infra/rate-limit/recaptcha — precisa ficar visível.
      setError(getErrorMessage(err, 'Não foi possível enviar. Tente novamente.'));
    } finally {
      setSubmitting(false);
    }
  };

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
                E-mail enviado
              </span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
            <CheckCircle size={24} className="text-success" />
          </div>
          <h1 className="text-lg font-bold text-text-primary mb-2">
            Verifique sua caixa de entrada
          </h1>
          <p className="text-sm text-text-muted leading-relaxed mb-6 break-words">
            Se o e-mail <strong className="text-text-secondary break-all">{email}</strong> estiver cadastrado,
            enviaremos instruções para redefinir sua senha.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className={primaryBtnClass}
          >
            Voltar ao login <ArrowRight size={14} />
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
                Recuperar senha
              </h1>
            </div>
          </div>

          {error && <SectionError message={error} className="w-full mb-4" />}

          <form
            onSubmit={handleEmailSubmit}
            onFocusCapture={handleFieldFocus}
            className="w-full space-y-6"
          >
            <div className="space-y-4">
              <p className="text-xs sm:text-2xs text-text-muted text-center leading-relaxed">
                Informe o e-mail associado à sua conta para recuperar sua senha.
              </p>
              <div className="space-y-1">
                <label
                  htmlFor="forgot-password-email"
                  className="text-2xs font-bold uppercase tracking-wider text-accent"
                >
                  E-mail
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail
                      size={16}
                      className="text-text-muted group-focus-within:text-accent transition-colors"
                    />
                  </div>
                  <input
                    id="forgot-password-email"
                    type="email"
                    className={inputClass(Boolean(error))}
                    aria-invalid={Boolean(error)}
                    placeholder="seu@email.com"
                    autoComplete="email"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="send"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={!isValidEmail || submitting}
              className={primaryBtnClass}
            >
              {submitting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <>
                  Enviar instruções <ArrowRight size={14} />
                </>
              )}
            </button>

            <RecaptchaNotice />
          </form>

          <button
            type="button"
            onClick={() => navigate('/login')}
            className="mt-4 inline-flex min-h-11 items-center text-xs sm:text-2xs text-text-muted hover:text-accent transition-colors lg:min-h-0"
          >
            Voltar ao login
          </button>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;