import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SalonBotSection } from './SalonBotSection';

vi.mock('./WhatsAppAiSection', () => ({ WhatsAppAiSection: () => null }));
vi.mock('./SalonWhatsAppConnection', () => ({ SalonWhatsAppConnection: () => null }));
vi.mock('../../infra/apiClient', () => ({
  apiClient: vi.fn(async () => ({ data: { enabled: false, ownerPhone: '', guestPhone: '11948611674', connected: true } })),
}));

describe('SalonBotSection', () => {
  it('liga o bot só com o número opcional', async () => {
    render(<SalonBotSection barbershopId="1" />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ligar bot' })).toBeEnabled());
  });
});
