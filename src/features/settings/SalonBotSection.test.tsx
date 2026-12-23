import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SalonBotSection } from './SalonBotSection';

vi.mock('./WhatsAppAiSection', () => ({
  WhatsAppAiSection: ({ onNotify }: { onNotify: (text: string) => void }) => (
    <button type="button" onClick={() => onNotify('Bot atualizado')}>
      Atendente de IA
    </button>
  ),
}));

describe('SalonBotSection', () => {
  it('renderiza só a seção do atendente de IA e mostra o aviso recebido', () => {
    render(<SalonBotSection barbershopId="1" />);

    expect(screen.getByRole('button', { name: 'Atendente de IA' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('');

    fireEvent.click(screen.getByRole('button', { name: 'Atendente de IA' }));
    expect(screen.getByRole('status')).toHaveTextContent('Bot atualizado');
  });
});
