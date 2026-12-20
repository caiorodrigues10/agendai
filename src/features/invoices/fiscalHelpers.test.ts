/// <reference types="vitest/globals" />
import type { Invoice } from '../../infra/invoicesApi';
import {
  certificateStatus,
  currentMonth,
  formatDocument,
  invoiceStatusLabel,
  monthRange,
  resolveStableIdempotencyKey,
  totalsFromInvoices,
} from './fiscalHelpers';

function invoice(overrides: Partial<Invoice>): Invoice {
  return {
    id: 'n1',
    number: '10',
    status: 'ISSUED',
    customerName: 'Maria',
    customerDocument: null,
    customerEmail: null,
    customerPhone: null,
    items: [],
    totalCents: 1000,
    issuedAt: null,
    createdAt: '2026-12-01T12:00:00.000Z',
    rejectionReason: null,
    cancelReason: null,
    pdfUrl: null,
    xmlUrl: null,
    cancellationXmlUrl: null,
    appointmentId: null,
    cancelPending: false,
    cancelStage: null,
    cancelNotice: null,
    pendingNotice: null,
    canceledAt: null,
    homologationNotice: false,
    ...overrides,
  };
}

describe('fiscalHelpers', () => {
  it('rótulo de cancelamento pendente prevalece sobre o status', () => {
    expect(invoiceStatusLabel(invoice({ status: 'ISSUED', cancelPending: true }))).toBe(
      'Cancelamento pendente'
    );
    expect(invoiceStatusLabel(invoice({ status: 'ISSUED' }))).toBe('Emitida');
    expect(invoiceStatusLabel(invoice({ status: 'REJECTED' }))).toBe('Rejeitada');
  });

  it('mês vira intervalo inclusivo com último dia correto (inclui fevereiro bissexto)', () => {
    expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(monthRange('2028-02')?.to).toBe('2028-02-29');
    expect(monthRange('2026-13')).toBeNull();
    expect(monthRange('12/2026')).toBeNull();
    expect(currentMonth(new Date(2026, 0, 5))).toBe('2026-01');
  });

  it('máscara documento CPF/CNPJ e consumidor final vazio', () => {
    expect(formatDocument('12345678901')).toBe('123.456.789-01');
    expect(formatDocument('11222333000181')).toBe('11.222.333/0001-81');
    expect(formatDocument(null)).toBe('Consumidor final');
  });

  it('validade do certificado: vencido, próximo e válido', () => {
    const now = new Date('2026-12-16T12:00:00.000Z');
    expect(certificateStatus('2026-12-10T12:00:00.000Z', now)?.tone).toBe('danger');
    expect(certificateStatus('2026-12-30T12:00:00.000Z', now)?.tone).toBe('warning');
    expect(certificateStatus('2027-06-16T12:00:00.000Z', now)?.tone).toBe('success');
    expect(certificateStatus(null, now)).toBeNull();
  });

  it('totais contábeis separam emitidas, canceladas, rejeitadas e pendentes', () => {
    const totals = totalsFromInvoices([
      invoice({ id: '1', status: 'ISSUED', totalCents: 5000 }),
      invoice({ id: '2', status: 'CANCELED', totalCents: 2000 }),
      invoice({ id: '3', status: 'REJECTED', totalCents: 3000 }),
      invoice({ id: '4', status: 'PROCESSING', totalCents: 7000 }),
    ]);
    expect(totals).toEqual({
      count: 4,
      issuedCount: 1,
      issuedCents: 5000,
      canceledCount: 1,
      canceledCents: 2000,
      rejectedCount: 1,
      processingCount: 1,
    });
  });

  it('chave de idempotência é estável para o mesmo payload e troca quando ele muda', () => {
    let counter = 0;
    const makeKey = () => `key-${++counter}`;
    const payload = {
      customerName: 'Maria',
      items: [{ description: 'Corte', quantity: 1, unitAmountCents: 5000 }],
    };

    const first = resolveStableIdempotencyKey(null, payload, makeKey);
    const retry = resolveStableIdempotencyKey(first, payload, makeKey);
    expect(retry.key).toBe(first.key);
    expect(counter).toBe(1);

    const edited = resolveStableIdempotencyKey(
      retry,
      { ...payload, customerName: 'João' },
      makeKey
    );
    expect(edited.key).not.toBe(first.key);
    expect(counter).toBe(2);
  });
});
