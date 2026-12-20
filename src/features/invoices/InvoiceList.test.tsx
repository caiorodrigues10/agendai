import { render, screen } from '@testing-library/react';
import { InvoiceList } from './InvoiceList';
import type { Invoice } from '../../infra/invoicesApi';

const invoice: Invoice = {
  id: 'inv-1',
  number: '000042',
  status: 'ISSUED',
  customerName: 'Ana Souza',
  customerDocument: '11122233344',
  customerEmail: 'ana@exemplo.com',
  items: [{ description: 'Corte', quantity: 1, unitAmountCents: 5000 }],
  totalCents: 5000,
  issuedAt: '2026-12-10T12:00:00Z',
  createdAt: '2026-12-10T11:00:00Z',
  rejectionReason: null,
  cancelReason: null,
  pdfUrl: null,
  xmlUrl: null,
  appointmentId: 'appt-1',
};

it('mostra "Cancelando" (não "Emitida") quando a nota tem cancelamento pendente', () => {
  render(
    <InvoiceList
      invoices={[{ ...invoice, id: 'inv-cancel', cancelPending: true }, invoice]}
      onOpen={vi.fn()}
    />
  );

  // Mobile (cards) + desktop (tabela): os dois layouts renderizam no DOM.
  expect(screen.getAllByText('Cancelando')).toHaveLength(2);
  expect(screen.getAllByText('Emitida')).toHaveLength(2);
});

it('sem pedido pendente a nota segue como "Emitida"', () => {
  render(<InvoiceList invoices={[invoice]} onOpen={vi.fn()} />);

  expect(screen.queryByText('Cancelando')).not.toBeInTheDocument();
  expect(screen.getAllByText('Emitida')).toHaveLength(2);
});
