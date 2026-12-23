import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SalonBotSection } from './SalonBotSection';

const request = vi.hoisted(() => vi.fn());
const emptyBot = { enabled: false, ownerPhone: '', guestPhone: '', connected: true };
vi.mock('./WhatsAppAiSection', () => ({ WhatsAppAiSection: () => null }));
vi.mock('./SalonWhatsAppConnection', () => ({ SalonWhatsAppConnection: () => null }));
vi.mock('../../infra/apiClient', () => ({ apiClient: request }));

describe('SalonBotSection', () => {
  it('sugere o cadastro só na primeira configuração, sem ligar o bot ou preencher o convidado', async () => {
    request.mockResolvedValueOnce({ data: emptyBot });
    const form = (whatsapp: string) => <SalonBotSection barbershopId="1" whatsapp={whatsapp} />;
    const { rerender } = render(form(''));
    const field = await screen.findByLabelText(/Número do dono/);
    rerender(form('+55 17 98765-4321'));
    expect(field).toHaveValue('(17) 98765-4321');
    expect(screen.getByLabelText(/Mais um número/)).toHaveValue('');
    const enable = screen.getByRole('button', { name: 'Ligar bot' });
    expect(enable).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /autorizo o acesso de dono/ }));
    expect(enable).toBeEnabled();
    rerender(form('21988887777'));
    expect(enable).toBeDisabled();
    expect(request).toHaveBeenCalledTimes(1);
    fireEvent.change(field, { target: { value: '' } });
    rerender(form('31988887777'));
    expect(field).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Ligar bot' })).toBeDisabled();
  });

  it('preserva o número próprio e o convidado quando já foram configurados', async () => {
    request.mockResolvedValueOnce({
      data: { ...emptyBot, ownerPhone: '5517987654321', guestPhone: '5555912345678' },
    });
    render(<SalonBotSection barbershopId="1" whatsapp="11988887777" />);
    expect(await screen.findByLabelText(/Número do dono/)).toHaveValue('(17) 98765-4321');
    expect(screen.getByLabelText(/Mais um número/)).toHaveValue('(55) 91234-5678');
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('não autoriza um número compartilhado ao cadastrar um convidado', async () => {
    request.mockResolvedValueOnce({ data: emptyBot }).mockResolvedValueOnce({
      data: { ...emptyBot, enabled: true, guestPhone: '5511988887777' },
    });
    render(<SalonBotSection barbershopId="1" whatsapp="17987654321" />);
    const owner = await screen.findByLabelText(/Número do dono/);
    fireEvent.change(screen.getByLabelText(/Mais um número/), { target: { value: '11988887777' } });
    const enable = screen.getByRole('button', { name: 'Ligar bot' });
    expect(enable).toBeDisabled();
    fireEvent.change(owner, { target: { value: '' } });
    fireEvent.click(enable);
    await screen.findByRole('button', { name: 'Salvar números' });
    expect(request).toHaveBeenLastCalledWith(
      '/api/barbershops/1/owner-bot/salon-bot',
      'PUT',
      {
        enabled: true,
        ownerPhone: '',
        guestPhone: '11988887777',
      },
      expect.any(String)
    );
  });
  it('liga o bot só com o número opcional', async () => {
    const guestOnly = { ...emptyBot, guestPhone: '11948611674' };
    request
      .mockResolvedValueOnce({ data: guestOnly })
      .mockResolvedValueOnce({ data: { ...guestOnly, enabled: true } });
    render(<SalonBotSection barbershopId="1" whatsapp="17987654321" />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ligar bot' })).toBeEnabled());
    expect(screen.getByLabelText(/Número do dono/)).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Ligar bot' }));
    await screen.findByRole('button', { name: 'Salvar números' });
    expect(request).toHaveBeenLastCalledWith(
      '/api/barbershops/1/owner-bot/salon-bot',
      'PUT',
      {
        enabled: true,
        ownerPhone: '',
        guestPhone: '11948611674',
      },
      expect.any(String)
    );
  });
});
