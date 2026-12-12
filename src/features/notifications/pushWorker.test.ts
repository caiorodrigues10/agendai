import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const origin = 'https://agenda.example';
const appointments = origin + '/app/appointments';
const script = readFileSync('public/push-sw.js', 'utf8');

function worker(windows: unknown[] = []) {
  const handlers: Record<string, (event: unknown) => void> = {};
  const openWindow = vi.fn();
  const showNotification = vi.fn().mockResolvedValue(undefined);
  const self = {
    addEventListener: (name: string, callback: (event: unknown) => void) => {
      handlers[name] = callback;
    },
    location: { origin },
    registration: { showNotification },
    clients: { matchAll: async () => windows, openWindow },
  };
  runInNewContext(script, { self, URL });

  function dispatch(name: string, event: object) {
    let done: Promise<void> | undefined;
    handlers[name]({
      ...event,
      waitUntil: (task: Promise<void>) => {
        done = task;
      },
    });
    return done;
  }
  return {
    openWindow,
    showNotification,
    click: (data: object) =>
      dispatch('notificationclick', { notification: { data, close: vi.fn() } }),
    push: (json: () => unknown) => dispatch('push', { data: { json } }),
  };
}

describe('Notificações do PWA', () => {
  it.each([
    'https://outside.example/',
    '//outside.example',
    'javascript:void(0)',
    '/api/auth/logout',
    'http://[',
  ])('abre somente a agenda quando o destino é inesperado (%s)', async url => {
    const sw = worker();
    await sw.click({ url });
    expect(sw.openWindow).toHaveBeenCalledWith(appointments);
  });

  it('preserva a data da agenda e o atalho de teste', async () => {
    const sw = worker();
    await sw.click({ url: '/app/appointments?date=2026-12-13' });
    expect(sw.openWindow).toHaveBeenLastCalledWith(appointments + '?date=2026-12-13');
    await sw.click({ url: '/app/appointments', date: '2026-12-14' });
    expect(sw.openWindow).toHaveBeenLastCalledWith(appointments + '?date=2026-12-14');
    await sw.click({ url: '/app/settings?section=notifications' });
    expect(sw.openWindow).toHaveBeenLastCalledWith(origin + '/app/settings?section=notifications');
  });

  it('aguarda a navegação e foca a janela resultante', async () => {
    const focus = vi.fn();
    const navigate = vi.fn().mockResolvedValue({ focus });
    const original = { navigate, focus: vi.fn() };
    const sw = worker([original]);
    await sw.click({ url: '/app/appointments' });
    expect(navigate).toHaveBeenCalledWith(appointments);
    expect(focus).toHaveBeenCalledOnce();
    expect(original.focus).not.toHaveBeenCalled();
    expect(sw.openWindow).not.toHaveBeenCalled();
  });

  it('abre outra janela quando a existente já foi fechada', async () => {
    const sw = worker([{ navigate: async () => null, focus: vi.fn() }]);
    await sw.click({ url: '/app/appointments' });
    expect(sw.openWindow).toHaveBeenCalledWith(appointments);
  });

  it('exibe o aviso padrão se a mensagem for inválida', async () => {
    const sw = worker();
    await sw.push(() => {
      throw new SyntaxError();
    });
    expect(sw.showNotification).toHaveBeenCalledWith(
      'Agenda Já',
      expect.objectContaining({
        body: 'Você tem uma atualização na agenda.',
      })
    );
  });
});
