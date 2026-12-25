import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { authApi } from '../infra/authApi';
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
      await authApi.sendPhoneCode(digits, await getRecaptchaToken('phone_login'));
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
      <button type="button" className={`mt-4 ${button}`} onClick={() => setStep('phone')}>
        Entrar com telefone (WhatsApp)
      </button>
    );
  }

  return (
    <form
      className="mt-4 w-full space-y-3"
      onSubmit={event => {
        event.preventDefault();
        void (step === 'phone' ? send() : verify());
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
      <button type="submit" className={button} disabled={busy || (step === 'phone' ? digits.length !== 11 : code.length !== 6)}>
        {busy ? 'Aguarde…' : step === 'phone' ? 'Receber código' : 'Entrar'}
      </button>
      {step === 'code' && (
        <button type="button" className="w-full text-sm text-text-muted underline" onClick={() => { setStep('phone'); setError(''); }}>
          Trocar número ou reenviar
        </button>
      )}
      {error && <p role="alert" className="text-center text-sm font-medium text-danger">{error}</p>}
    </form>
  );
}
