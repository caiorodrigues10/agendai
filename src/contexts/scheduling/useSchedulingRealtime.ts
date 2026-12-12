import { useEffect } from 'react';
import { realtimeWsUrl } from '../../infra/realtimeWs';

/** Fallback de polling quando o WebSocket está desconectado (ms). */
const POLLING_INTERVAL_MS = 60_000;
const WS_RECONNECT_MAX_MS = 30_000;
const COALESCE_MS = 150;

interface RealtimeOptions {
  barbershopId: string | null;
  shouldPoll: boolean;
  refreshQueue: (options: { silent: boolean }) => Promise<void>;
  refreshAppointments: (date: undefined, options: { silent: boolean }) => Promise<void>;
}

export function useSchedulingRealtime({
  barbershopId,
  shouldPoll,
  refreshQueue,
  refreshAppointments,
}: RealtimeOptions) {
  useEffect(() => {
    if (!barbershopId || !shouldPoll) return;

    let connected = false;
    let polling = false;
    let queueTimer: number | undefined;
    let appointmentsTimer: number | undefined;

    const poll = async () => {
      if (polling) return;
      polling = true;
      try {
        await Promise.all([
          refreshQueue({ silent: true }),
          refreshAppointments(undefined, { silent: true }),
        ]);
      } finally {
        polling = false;
      }
    };

    const scheduleQueueRefresh = () => {
      if (queueTimer !== undefined) return;
      queueTimer = window.setTimeout(() => {
        queueTimer = undefined;
        void refreshQueue({ silent: true });
      }, COALESCE_MS);
    };

    const scheduleAppointmentsRefresh = () => {
      if (appointmentsTimer !== undefined) return;
      appointmentsTimer = window.setTimeout(() => {
        appointmentsTimer = undefined;
        void refreshAppointments(undefined, { silent: true });
      }, COALESCE_MS);
    };

    let stopped = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const disconnect = () => {
      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onclose = null;
        socket.onerror = null;
        socket.close();
        socket = null;
      }
      connected = false;
    };

    const connect = () => {
      if (stopped || document.visibilityState !== 'visible') return;
      disconnect();
      const next = new WebSocket(realtimeWsUrl(barbershopId));
      socket = next;
      next.onopen = () => {
        attempt = 0;
        connected = true;
        void poll();
      };
      next.onmessage = event => {
        if (typeof event.data !== 'string') return;
        if (event.data === 'pong') return;
        try {
          const msg = JSON.parse(event.data) as { type?: string };
          if (msg.type === 'queue:changed') scheduleQueueRefresh();
          if (msg.type === 'appointments:changed') scheduleAppointmentsRefresh();
        } catch {
          /* ignore */
        }
      };
      next.onclose = () => {
        connected = false;
        if (stopped || document.visibilityState !== 'visible') return;
        const delay = Math.min(1000 * 2 ** attempt, WS_RECONNECT_MAX_MS);
        attempt += 1;
        reconnectTimer = window.setTimeout(connect, delay);
      };
      next.onerror = () => {
        next.close();
      };
    };

    connect();

    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (connected) return;
      void poll();
    }, POLLING_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        stopped = false;
        if (!connected) connect();
        void poll();
      } else {
        stopped = true;
        disconnect();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      stopped = true;
      window.clearInterval(interval);
      window.clearTimeout(queueTimer);
      window.clearTimeout(appointmentsTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      disconnect();
    };
  }, [barbershopId, shouldPoll, refreshQueue, refreshAppointments]);
}
