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
  `w-full bg-bg border rounded-xl py-3 pl-10 pr-4 text-text-primary text-sm
   outline-none transition-all placeholder:text-text-muted
   focus:shadow-[0_0_15px_rgba(16,185,129,0.15)]
   ${
     hasError
       ? 'border-danger/40 text-danger focus:border-danger'
       : 'border-border focus:border-accent/50 hover:border-border-strong'
   }`;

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
      <div className="min-h-dvh bg-bg flex items-center justify-center p-4 relative">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-[420px] bg-surface border border-border rounded-3xl shadow-2xl p-8 text-center">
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
          <p className="text-sm text-text-muted leading-relaxed mb-6">
            Se o e-mail <strong className="text-text-secondary">{email}</strong> estiver cadastrado,
            enviaremos instruções para redefinir sua senha.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="w-full py-4 bg-accent text-accent-fg hover:bg-accent-hover shadow-lg shadow-accent/20 rounded-xl font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-3 transition-all duration-300"
          >
            Voltar ao login <ArrowRight size={14} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-bg flex items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-[420px] bg-surface border border-border rounded-3xl shadow-2xl relative overflow-hidden flex flex-col">
        <div
          className="h-1 w-full opacity-80"
          style={{
            background: 'linear-gradient(to right, transparent, #00c2b3, transparent)',
          }}
        />
        <div className="p-8 flex flex-col items-center">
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

          <form onSubmit={handleEmailSubmit} className="w-full space-y-6">
              <div className="space-y-4">
                <p className="text-2xs text-text-muted text-center leading-relaxed">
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
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={!isValidEmail || submitting}
                className="w-full py-4 bg-accent text-accent-fg hover:bg-accent-hover shadow-lg shadow-accent/20 rounded-xl font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-3 transition-all duration-300 disabled:opacity-60"
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <>Enviar instruções <ArrowRight size={14} /></>}
              </button>

              <RecaptchaNotice />
            </form>

          <button
            type="button"
            onClick={() => navigate('/login')}
            className="mt-4 inline-flex min-h-11 items-center text-2xs text-text-muted hover:text-accent transition-colors lg:min-h-0"
          >
            Voltar ao login
          </button>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
