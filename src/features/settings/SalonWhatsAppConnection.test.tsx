import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SalonWhatsAppConnection } from './SalonWhatsAppConnection';

const api = vi.hoisted(() => {
  let n = 0;
  const status = { status: 'disconnected', connected: false, qrcodeBase64: null, method: null, pairingCode: null };
  return {
    getWhatsAppStatus: vi.fn(async () => status),
    connectWhatsApp: vi.fn(async () => ({ ...status, qrcodeBase64: `data:image/png;base64,${++n}`, method: 'qr' })),
    disconnectWhatsApp: vi.fn(),
    updateOnboardingStep: vi.fn(async () => undefined),
  };
});
vi.mock('../../infra/barbershopApi', () => ({ barbershopApi: api }));

describe('QR Code do WhatsApp', () => {
  afterEach(() => vi.useRealTimers());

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
