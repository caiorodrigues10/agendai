import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { authApi } from '../infra/authApi';
import { authStorage } from '../infra/authStorage';

/** Aviso para quem entrou no painel sem confirmar e-mail nem WhatsApp. */
export const UnverifiedAccountBanner: React.FC = () => {
  const { user, impersonationShop } = useAuth();
  const [email, setEmail] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const resend = async () => {
    setEmail('sending');
    try {
      await authApi.resendVerification(authStorage.getAccessToken() || '');
      setEmail('sent');
    } catch {
      setEmail('error');
    }
  };
  // só avisa quando o servidor diz que não verificou (undefined = ainda não sabemos)
  if (!user || user.emailVerified !== false || impersonationShop) return null;

  return (
    <div role="status" className="mb-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
      <p className="text-sm font-bold text-text-primary">Sua conta ainda não foi verificada</p>
      <p className="mt-1 text-xs text-text-muted">
        Você não confirmou o e-mail nem o WhatsApp. Verifique para proteger seu acesso.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link to="/verificar-whatsapp" className="rounded-lg bg-accent/10 border border-accent/30 px-3 py-2 text-xs font-bold text-accent">
          Verificar pelo WhatsApp
        </Link>
        <button type="button" onClick={() => void resend()} disabled={email === 'sending' || email === 'sent'} className="rounded-lg border border-border px-3 py-2 text-xs font-bold text-text-secondary disabled:opacity-60">
          {email === 'sent' ? 'E-mail enviado, confira o spam' : email === 'sending' ? 'Enviando…' : 'Verificar por e-mail'}
        </button>
      </div>
      {email === 'error' && <p role="alert" className="mt-2 text-xs text-red-400">Não foi possível enviar agora. Tente em alguns minutos.</p>}
    </div>
  );
};
