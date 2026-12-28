import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PublicAppointmentManagePage from './PublicAppointmentManagePage';

const exchange = vi.hoisted(() => vi.fn((_token: string) => new Promise<never>(() => {})));
vi.mock('../infra/schedulingApi', () => ({
  schedulingApi: { exchangePublicAppointmentToken: exchange, getPublicRescheduleSlots: () => Promise.resolve([]) },
}));

describe('link de gerenciamento', () => {
  beforeEach(() => {
    exchange.mockClear();
  });
  afterEach(cleanup);

  it.each(['/g#abc123', '/agendamento/gerenciar#token=abc123', '/agendamento/gerenciar?token=abc123'])(
    'lê o token de %s',
    async url => {
      window.history.replaceState(null, '', url);
      render(<PublicAppointmentManagePage />);
      await waitFor(() => expect(exchange).toHaveBeenCalledWith('abc123'));
      expect(window.location.href).not.toContain('abc123');
    },
  );

  it.each([
    [{ cancel: true, reschedule: true }, true, true],
    [{ cancel: false, reschedule: true }, false, true],
    [{ cancel: true, reschedule: false }, true, false],
    [{ cancel: false, reschedule: false }, false, false],
  ])('mostra só o que o estabelecimento permite: %o', async (changes, cancel, reschedule) => {
    exchange.mockResolvedValueOnce({
      appointment: { id: 'a', date: '2026-12-30', time: '10:00', status: 'CONFIRMED', customerName: 'Ana' },
      sessionToken: 's',
      changes,
    } as never);
    window.history.replaceState(null, '', '/g#abc123');
    render(<PublicAppointmentManagePage />);
    await screen.findByText(/Cliente: Ana/);
    expect(Boolean(screen.queryByRole('button', { name: /Cancelar agendamento/ }))).toBe(cancel);
    expect(Boolean(screen.queryByRole('button', { name: /Remarcar horário/ }))).toBe(reschedule);
  });

  it('avisa quando não há token', () => {
    window.history.replaceState(null, '', '/g');
    render(<PublicAppointmentManagePage />);
    expect(screen.getByText(/ausente ou inválido/i)).toBeInTheDocument();
  });
});
