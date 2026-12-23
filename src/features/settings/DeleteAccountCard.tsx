import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { authStorage } from '../../infra/authStorage';
import { apiClient } from '../../infra/apiClient';
import { getErrorMessage } from '../../utils/errorMessage';

export const DeleteAccountCard: React.FC<{ onNotify: (message: string, type: 'success' | 'error') => void }> = ({ onNotify }) => {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const input = 'w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text-primary';

  const remove = async () => {
    setBusy(true);
    try {
      await apiClient('/api/users/me', 'DELETE', { password }, authStorage.getAccessToken() || '');
      logout();
      window.location.href = '/';
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível excluir a conta.'), 'error');
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-danger/30 bg-surface p-5">
      <h3 className="text-lg font-bold text-text-primary">Excluir conta</h3>
      <p className="text-xs text-text-muted">
        {user?.role === 'OWNER'
          ? 'Apaga na hora o salão, a equipe, clientes, agenda, financeiro e sua conta. Não dá para desfazer. Exporte seus dados antes.'
          : 'Encerra sua conta. Não dá para desfazer.'}
      </p>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-bold text-danger">
          Excluir minha conta
        </button>
      ) : (
        <>
          <input type="password" className={input} placeholder="Sua senha" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
          <input className={input} placeholder="Digite EXCLUIR" value={word} onChange={e => setWord(e.target.value)} />
          <div className="flex gap-2">
            <button type="button" disabled={busy || !password || word !== 'EXCLUIR'} onClick={() => void remove()} className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-bold text-danger disabled:opacity-50">
              {busy ? 'Excluindo...' : 'Apagar tudo para sempre'}
            </button>
            <button type="button" disabled={busy} onClick={() => setOpen(false)} className="rounded-lg border border-border px-3 py-2 text-xs font-bold text-text-secondary">
              Cancelar
            </button>
          </div>
        </>
      )}
    </div>
  );
};
