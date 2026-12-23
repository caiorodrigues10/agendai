import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QueueAlertSettings } from './QueueAlertSettings';

const api = vi.hoisted(() => ({
  getQueueAlert: vi.fn(),
  updateQueueAlert: vi.fn(),
  testQueueAlert: vi.fn(),
}));
vi.mock('../../infra/barbershopApi', () => ({ barbershopApi: api }));

const alert = {
  enabled: true,
  threshold: 5,
  phone: null,
  queueEnabled: true,
  whatsappConnected: true,
};
const form = (whatsapp: string) => (
  <QueueAlertSettings barbershopId="shop" whatsapp={whatsapp} onNotify={vi.fn()} />
);

describe('WhatsApp do alerta de fila', () => {
  it('usa o cadastro como sugestão e preserva a edição até salvar', async () => {
    api.getQueueAlert.mockResolvedValueOnce(alert);
    api.updateQueueAlert.mockResolvedValueOnce({ phone: '21912345678' });
    const { rerender } = render(form(''));
    const field = await screen.findByLabelText(/WhatsApp que receberá/);
    rerender(form('5517999991234'));
    expect(field).toHaveValue('(17) 99999-1234');
    fireEvent.change(field, { target: { value: '21912345678' } });
    rerender(form('11999991234'));
    expect(field).toHaveValue('(21) 91234-5678');
    expect(screen.getByRole('button', { name: 'Enviar alerta de teste' })).toBeDisabled();
    expect(api.updateQueueAlert).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alerta' }));
    expect(api.updateQueueAlert).toHaveBeenCalledWith('shop', {
      enabled: true,
      threshold: 5,
      phone: '21912345678',
    });
    await screen.findByRole('button', { name: 'Salvar alerta' });
    expect(api.testQueueAlert).not.toHaveBeenCalled();
  });

  it('não sobrescreve o número alternativo nem permite salvar quando a consulta falha', async () => {
    api.getQueueAlert.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({
      ...alert,
      phone: '5555912345678',
    });
    render(form('11999991234'));
    const retry = await screen.findByRole('button', { name: 'Tentar novamente' });
    expect(screen.queryByRole('button', { name: 'Salvar alerta' })).toBeNull();
    fireEvent.click(retry);
    expect(await screen.findByLabelText(/WhatsApp que receberá/)).toHaveValue('(55) 91234-5678');
    expect(api.updateQueueAlert).not.toHaveBeenCalled();
  });
});
