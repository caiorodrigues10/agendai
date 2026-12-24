import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useReservationsRealtime } from './useReservationsRealtime';

class FakeSocket {
  static last: FakeSocket;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() {
    FakeSocket.last = this;
  }
  close() {}
}

describe('useReservationsRealtime', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('WebSocket', FakeSocket);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('só recarrega com o aviso de reservas', () => {
    const { result } = renderHook(() => useReservationsRealtime('shop'));
    act(() => {
      FakeSocket.last.onopen?.();
      vi.advanceTimersByTime(400);
    });
    const before = result.current;
    act(() => {
      FakeSocket.last.onmessage?.({ data: '{"type":"invoices:changed"}' });
      vi.advanceTimersByTime(400);
    });
    expect(result.current).toBe(before);
    act(() => {
      FakeSocket.last.onmessage?.({ data: '{"type":"reservations:changed"}' });
      vi.advanceTimersByTime(400);
    });
    expect(result.current).toBe(before + 1);
  });
});
