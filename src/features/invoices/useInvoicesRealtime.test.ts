import { act, renderHook } from '@testing-library/react';
import { useInvoicesRealtime } from './useInvoicesRealtime';

vi.mock('../../infra/realtimeWs', () => ({ realtimeWsUrl: (id: string) => `ws://test/${id}` }));

class FakeSocket {
  static instances: FakeSocket[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  close = vi.fn();
  constructor(public url: string) {
    FakeSocket.instances.push(this);
  }
}

beforeEach(() => {
  FakeSocket.instances = [];
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('recarrega (com debounce) quando chega invoices:changed e ignora outros eventos', () => {
  const onChange = vi.fn();
  const { result } = renderHook(() => useInvoicesRealtime('shop-1', true, onChange));
  const ws = FakeSocket.instances[0];
  expect(ws.url).toBe('ws://test/shop-1');

  act(() => ws.onopen?.());
  expect(result.current).toBe(true);
  act(() => vi.advanceTimersByTime(400));
  expect(onChange).toHaveBeenCalledTimes(1); // reconciliação ao conectar

  act(() => ws.onmessage?.({ data: JSON.stringify({ type: 'queue:changed' }) }));
  act(() => vi.advanceTimersByTime(400));
  expect(onChange).toHaveBeenCalledTimes(1);

  act(() => {
    ws.onmessage?.({ data: JSON.stringify({ type: 'invoices:changed' }) });
    ws.onmessage?.({ data: JSON.stringify({ type: 'invoices:changed' }) });
  });
  act(() => vi.advanceTimersByTime(400));
  expect(onChange).toHaveBeenCalledTimes(2); // rajada vira uma recarga só
});

it('não conecta quando desabilitado ou sem barbearia, e fecha ao desmontar', () => {
  const off = renderHook(() => useInvoicesRealtime('shop-1', false, vi.fn()));
  const none = renderHook(() => useInvoicesRealtime(null, true, vi.fn()));
  expect(FakeSocket.instances).toHaveLength(0);
  expect(off.result.current).toBe(false);
  expect(none.result.current).toBe(false);

  const on = renderHook(() => useInvoicesRealtime('shop-1', true, vi.fn()));
  const ws = FakeSocket.instances[0];
  on.unmount();
  expect(ws.close).toHaveBeenCalled();
});

it('reconecta com backoff quando o socket cai', () => {
  renderHook(() => useInvoicesRealtime('shop-1', true, vi.fn()));
  act(() => FakeSocket.instances[0].onclose?.());
  act(() => vi.advanceTimersByTime(1100));
  expect(FakeSocket.instances).toHaveLength(2);
});
