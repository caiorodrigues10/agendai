import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PublicAppointmentManagePage from './PublicAppointmentManagePage';

const exchange = vi.hoisted(() => vi.fn((_token: string) => new Promise<never>(() => {})));
vi.mock('../infra/schedulingApi', () => ({ schedulingApi: { exchangePublicAppointmentToken: exchange } }));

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

  it('avisa quando não há token', () => {
    window.history.replaceState(null, '', '/g');
    render(<PublicAppointmentManagePage />);
    expect(screen.getByText(/ausente ou inválido/i)).toBeInTheDocument();
  });
});
