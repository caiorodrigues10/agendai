import { useEffect, useRef, useState } from 'react';
import { realtimeWsUrl } from '../../infra/realtimeWs';

const WS_RECONNECT_MAX_MS = 30_000;
/** Agrupa rajadas de eventos (vários webhooks seguidos) em uma única recarga. */
const COALESCE_MS = 300;

/**
 * Escuta `invoices:changed` (publicado pelo backend quando o webhook da Notaas ou a
 * reconciliação muda o status de uma nota) e chama `onChange` — a lista atualiza sem
 * depender de alguém abrir a nota. Devolve `connected` para o Hub relaxar o polling.
 */
export function useInvoicesRealtime(
  barbershopId: string | null,
  enabled: boolean,
  onChange: () => void
): boolean {
  const [connected, setConnected] = useState(false);
  const onChangeRef = useRef(onChange);
  const active = Boolean(barbershopId) && enabled && typeof WebSocket !== 'undefined';

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!barbershopId || !enabled || typeof WebSocket === 'undefined') return;

    let stopped = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | undefined;
    let coalesceTimer: number | undefined;
    let attempt = 0;

    const scheduleChange = () => {
      if (coalesceTimer !== undefined) return;
      coalesceTimer = window.setTimeout(() => {
        coalesceTimer = undefined;
        onChangeRef.current();
      }, COALESCE_MS);
    };

    const disconnect = () => {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onclose = null;
        socket.onerror = null;
        socket.close();
        socket = null;
      }
      setConnected(false);
    };

    const connect = () => {
      if (stopped || document.visibilityState !== 'visible') return;
      disconnect();
      const next = new WebSocket(realtimeWsUrl(barbershopId));
      socket = next;
      next.onopen = () => {
        attempt = 0;
        setConnected(true);
        // Eventos podem ter passado enquanto o socket estava fora: reconcilia ao conectar.
        scheduleChange();
      };
      next.onmessage = event => {
        if (typeof event.data !== 'string' || event.data === 'pong') return;
        try {
          const msg = JSON.parse(event.data) as { type?: string };
          if (msg.type === 'invoices:changed') scheduleChange();
        } catch {
          /* mensagem inválida: ignora */
        }
      };
      next.onclose = () => {
        setConnected(false);
        if (stopped || document.visibilityState !== 'visible') return;
        const delay = Math.min(1000 * 2 ** attempt, WS_RECONNECT_MAX_MS);
        attempt += 1;
        reconnectTimer = window.setTimeout(connect, delay);
      };
      next.onerror = () => next.close();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        stopped = false;
        if (!socket) connect();
        scheduleChange();
      } else {
        stopped = true;
        disconnect();
      }
    };

    connect();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      stopped = true;
      window.clearTimeout(coalesceTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      disconnect();
    };
  }, [barbershopId, enabled]);

  return active && connected;
}
