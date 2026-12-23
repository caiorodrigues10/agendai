import { LuRefreshCw as Refresh } from 'react-icons/lu';
import { useAuth } from '../../contexts/AuthContext';

export function SessionRecovery() {
  const { retrySession } = useAuth();
  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-6">
      <div className="max-w-sm space-y-4 text-center">
        <h1 role="status" className="text-xl font-bold text-text-primary">
          Não foi possível confirmar sua sessão
        </h1>
        <p className="text-sm leading-relaxed text-text-secondary">
          Verifique a conexão e tente novamente. Você continua nesta página.
        </p>
        <button
          type="button"
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-accent px-5 font-bold text-accent-fg"
          onClick={retrySession}
        >
          <Refresh size={16} aria-hidden /> Tentar novamente
        </button>
      </div>
    </main>
  );
}
