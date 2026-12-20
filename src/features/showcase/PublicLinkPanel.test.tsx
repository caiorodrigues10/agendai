/// <reference types="vitest/globals" />
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { PublicLinkPanel } from './PublicLinkPanel';

const SHOP = '11111111-1111-4111-8111-111111111111';

function renderPanel() {
  return render(<PublicLinkPanel barbershopId={SHOP} operationMode="HYBRID" />);
}

describe('PublicLinkPanel no celular', () => {
  it('renderiza 3 cards com o link em altura de toque de 44 px', () => {
    renderPanel();
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveAttribute('data-testid', 'featured-link');

    for (const card of cards.slice(1)) {
      const code = card.querySelector('code');
      expect(code).not.toBeNull();
      expect(code?.className).toContain('min-h-11');
    }
    expect(cards[0].querySelector('code')?.className).toContain('min-h-12');
  });

  it('"Abrir" ocupa a largura toda e vem primeiro; Copiar e Compartilhar ficam lado a lado', () => {
    renderPanel();
    const cards = screen.getAllByRole('article').slice(1);

    for (const card of cards) {
      const open = within(card).getByRole('link', { name: 'Abrir' });
      expect(open.className).toContain('order-first');
      expect(open.className).toContain('col-span-2');
      expect(open.className).toContain('sm:col-span-1');

      const copy = within(card).getByRole('button', { name: 'Copiar' });
      const share = within(card).getByRole('button', { name: 'Compartilhar' });
      // grade de 2 colunas no celular: os dois dividem a linha abaixo do "Abrir"
      expect(copy.parentElement?.className).toContain('grid-cols-2');
      expect(share.parentElement).toBe(copy.parentElement);
      expect(copy.className).toContain('h-11');
      expect(share.className).toContain('h-11');
    }
  });

  it('o QR começa recolhido e abre/fecha com aria-expanded (sempre visível a partir de sm)', () => {
    renderPanel();
    const card = screen.getAllByRole('article')[1];

    const toggle = within(card).getByRole('button', { name: 'Mostrar QR Code' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const qr = document.getElementById(toggle.getAttribute('aria-controls') ?? '');
    expect(qr).not.toBeNull();
    expect(qr?.className).toContain('hidden');
    expect(qr?.className).toContain('sm:block');

    fireEvent.click(toggle);
    const hide = within(card).getByRole('button', { name: 'Ocultar QR Code' });
    expect(hide).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('qr-profile')?.className).toContain('block');
    expect(document.getElementById('qr-profile')?.className).toContain('sm:block');

    fireEvent.click(hide);
    expect(within(card).getByRole('button', { name: 'Mostrar QR Code' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('filtra destinos pelo modo de operação', () => {
    render(<PublicLinkPanel barbershopId={SHOP} operationMode="QUEUE_ONLY" />);
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(2); // Fila em destaque + Perfil (sem Agendar)
    expect(within(cards[0]).getByText('Link da fila')).toBeInTheDocument();
    expect(screen.queryByText('Link de agendamento')).not.toBeInTheDocument();
  });

  it('destaca o link de agendamento com copiar e envio por WhatsApp', () => {
    render(<PublicLinkPanel barbershopId={SHOP} operationMode="HYBRID" shopName="Barbearia Teste" />);
    const featured = screen.getByTestId('featured-link');
    expect(within(featured).getByText('Link de agendamento')).toBeInTheDocument();
    expect(within(featured).getByText(`${window.location.origin}/queue/${SHOP}?tab=appointments`)).toBeInTheDocument();
    expect(within(featured).getByRole('button', { name: /Copiar link/ })).toBeInTheDocument();

    const wa = within(featured).getByRole('link', { name: /Enviar no WhatsApp/ });
    const href = wa.getAttribute('href') ?? '';
    expect(href).toContain('https://wa.me/?text=');
    const text = decodeURIComponent(href.split('text=')[1]);
    expect(text).toContain('Barbearia Teste');
    expect(text).toContain(`/queue/${SHOP}?tab=appointments`);
  });
});
