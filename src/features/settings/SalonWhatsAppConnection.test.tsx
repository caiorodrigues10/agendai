import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SalonWhatsAppConnection } from './SalonWhatsAppConnection';

const api = vi.hoisted(() => {
  let n = 0;
  const status = {
    status: 'disconnected',
    connected: false,
    qrcodeBase64: null,
    method: null,
    pairingCode: null,
  };
  return {
    getWhatsAppStatus: vi.fn(async () => status),
    connectWhatsApp: vi.fn(async () => ({
      ...status,
      qrcodeBase64: `data:image/png;base64,${++n}`,
      method: 'qr',
    })),
    disconnectWhatsApp: vi.fn(),
    updateOnboardingStep: vi.fn(async () => undefined),
  };
});
vi.mock('../../infra/barbershopApi', () => ({ barbershopApi: api }));

describe('QR Code do WhatsApp', () => {
  afterEach(() => vi.useRealTimers());

  it('preenche o código com o WhatsApp do cadastro e conecta com o número editado', async () => {
    const view = (whatsapp: string) => (
      <SalonWhatsAppConnection barbershopId="1" whatsapp={whatsapp} />
    );
    const { rerender } = render(view(''));
    const field = await screen.findByLabelText(/Número do WhatsApp que será conectado/);
    rerender(view('5517999991234'));
    expect(field).toHaveValue('(17) 99999-1234');
    fireEvent.change(field, { target: { value: '' } });
    rerender(view('11999991234'));
    expect(field).toHaveValue('');
    fireEvent.change(field, { target: { value: '21912345678' } });
    rerender(view('31999991234'));
    expect(api.connectWhatsApp).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByText('Conectar com código'));
    });
    expect(api.connectWhatsApp).toHaveBeenCalledWith('1', {
      method: 'pairing_code',
      phoneNumber: '21912345678',
    });
  });

  it('oferece o mesmo telefone na conexão de dentro do bot', async () => {
    render(<SalonWhatsAppConnection barbershopId="1" whatsapp="55911112222" embedded />);
    fireEvent.click(await screen.findByRole('button', { name: 'Código' }));
    expect(screen.getByLabelText(/Número do WhatsApp que será conectado/)).toHaveValue(
      '(55) 91111-2222'
    );
  });

  it('troca o QR sozinho antes de vencer', async () => {
    vi.useFakeTimers();
    render(<SalonWhatsAppConnection barbershopId="1" whatsapp="" embedded />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    fireEvent.click(screen.getByRole('button', { name: 'Conectar com QR Code' }));
    await act(() => vi.advanceTimersByTimeAsync(0));
    const src = () => screen.getByAltText('QR Code para conectar o WhatsApp').getAttribute('src');
    const first = src();
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(src()).not.toBe(first);
  });
});
