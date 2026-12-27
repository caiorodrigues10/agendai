import { render, screen } from '@testing-library/react';
import { ErrorLog } from './ErrorLog';

vi.mock('../../../infra/adminOutreachApi', () => ({
  adminOutreachApi: { errors: async () => [{ source: 'evolution', message: 'sem resposta', at: '2026-12-27T15:00:00Z', count: 3 }] },
}));

it('lista o erro com a origem e a repetição', async () => {
  render(<ErrorLog />);
  expect(await screen.findByText('sem resposta')).toBeInTheDocument();
  expect(screen.getByText(/3 vezes seguidas/)).toBeInTheDocument();
});
