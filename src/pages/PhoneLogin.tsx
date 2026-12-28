import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { authApi } from '../infra/authApi';
import { CooldownButton } from '../components/patterns/CooldownButton';
import { useCooldown } from '../hooks/useCooldown';
import { maskPhone, normalizePhoneBR } from '../utils/documentUtils';
import { getRecaptchaToken } from '../utils/recaptcha';

const input = 'w-full rounded-xl border border-border bg-bg px-4 py-3 text-center text-text';
const button = 'w-full rounded-xl border border-accent px-4 py-3 font-semibold text-accent disabled:opacity-50';

export function PhoneLogin({ onUnregistered }: { onUnregistered: (phone: string) => void }) {
  const { loginWithPhone } = useAuth();
  const [step, setStep] = useState<'closed' | 'phone' | 'code'>('closed');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const digits = normalizePhoneBR(phone);
  const cooldown = useCooldown(`phone-login:${digits}`);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo deu errado. Tente novamente.');
    } finally {
      setBusy(false);
    }
  };

  const send = () =>
    run(async () => {
      const token = await getRecaptchaToken('phone_login');
      try {
        await authApi.sendPhoneCode(digits, token);
      } catch (err) {
        cooldown.startFromError(err);
        throw err;
      }
      cooldown.start();
      setCode('');
      setStep('code');
    });

  const verify = () =>
    run(async () => {
      const result = await loginWithPhone(digits, code);
      if (result.ok === false) setError(result.message);
      else if (result.unregistered) onUnregistered(digits);
    });

  if (step === 'closed') {
    return (
      <button type="button" className={`auth-phone mt-4 ${button}`} onClick={() => setStep('phone')}>
        Entrar com telefone (WhatsApp)
      </button>
    );
  }

  return (
    <form
      className="auth-phone-form mt-4 w-full space-y-3"
      onSubmit={event => {
        event.preventDefault();
        if (step === 'code') void verify();
        else if (!cooldown.active) void send();
      }}
    >
      {step === 'phone' ? (
        <input
          className={input}
          type="tel"
          autoComplete="tel"
          aria-label="Celular com DDD"
          placeholder="(11) 99999-9999"
          value={phone}
          onChange={event => setPhone(maskPhone(event.target.value))}
        />
      ) : (
        <>
          <p className="text-center text-sm text-text-muted">Enviamos um código para o WhatsApp {phone}</p>
          <input
            className={input}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Código de 6 números"
            placeholder="000000"
            value={code}
            onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </>
      )}
      {step === 'phone' ? (
        <>
          <CooldownButton cooldown={cooldown} waitLabel="Novo código" type="submit" className={button} disabled={busy || digits.length !== 11}>
            {busy ? 'Aguarde…' : 'Receber código'}
          </CooldownButton>
          {cooldown.active && (
            <button type="button" className="w-full min-h-11 text-sm font-semibold text-accent" onClick={() => { setError(''); setStep('code'); }}>
              Já tenho o código
            </button>
          )}
        </>
      ) : (
        <>
          <button type="submit" className={button} disabled={busy || code.length !== 6}>
            {busy ? 'Aguarde…' : 'Entrar'}
          </button>
          <CooldownButton cooldown={cooldown} className="w-full min-h-12 text-sm font-semibold text-accent disabled:opacity-50" disabled={busy} onClick={() => void send()}>
            Reenviar código
          </CooldownButton>
          <button type="button" className="w-full min-h-11 text-sm text-text-muted underline" onClick={() => { setStep('phone'); setError(''); }}>
            Trocar número
          </button>
        </>
      )}
      {error && <p role="alert" className="text-center text-sm font-medium text-danger">{error}</p>}
    </form>
  );
}
