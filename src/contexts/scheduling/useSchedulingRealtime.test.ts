import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSchedulingRealtime } from './useSchedulingRealtime';

vi.mock('../../infra/realtimeWs', () => ({ realtimeWsUrl: (id: string) => 'ws://local/' + id }));

class TestSocket {
  static connections: TestSocket[] = [];
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  close = vi.fn();

  constructor(readonly url: string) {
    TestSocket.connections.push(this);
  }

  notify(type: string) {
    this.onmessage?.({ data: JSON.stringify({ type }) });
  }
}

const refreshQueue = vi.fn().mockResolvedValue(undefined);
const refreshAppointments = vi.fn().mockResolvedValue(undefined);
function useTestConnection(barbershopId: string) {
  useSchedulingRealtime({ barbershopId, shouldPoll: true, refreshQueue, refreshAppointments });
}

describe('sincronização da agenda', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    vi.stubGlobal('WebSocket', TestSocket);
    TestSocket.connections = [];
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('cancela os eventos do salão antigo sem bloquear os do salão novo', () => {
    const view = renderHook(useTestConnection, { initialProps: 'a' });
    const [first] = TestSocket.connections;
    first.notify('appointments:changed');
    first.notify('queue:changed');
    view.rerender('b');
    expect(first.close).toHaveBeenCalledOnce();
    const second = TestSocket.connections[1];
    expect(second.url).toBe('ws://local/b');
    second.notify('appointments:changed');
    second.notify('appointments:changed');
    act(() => { vi.advanceTimersByTime(151); });
    expect(refreshQueue).not.toHaveBeenCalled();
    expect(refreshAppointments).toHaveBeenCalledOnce();
    second.notify('queue:changed');
    view.unmount();
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(refreshQueue).not.toHaveBeenCalled();
    expect(second.close).toHaveBeenCalledOnce();
  });

  it('retoma a conexão e não inicia outra após desmontar', async () => {
    const view = renderHook(useTestConnection, { initialProps: 'a' });
    TestSocket.connections[0].onclose?.();
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(TestSocket.connections).toHaveLength(2);
    TestSocket.connections[1].onopen?.();
    expect(refreshQueue).toHaveBeenCalledOnce();
    expect(refreshAppointments).toHaveBeenCalledOnce();
    TestSocket.connections[1].onclose?.();
    view.unmount();
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(TestSocket.connections).toHaveLength(2);
  });
});
