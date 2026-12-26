import { useCallback, useEffect, useState } from 'react';

/** Espera padrão entre pedidos de código (mesmo valor do backend). */
export const COOLDOWN_SECONDS = 60;

interface Entry {
  until: number;
  total: number;
  /** Dado para retomar a etapa do código depois de recarregar a tela. */
  data?: string;
}

const storageKey = (key: string) => `agendaja:cooldown:${key}`;
/** Reserva para quando o sessionStorage está indisponível (modo privado etc.). */
const memory = new Map<string, Entry>();

function read(key: string): Entry | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey(key));
    return raw ? (JSON.parse(raw) as Entry) : null;
  } catch {
    return memory.get(key) ?? null;
  }
}

function write(key: string, entry: Entry) {
  memory.set(key, entry);
  try {
    window.sessionStorage.setItem(storageKey(key), JSON.stringify(entry));
  } catch {
    // fica só em memória
  }
}

const secondsLeft = (entry: Entry | null) =>
  entry ? Math.max(0, Math.ceil((entry.until - Date.now()) / 1000)) : 0;

/**
 * Cronômetro de reenvio. Guarda o horário de liberação (e não um contador), então
 * continua certo ao recarregar, trocar de tela ou deixar a aba em segundo plano.
 */
export function useCooldown(key: string) {
  const [tick, setTick] = useState(0);
  const entry = read(key);
  const seconds = secondsLeft(entry);
  const active = seconds > 0;

  useEffect(() => {
    if (!active) return;
    const id = window.setTimeout(() => setTick(v => v + 1), 1000);
    return () => window.clearTimeout(id);
  }, [active, tick, key]);

  const start = useCallback(
    (duration: number = COOLDOWN_SECONDS, data?: string) => {
      write(key, { until: Date.now() + duration * 1000, total: duration, data });
      setTick(v => v + 1);
    },
    [key]
  );

  /** Se o servidor recusou por excesso de pedidos (429), bloqueia pelo tempo que ele informar. */
  const startFromError = useCallback(
    (err: unknown) => {
      const error = err as { statusCode?: number; retryAfter?: number } | null;
      if (error?.statusCode === 429) start(error.retryAfter ?? COOLDOWN_SECONDS);
    },
    [start]
  );

  return {
    seconds,
    active,
    total: entry?.total ?? COOLDOWN_SECONDS,
    data: active ? entry?.data : undefined,
    start,
    startFromError,
  };
}
