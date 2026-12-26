import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { CooldownButton } from './patterns/CooldownButton';
import { useCooldown } from '../hooks/useCooldown';
import { authApi } from '../infra/authApi';
import { authStorage } from '../infra/authStorage';

/** Aviso para quem entrou no painel sem confirmar e-mail nem WhatsApp. */
export const UnverifiedAccountBanner: React.FC = () => {
  const { user, impersonationShop } = useAuth();
  const [email, setEmail] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const cooldown = useCooldown('verify-email');
  const resend = async () => {
    setEmail('sending');
    try {
      await authApi.resendVerification(authStorage.getAccessToken() || '');
      cooldown.start();
      setEmail('sent');
    } catch (err) {
      cooldown.startFromError(err);
      setEmail('error');
    }
  };
  // só avisa quando o servidor diz que não verificou (undefined = ainda não sabemos)
  if (!user || user.emailVerified !== false || impersonationShop) return null;

  return (
    <div role="status" className="mb-4 rounded-2xl border border-red-500/60 bg-red-500/15 p-4">
      <p className="text-sm font-bold text-text-primary">Sua conta ainda não foi verificada</p>
      <p className="mt-1 text-xs text-text-muted">
        Você não confirmou o e-mail nem o WhatsApp. Verifique para proteger seu acesso.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link to="/verificar-whatsapp" className="rounded-lg bg-accent/10 border border-accent/30 px-3 py-2 text-xs font-bold text-accent">
          Verificar pelo WhatsApp
        </Link>
        <CooldownButton compact cooldown={cooldown} onClick={() => void resend()} disabled={email === 'sending'} className="rounded-lg border border-border px-3 py-2 text-xs font-bold text-text-secondary disabled:opacity-60">
          {email === 'sent' ? 'Reenviar e-mail' : email === 'sending' ? 'Enviando…' : 'Verificar por e-mail'}
        </CooldownButton>
      </div>
      {email === 'sent' && <p className="mt-2 text-xs text-text-muted">E-mail enviado, confira o spam.</p>}
      {email === 'error' && <p role="alert" className="mt-2 text-xs text-red-400">Não foi possível enviar agora. Tente em alguns minutos.</p>}
    </div>
  );
};
