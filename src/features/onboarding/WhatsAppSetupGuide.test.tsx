import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { WhatsAppSetupGuide } from './WhatsAppSetupGuide';

vi.mock('../../infra/ownerBotApi', () => ({
  ownerBotApi: { getStatus: async () => ({ linked: false, botPhone: '123' }) },
}));

it('não rouba o foco do cadastro quando a consulta do assistente termina', async () => {
  render(<><input aria-label="Cliente" /><WhatsAppSetupGuide barbershopId="s" onConfigure={vi.fn()} /></>);
  const field = screen.getByLabelText('Cliente');
  field.focus();
  expect(await screen.findByText('Configurar WhatsApp')).toBeVisible();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(field).toHaveFocus();
});
