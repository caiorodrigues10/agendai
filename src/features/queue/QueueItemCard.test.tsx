/// <reference types="vitest/globals" />
import { render, screen } from '@testing-library/react';
import { QueueItemCard } from './QueueItemCard';
import type { QueueItem, Service } from '../../types';

const item: QueueItem = {
  id: 'q1',
  customerName: 'Cliente da fila',
  whatsapp: '11999999999',
  serviceId: 's1',
  joinedAt: Date.now(),
  status: 'waiting',
};

const service: Service = {
  id: 's1',
  name: 'Corte',
  price: 40,
  avgTimeMinutes: 30,
  icon: 'scissors',
};

describe('QueueItemCard', () => {
  it('renderiza na fila pública sem SubscriptionProvider', () => {
    render(
      <QueueItemCard
        item={item}
        service={service}
        position={1}
        isAdmin={false}
        isCurrentUser
        shopName="Salão Teste"
        onStatusChange={vi.fn()}
        onLeaveQueue={vi.fn()}
      />
    );

    expect(screen.getByText('Cliente da fila')).toBeInTheDocument();
    expect(screen.queryByText(/produtos \(pagamento separado\)/i)).not.toBeInTheDocument();
  });

  it('na equipe, mostra as ações da espera direto, sem colapso "Mais opções"', () => {
    render(
      <QueueItemCard
        item={item}
        service={service}
        position={1}
        isAdmin
        isCurrentUser={false}
        onStatusChange={vi.fn()}
        onLeaveQueue={vi.fn()}
      />
    );

    // As ações secundárias não ficam mais escondidas atrás de um toggle.
    expect(screen.queryByRole('button', { name: 'Mais opções' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ocultar opções' })).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: /Chamar/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cancelar atendimento/ })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: `Abrir conversa com ${item.customerName} no WhatsApp` })
    ).toBeInTheDocument();
  });
});
