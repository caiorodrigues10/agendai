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
function setVisibility(state: string) {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
}

afterEach(() => {
  setVisibility('visible');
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

it('não quebra quando o construtor de WebSocket lança erro síncrono e tenta de novo com backoff', () => {
  let attempts = 0;
  class FlakySocket extends FakeSocket {
    constructor(url: string) {
      attempts += 1;
      if (attempts === 1) throw new Error('URL inválida');
      super(url);
    }
  }
  vi.stubGlobal('WebSocket', FlakySocket);
  const onChange = vi.fn();
  const { result } = renderHook(() => useInvoicesRealtime('shop-1', true, onChange));
  expect(FakeSocket.instances).toHaveLength(0);

  act(() => vi.advanceTimersByTime(1100));
  expect(FakeSocket.instances).toHaveLength(1);
  act(() => FakeSocket.instances[0].onopen?.());
  expect(result.current).toBe(true);
});

it('ignora eventos capturados após desmontar: sem recarga e sem reconexão', () => {
  const onChange = vi.fn();
  const { unmount } = renderHook(() => useInvoicesRealtime('shop-1', true, onChange));
  const ws = FakeSocket.instances[0];
  const staleOpen = ws.onopen;
  const staleMessage = ws.onmessage;
  const staleClose = ws.onclose;
  unmount();

  act(() => {
    staleOpen?.();
    staleMessage?.({ data: JSON.stringify({ type: 'invoices:changed' }) });
    staleClose?.();
  });
  act(() => vi.advanceTimersByTime(31_000));
  expect(onChange).not.toHaveBeenCalled();
  expect(FakeSocket.instances).toHaveLength(1);
});

it('ignora mensagem de socket substituído após reconexão, mas aceita a do socket atual', () => {
  const onChange = vi.fn();
  renderHook(() => useInvoicesRealtime('shop-1', true, onChange));
  const staleMessage = FakeSocket.instances[0].onmessage;
  act(() => FakeSocket.instances[0].onclose?.());
  act(() => vi.advanceTimersByTime(1100));
  expect(FakeSocket.instances).toHaveLength(2);

  act(() => staleMessage?.({ data: JSON.stringify({ type: 'invoices:changed' }) }));
  act(() => vi.advanceTimersByTime(400));
  expect(onChange).not.toHaveBeenCalled();

  act(() =>
    FakeSocket.instances[1].onmessage?.({ data: JSON.stringify({ type: 'invoices:changed' }) })
  );
  act(() => vi.advanceTimersByTime(400));
  expect(onChange).toHaveBeenCalledTimes(1);
});

it('ao voltar para a guia, recarrega uma vez só (no onopen do novo socket)', () => {
  const onChange = vi.fn();
  renderHook(() => useInvoicesRealtime('shop-1', true, onChange));
  act(() => FakeSocket.instances[0].onopen?.());
  act(() => vi.advanceTimersByTime(400));
  expect(onChange).toHaveBeenCalledTimes(1);

  setVisibility('hidden');
  act(() => document.dispatchEvent(new Event('visibilitychange')));
  setVisibility('visible');
  act(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(FakeSocket.instances).toHaveLength(2);

  act(() => vi.advanceTimersByTime(400));
  expect(onChange).toHaveBeenCalledTimes(1); // nada antes de o novo socket abrir
  act(() => FakeSocket.instances[1].onopen?.());
  act(() => vi.advanceTimersByTime(400));
  expect(onChange).toHaveBeenCalledTimes(2); // reconciliação única ao conectar
});

it('descarta recarga pendente ao ocultar a guia', () => {
  const onChange = vi.fn();
  renderHook(() => useInvoicesRealtime('shop-1', true, onChange));
  act(() => FakeSocket.instances[0].onopen?.());
  act(() => vi.advanceTimersByTime(400));
  expect(onChange).toHaveBeenCalledTimes(1);

  act(() =>
    FakeSocket.instances[0].onmessage?.({ data: JSON.stringify({ type: 'invoices:changed' }) })
  );
  setVisibility('hidden');
  act(() => document.dispatchEvent(new Event('visibilitychange')));
  act(() => vi.advanceTimersByTime(400));
  expect(onChange).toHaveBeenCalledTimes(1);
});
