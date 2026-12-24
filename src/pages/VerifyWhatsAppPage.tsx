import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SuccessCheck } from '../components/ui/SuccessCheck';
import { authApi, type RecoveryNumber } from '../infra/authApi';
import { authStorage } from '../infra/authStorage';
import { useAuth } from '../contexts/AuthContext';
import { getErrorMessage } from '../utils/errorMessage';

const KIND_LABEL: Record<RecoveryNumber['kind'], string> = {
  account: 'Seu número',
  main: 'Principal do salão',
  extra: 'Número extra do bot',
};

export const VerifyWhatsAppPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [code, setCode] = useState('');
  const [phoneHint, setPhoneHint] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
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
      setWait(res.resendInSeconds);
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível enviar o código.'));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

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

  const primary = 'w-full min-h-12 rounded-xl bg-emerald-400 font-bold text-black disabled:opacity-50';

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-5 text-white">
      <div className="w-full max-w-sm space-y-5 rounded-3xl border border-white/10 p-7 text-center">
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
              <legend className="mb-3 text-sm text-neutral-400">Escolha o número que vai receber o código.</legend>
              {numbers.map((n) => (
                <label
                  key={n.id}
                  className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 ${
                    n.id === numberId ? 'border-emerald-400 bg-emerald-400/10' : 'border-white/20'
                  }`}
                >
                  <input
                    type="radio"
                    name="verification-number"
                    checked={n.id === numberId}
                    onChange={() => setNumberId(n.id)}
                    className="h-4 w-4 accent-emerald-400"
                  />
                  <span className="flex flex-col">
                    <span className="text-sm font-bold tabular-nums">{n.masked}</span>
                    <span className="text-xs text-neutral-400">{KIND_LABEL[n.kind]}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
            <button type="button" className={primary} disabled={busy || !numberId} onClick={() => void send()}>
              Enviar código
            </button>
          </div>
        ) : (
          <form onSubmit={confirm} className="space-y-5">
            <h1 className="text-2xl font-bold">Digite o código do WhatsApp</h1>
            <p className="text-sm text-neutral-400">
              O assistente do Agenda Já mandou 6 números para o WhatsApp com {phoneHint}.
            </p>
            <input
              aria-label="Código de 6 números"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full rounded-xl border border-white/20 bg-transparent py-3 text-center text-3xl font-bold tracking-[0.4em] focus:border-emerald-400 focus:outline-none"
            />
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
            <button type="submit" className={primary} disabled={busy || code.length !== 6}>Confirmar código</button>
            <button type="button" onClick={() => void send()} disabled={busy || wait > 0} className="text-sm underline underline-offset-4 disabled:opacity-50">
              {wait > 0 ? `Reenviar em ${wait}s` : 'Reenviar código'}
            </button>
            {numbers.length > 1 && (
              <button
                type="button"
                onClick={() => { setPhoneHint(''); setCode(''); setError(''); }}
                disabled={busy || wait > 0}
                className="block w-full text-sm text-neutral-400 disabled:opacity-50"
              >
                Trocar número
              </button>
            )}
          </form>
        )}
        <Link to="/login" className="block text-sm text-neutral-500">Voltar</Link>
      </div>
    </main>
  );
};

export default VerifyWhatsAppPage;
