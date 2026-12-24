import { useEffect, useState } from 'react';
import { useInvoicesRealtime } from '../invoices/useInvoicesRealtime';

/** Recarga de segurança enquanto o WebSocket está fora do ar. */
const FALLBACK_POLL_MS = 30_000;

/**
 * Número que sobe a cada mudança nas reservas (site, painel ou bot do WhatsApp).
 * Quem usa o coloca nas dependências da busca para recarregar a lista.
 */
export function useReservationsRealtime(barbershopId: string | null): number {
  const [version, setVersion] = useState(0);
  const connected = useInvoicesRealtime(
    barbershopId,
    true,
    () => setVersion(v => v + 1),
    'reservations:changed'
  );

  useEffect(() => {
    if (connected) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') setVersion(v => v + 1);
    }, FALLBACK_POLL_MS);
    return () => window.clearInterval(timer);
  }, [connected]);

  return version;
}
