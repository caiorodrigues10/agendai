import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../infra/authApi';
import { authStorage } from '../infra/authStorage';
import { useAuth } from '../contexts/AuthContext';
import { getErrorMessage } from '../utils/errorMessage';

export const VerifyWhatsAppPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [code, setCode] = useState('');
  const [phoneHint, setPhoneHint] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [done, setDone] = useState(false);
  const started = useRef(false);

  const send = useCallback(async () => {
    const token = authStorage.getAccessToken();
    if (!token) return navigate('/login', { replace: true });
    setBusy(true);
    setError('');
    try {
      const res = await authApi.sendWhatsAppCode(token);
      setPhoneHint(res.phoneHint);
      setWait(res.resendInSeconds);
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível enviar o código.'));
    } finally {
      setBusy(false);
    }
  }, [navigate]);

  // envia uma vez ao abrir (o ref evita envio duplo em desenvolvimento)
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void send();
  }, [send]);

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
            <h1 className="text-2xl font-bold">Tudo certo, conta verificada! 🎉</h1>
            <button type="button" className={primary} onClick={() => navigate('/login', { replace: true })}>
              Ir para o painel
            </button>
          </>
        ) : (
          <form onSubmit={confirm} className="space-y-5">
            <h1 className="text-2xl font-bold">Digite o código do WhatsApp</h1>
            <p className="text-sm text-neutral-400">
              {phoneHint ? `O assistente do Agenda Já mandou 6 números para o WhatsApp com ${phoneHint}.` : busy ? 'Enviando seu código…' : 'Peça o código para continuar.'}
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
          </form>
        )}
        <Link to="/login" className="block text-sm text-neutral-500">Voltar</Link>
      </div>
    </main>
  );
};

export default VerifyWhatsAppPage;
