import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InvoicesHub } from './InvoicesHub';
import { invoicesApi, type InvoiceListResult } from '../../infra/invoicesApi';

vi.mock('../../infra/invoicesApi', () => ({
  invoicesApi: { list: vi.fn() },
}));

let shopId = 'shop-1';
vi.mock('../../contexts/BarbershopFiltersContext', () => ({
  useBarbershopFilters: () => ({ barbershopId: shopId }),
}));

vi.mock('./useInvoicesRealtime', () => ({ useInvoicesRealtime: () => false }));

const list = vi.mocked(invoicesApi.list);

const emptyResult: InvoiceListResult = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 20,
  summary: { issuedMonthCents: 0, issuedMonthCount: 0, pendingCount: 0, rejectedCount: 0 },
};

beforeEach(() => {
  shopId = 'shop-1';
  vi.clearAllMocks();
  list.mockResolvedValue(emptyResult);
});

it('chip "Cancelamento pendente" filtra a lista com o pseudo-status CANCEL_PENDING', async () => {
  const user = userEvent.setup();
  render(<InvoicesHub />);

  await waitFor(() => expect(list).toHaveBeenCalledWith(expect.objectContaining({ status: '' })));

  await user.click(screen.getByRole('button', { name: 'Cancelamento pendente' }));

  await waitFor(() =>
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'CANCEL_PENDING', page: 1 })
    )
  );
  expect(screen.getByRole('button', { name: 'Cancelamento pendente' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
});

it('cancela a busca do salão anterior ao trocar de contexto e ao sair', async () => {
  list.mockImplementationOnce(() => new Promise<InvoiceListResult>(() => undefined));
  const view = render(<InvoicesHub />);
  await waitFor(() => expect(list).toHaveBeenCalledTimes(1));
  const first = list.mock.calls[0][0]?.signal;
  expect(first?.aborted).toBe(false);
  shopId = 'shop-2';
  view.rerender(<InvoicesHub />);
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
  expect(first?.aborted).toBe(true);
  view.unmount();
  expect(list.mock.calls[1][0]?.signal?.aborted).toBe(true);
});
