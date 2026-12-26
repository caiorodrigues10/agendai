import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SuccessCheck } from '../components/ui/SuccessCheck';
import { authApi, type RecoveryNumber } from '../infra/authApi';
import { authStorage } from '../infra/authStorage';
import { useAuth } from '../contexts/AuthContext';
import { getErrorMessage } from '../utils/errorMessage';
import { CooldownButton } from '../components/patterns/CooldownButton';
import { useCooldown } from '../hooks/useCooldown';
import { Logo } from '../components/ui/Logo';
import { ThemeToggle } from '../components/infra/ThemeToggle';

const KIND_LABEL: Record<RecoveryNumber['kind'], string> = {
  account: 'Seu número',
  main: 'Principal do salão',
  extra: 'Número extra do bot',
};

export const VerifyWhatsAppPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [code, setCode] = useState('');
  const cooldown = useCooldown('verify-wa');
  // Recarregou durante a espera: volta direto para a digitação do código.
  const [phoneHint, setPhoneHint] = useState(cooldown.data ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [numbers, setNumbers] = useState<RecoveryNumber[]>([]);
  const [numberId, setNumberId] = useState('');

  useEffect(() => {
    const token = authStorage.getAccessToken();
    if (!token) {
      navigate('/login', { replace: true });
      return;
    }
    authApi
      .verificationNumbers(token)
      .then((res) => {
        setNumbers(res.numbers);
        setNumberId(res.numbers[0]?.id ?? '');
      })
      .catch((err) => setError(getErrorMessage(err, 'Não foi possível buscar seus números.')));
  }, [navigate]);

  const send = async () => {
    const token = authStorage.getAccessToken();
    if (!token) return navigate('/login', { replace: true });
    setBusy(true);
    setError('');
    try {
      const res = await authApi.sendWhatsAppCode(token, numberId);
      setPhoneHint(res.phoneHint);
      cooldown.start(res.resendInSeconds, res.phoneHint);
    } catch (err) {
      cooldown.startFromError(err);
      setError(getErrorMessage(err, 'Não foi possível enviar o código.'));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await authApi.confirmWhatsAppCode(code, authStorage.getAccessToken() || '');
      setDone(true);
      await refreshUser().catch(() => undefined);
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível conferir o código.'));
    } finally {
      setBusy(false);
    }
  };

  const primary = 'w-full min-h-14 sm:min-h-12 rounded-xl bg-accent font-bold text-accent-fg hover:bg-accent-hover disabled:opacity-50';

  return (
    <main className="relative flex min-h-dvh items-start justify-center bg-bg px-5 pt-[calc(env(safe-area-inset-top)+4rem)] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-text-primary sm:items-center sm:p-4">
      <div className="absolute right-4 top-[calc(env(safe-area-inset-top)+0.75rem)] sm:top-4">
        <ThemeToggle />
      </div>
      <div className="auth-modern w-full max-w-[420px] space-y-5 text-center sm:rounded-3xl sm:border sm:border-border sm:bg-surface sm:p-8 sm:shadow-2xl">
        <div className="flex justify-center">
          <Logo size="md" />
        </div>
        {done ? (
          <>
            <SuccessCheck />
            <h1 className="text-2xl font-bold">Tudo certo, conta verificada!</h1>
            <button type="button" className={primary} onClick={() => navigate('/login', { replace: true })}>
              Ir para o painel
            </button>
          </>
        ) : !phoneHint ? (
          <div className="space-y-5">
            <h1 className="text-2xl font-bold">Verifique pelo WhatsApp</h1>
            <fieldset className="space-y-2 text-left">
              <legend className="mb-3 text-sm text-text-muted">Escolha o número que vai receber o código.</legend>
              {numbers.map((n) => (
                <label
                  key={n.id}
                  className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 ${
                    n.id === numberId ? 'border-accent bg-accent/10' : 'border-border'
                  }`}
                >
                  <input
                    type="radio"
                    name="verification-number"
                    checked={n.id === numberId}
                    onChange={() => setNumberId(n.id)}
                    className="h-4 w-4 accent-accent"
                  />
                  <span className="flex flex-col">
                    <span className="text-sm font-bold tabular-nums">{n.masked}</span>
                    <span className="text-xs text-text-muted">{KIND_LABEL[n.kind]}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <CooldownButton cooldown={cooldown} waitLabel="Enviar código" className={primary} disabled={busy || !numberId} onClick={() => void send()}>
              Enviar código
            </CooldownButton>
          </div>
        ) : (
          <form onSubmit={confirm} className="space-y-5">
            <h1 className="text-2xl font-bold">Digite o código do WhatsApp</h1>
            <p className="text-sm text-text-muted">
              O assistente do Agenda Já mandou 6 números para o WhatsApp com {phoneHint}.
            </p>
            <input
              aria-label="Código de 6 números"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full rounded-xl border border-border bg-transparent py-3 text-center text-3xl font-bold tracking-[0.4em] focus:border-accent focus:outline-none"
            />
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <button type="submit" className={primary} disabled={busy || code.length !== 6}>Confirmar código</button>
            <CooldownButton cooldown={cooldown} onClick={() => void send()} disabled={busy} className="w-full min-h-12 text-sm underline underline-offset-4 disabled:opacity-50">
              Reenviar código
            </CooldownButton>
            {numbers.length > 1 && (
              <button
                type="button"
                onClick={() => { setPhoneHint(''); setCode(''); setError(''); }}
                disabled={busy || cooldown.active}
                className="block w-full text-sm text-text-muted disabled:opacity-50"
              >
                Trocar número
              </button>
            )}
          </form>
        )}
        <Link to="/login" className="flex min-h-11 items-center justify-center text-sm text-text-muted">Voltar</Link>
      </div>
    </main>
  );
};

export default VerifyWhatsAppPage;
