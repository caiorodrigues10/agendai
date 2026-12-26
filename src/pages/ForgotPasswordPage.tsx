import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi, type RecoveryNumber } from '../infra/authApi';
import { getRecaptchaToken } from '../utils/recaptcha';
import { getErrorMessage } from '../utils/errorMessage';
import { CooldownButton } from '../components/patterns/CooldownButton';
import { useCooldown } from '../hooks/useCooldown';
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
  LuMessageCircle as MessageCircle,
} from 'react-icons/lu';

const KIND_LABEL: Record<RecoveryNumber['kind'], string> = {
  account: 'Seu número',
  main: 'Principal do salão',
  extra: 'Número extra do bot',
};

const METHODS = [
  { id: 'email', label: 'E-mail', Icon: Mail },
  { id: 'whatsapp', label: 'WhatsApp', Icon: MessageCircle },
] as const;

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
  'auth-modern w-full max-w-[420px] max-sm:bg-transparent sm:rounded-3xl sm:border sm:border-border sm:bg-surface sm:shadow-2xl';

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

  const [codeStep, setCodeStep] = useState(false);
  const [code, setCode] = useState('');
  const [method, setMethod] = useState<'email' | 'whatsapp'>('email');
  /** `null` = ainda não buscou os números deste e-mail. */
  const [numbers, setNumbers] = useState<RecoveryNumber[] | null>(null);
  const [numberId, setNumberId] = useState('');
  const chosen = numbers?.find(n => n.id === numberId);
  const emailKey = email.trim().toLowerCase();
  const whatsappCooldown = useCooldown(`recover-wa:${emailKey}`);
  const emailCooldown = useCooldown(`recover-email:${emailKey}`);

  const run = async (action: () => Promise<void>, fallback: string) => {
    setSubmitting(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(getErrorMessage(err, fallback));
    } finally {
      setSubmitting(false);
    }
  };

  const changeEmail = (value: string) => {
    setEmail(value);
    setNumbers(null);
    setNumberId('');
    setError(null);
  };

  const findNumbers = () =>
    run(async () => {
      const token = await getRecaptchaToken('forgot_password');
      const { numbers: found } = await authApi.recoveryNumbers(email.trim(), token);
      setNumbers(found);
      setNumberId(found[0]?.id ?? '');
    }, 'Não foi possível buscar os números. Tente novamente.');

  const sendCode = () =>
    run(async () => {
      const token = await getRecaptchaToken('forgot_password');
      try {
        await authApi.forgotPasswordWhatsApp(email.trim(), token, numberId);
      } catch (err) {
        whatsappCooldown.startFromError(err);
        throw err;
      }
      whatsappCooldown.start();
      setCode('');
      setCodeStep(true);
    }, 'Não foi possível enviar o código. Tente novamente.');

  const confirmCode = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const { resetToken } = await authApi.confirmRecoveryCode(email.trim(), code);
      navigate(`/reset-password?token=${resetToken}`);
    }, 'Código inválido ou expirado.');
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!isValidEmail || submitting) return;
    if (method === 'whatsapp') {
      if (!numberId) void findNumbers();
      else if (!whatsappCooldown.active) void sendCode();
      return;
    }
    if (emailCooldown.active) return;
    setSubmitting(true);
    setError(null);
    try {
      const token = await getRecaptchaToken('forgot_password');
      await authApi.forgotPassword(trimmedEmail, token);
      emailCooldown.start();
      setSuccess(true);
    } catch (err) {
      // O back responde 200 genérico para e-mail inexistente (anti-enumeração);
      // qualquer erro aqui é infra/rate-limit/recaptcha — precisa ficar visível.
      emailCooldown.startFromError(err);
      setError(getErrorMessage(err, 'Não foi possível enviar. Tente novamente.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (codeStep) {
    return (
      <div className={pageClass}>
        <div className={toggleClass}>
          <ThemeToggle />
        </div>
        <form onSubmit={confirmCode} className={`${cardClass} space-y-4 py-2 text-center sm:p-8`}>
          <div className="flex justify-center">
            <Logo size="md" />
          </div>
          <h1 className="text-lg font-bold text-text-primary">Digite o código</h1>
          <p className="text-sm text-text-muted leading-relaxed break-words">
            O bot do Agenda Já está enviando um código de 6 números para o WhatsApp{' '}
            <strong className="text-text-secondary whitespace-nowrap">{chosen?.masked}</strong>. Ele vale por 10 minutos.
          </p>
          {error && <SectionError message={error} className="w-full" />}
          <input
            aria-label="Código de 6 números"
            className={`${inputClass(Boolean(error))} !pl-4 text-center !text-2xl tracking-[0.4em]`}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            value={code}
            onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <button type="submit" disabled={code.length !== 6 || submitting} className={primaryBtnClass}>
            {submitting ? <Loader2 size={14} className="animate-spin" /> : 'Confirmar código'}
          </button>
          <CooldownButton
            cooldown={whatsappCooldown}
            onClick={() => void sendCode()}
            disabled={submitting}
            className="w-full min-h-12 text-sm font-semibold text-accent disabled:text-text-muted"
          >
            Reenviar código
          </CooldownButton>
          <button
            type="button"
            onClick={() => { setCodeStep(false); setError(null); }}
            className="block w-full min-h-11 text-sm text-text-muted hover:text-accent"
          >
            Trocar número
          </button>
          <button
            type="button"
            onClick={() => { setCodeStep(false); setMethod('email'); setError(null); }}
            className="block w-full min-h-11 text-sm text-text-muted hover:text-accent"
          >
            Recuperar por e-mail
          </button>
        </form>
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
          className="auth-linha hidden h-1 w-full opacity-80 sm:block"
          style={{
            background: 'linear-gradient(to right, transparent, #00c2b3, transparent)',
          }}
        />
        <div className="auth-corpo flex flex-col items-center py-2 sm:p-8">
          <div className="mb-6 flex flex-col items-center gap-4">
            <button type="button" onClick={() => navigate('/login')} className="min-h-11 cursor-pointer lg:min-h-0">
              <Logo size="md" />
            </button>
            <h1 className="text-2xl font-bold text-text-primary">Recuperar senha</h1>
          </div>

          <div role="group" aria-label="Como recuperar" className="mb-4 grid w-full grid-cols-2 gap-1 rounded-xl border border-border bg-bg p-1">
            {METHODS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={method === id}
                onClick={() => { setMethod(id); setError(null); }}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-bold transition-colors ${
                  method === id ? 'bg-accent text-accent-fg' : 'text-text-muted hover:text-text-primary'
                }`}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          {error && <SectionError message={error} className="w-full mb-4" />}

          <form
            onSubmit={handleEmailSubmit}
            onFocusCapture={handleFieldFocus}
            className="w-full space-y-6"
          >
            <div className="space-y-4">
              <p className="text-sm text-text-muted text-center leading-relaxed">
                {method === 'email'
                  ? 'Informe o e-mail da sua conta. Você recebe um link para criar outra senha.'
                  : 'Informe o e-mail da sua conta e escolha o número que vai receber o código do bot.'}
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
                    onChange={e => changeEmail(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {method === 'whatsapp' && numbers && numbers.length > 0 && (
              <fieldset className="space-y-2">
                <legend className="mb-2 text-sm font-semibold text-text-primary">Enviar o código para</legend>
                {numbers.map(n => (
                  <label
                    key={n.id}
                    className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 transition-colors ${
                      n.id === numberId ? 'border-accent bg-accent/10' : 'border-border hover:border-border-strong'
                    }`}
                  >
                    <input
                      type="radio"
                      name="recovery-number"
                      value={n.id}
                      checked={n.id === numberId}
                      onChange={() => setNumberId(n.id)}
                      className="h-4 w-4 accent-accent"
                    />
                    <span className="flex flex-col">
                      <span className="text-sm font-bold tabular-nums text-text-primary">{n.masked}</span>
                      <span className="text-xs text-text-muted">{KIND_LABEL[n.kind]}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}

            {method === 'whatsapp' && numbers?.length === 0 && (
              <p role="status" className="text-center text-sm leading-relaxed text-text-muted">
                Não há número de WhatsApp disponível para este e-mail. Confira o e-mail ou recupere pela opção E-mail.
              </p>
            )}

            <CooldownButton
              cooldown={
                method === 'email'
                  ? emailCooldown
                  : numberId
                    ? whatsappCooldown
                    : { ...whatsappCooldown, active: false }
              }
              waitLabel="Enviar de novo"
              type="submit"
              disabled={!isValidEmail || submitting}
              className={primaryBtnClass}
            >
              {submitting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <>
                  {method === 'email' ? 'Enviar instruções' : numberId ? 'Enviar código' : 'Ver meus números'}{' '}
                  <ArrowRight size={14} />
                </>
              )}
            </CooldownButton>

            {method === 'whatsapp' && numberId && whatsappCooldown.active && (
              <button
                type="button"
                onClick={() => { setError(null); setCodeStep(true); }}
                className="w-full min-h-11 text-sm font-semibold text-accent"
              >
                Já tenho o código
              </button>
            )}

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