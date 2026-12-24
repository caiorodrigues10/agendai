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
  onChange: () => void,
  eventType = 'invoices:changed'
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
    let disposed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | undefined;
    let coalesceTimer: number | undefined;
    let attempt = 0;

    const clearCoalesce = () => {
      window.clearTimeout(coalesceTimer);
      coalesceTimer = undefined;
    };

    const scheduleChange = () => {
      if (stopped || coalesceTimer !== undefined) return;
      coalesceTimer = window.setTimeout(() => {
        coalesceTimer = undefined;
        if (!stopped) onChangeRef.current();
      }, COALESCE_MS);
    };

    const scheduleReconnect = () => {
      if (stopped || reconnectTimer !== undefined || document.visibilityState !== 'visible') return;
      const delay = Math.min(1000 * 2 ** attempt, WS_RECONNECT_MAX_MS);
      attempt += 1;
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = undefined;
        connect();
      }, delay);
    };

    const disconnect = () => {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
      clearCoalesce();
      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onclose = null;
        socket.onerror = null;
        socket.close();
        socket = null;
      }
      if (!disposed) setConnected(false);
    };

    const connect = () => {
      if (stopped || document.visibilityState !== 'visible') return;
      disconnect();
      let next: WebSocket;
      try {
        next = new WebSocket(realtimeWsUrl(barbershopId));
      } catch {
        // Falha síncrona (ex.: URL inválida): reagenda com backoff em vez de quebrar o efeito.
        scheduleReconnect();
        return;
      }
      socket = next;
      const isCurrent = () => !stopped && socket === next;
      next.onopen = () => {
        if (!isCurrent()) return;
        attempt = 0;
        setConnected(true);
        // Eventos podem ter passado enquanto o socket estava fora: reconcilia ao conectar.
        scheduleChange();
      };
      next.onmessage = event => {
        if (!isCurrent()) return;
        if (typeof event.data !== 'string' || event.data === 'pong') return;
        try {
          const msg = JSON.parse(event.data) as { type?: string };
          if (msg.type === eventType) scheduleChange();
        } catch {
          /* mensagem inválida: ignora */
        }
      };
      next.onclose = () => {
        if (socket !== next) return;
        if (!disposed) setConnected(false);
        scheduleReconnect();
      };
      next.onerror = () => {
        if (!isCurrent()) return;
        try {
          next.close();
        } catch {
          scheduleReconnect();
        }
      };
    };

    const handleVisibility = () => {
      if (disposed) return;
      if (document.visibilityState === 'visible') {
        // A recarga de reconciliação acontece no onopen do novo socket; disparar aqui também duplicaria.
        stopped = false;
        if (!socket) connect();
      } else {
        stopped = true;
        disconnect();
      }
    };

    connect();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      disposed = true;
      stopped = true;
      clearCoalesce();
      document.removeEventListener('visibilitychange', handleVisibility);
      disconnect();
    };
  }, [barbershopId, enabled, eventType]);

  return active && connected;
}
