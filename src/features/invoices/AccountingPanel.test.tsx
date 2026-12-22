/// <reference types="vitest/globals" />
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Invoice } from '../../infra/invoicesApi';
import { AccountingPanel } from './AccountingPanel';

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  downloadAccountingZip: vi.fn(),
}));

vi.mock('../../infra/invoicesApi', () => ({ invoicesApi: mocks }));

function invoice(overrides: Partial<Invoice>): Invoice {
  return {
    id: 'a1',
    number: '10',
    status: 'ISSUED',
    customerName: 'Maria',
    customerDocument: null,
    customerEmail: null,
    customerPhone: null,
    items: [],
    totalCents: 5000,
    issuedAt: '2026-12-05T12:00:00.000Z',
    createdAt: '2026-12-05T12:00:00.000Z',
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

beforeEach(() => {
  vi.clearAllMocks();
  mocks.list.mockResolvedValue({
    items: [
      invoice({ id: 'a1', status: 'ISSUED', totalCents: 5000 }),
      invoice({ id: 'a2', number: '11', status: 'CANCELED', totalCents: 2000 }),
    ],
    total: 2,
    page: 1,
    pageSize: 100,
    summary: { issuedMonthCents: 0, issuedMonthCount: 0, pendingCount: 0, rejectedCount: 0 },
  });
  mocks.downloadAccountingZip.mockResolvedValue({
    blob: new Blob(['zip']),
    fileName: 'contabilidade.zip',
  });
  Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:mock'), revokeObjectURL: vi.fn() });
});

describe('AccountingPanel', () => {
  it('monta o relatório do mês e baixa o ZIP contábil', async () => {
    const user = userEvent.setup();
    const onNotify = vi.fn();
    render(<AccountingPanel onNotify={onNotify} />);

    expect(await screen.findByText(/NFS-e nº 10/)).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith(
      expect.objectContaining({ from: expect.stringMatching(/^\d{4}-\d{2}-01$/), pageSize: 100 })
    );
    // Totais derivados das notas carregadas
    expect(screen.getByText('Emitidas vigentes').parentElement).toHaveTextContent('R$ 50,00');
    expect(screen.getByText('Canceladas').parentElement).toHaveTextContent('R$ 20,00');

    await user.click(screen.getByRole('button', { name: /Baixar ZIP/ }));
    await waitFor(() => expect(mocks.downloadAccountingZip).toHaveBeenCalledTimes(1));
    expect(mocks.downloadAccountingZip.mock.calls[0][0]).toMatch(/^\d{4}-\d{2}$/);
    await waitFor(() =>
      expect(onNotify).toHaveBeenCalledWith(expect.stringContaining('CSV + XMLs'))
    );
  });

  it('mostra estado vazio quando o mês não tem notas', async () => {
    mocks.list.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 100,
      summary: { issuedMonthCents: 0, issuedMonthCount: 0, pendingCount: 0, rejectedCount: 0 },
    });
    render(<AccountingPanel onNotify={vi.fn()} />);
    expect(await screen.findByText('Nenhuma nota neste mês')).toBeInTheDocument();
  });
});
