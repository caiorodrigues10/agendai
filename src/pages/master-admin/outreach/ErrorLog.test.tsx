import { render, screen } from '@testing-library/react';
import { ErrorLog } from './ErrorLog';

const errors = vi.hoisted(() => vi.fn());
vi.mock('../../../infra/adminOutreachApi', () => ({ adminOutreachApi: { errors } }));
const row = { source: 'evolution', message: 'sem resposta', at: '2026-12-27T15:00:00Z', count: 3 };

beforeEach(() => { localStorage.clear(); errors.mockResolvedValue([row]); });

it('lista o erro com a origem e a repetição', async () => {
  render(<ErrorLog />);
  expect(await screen.findByText('sem resposta')).toBeInTheDocument();
  expect(screen.getByText(/3 vezes seguidas/)).toBeInTheDocument();
});

it('mostra a última lista salva com o servidor fora do ar', async () => {
  localStorage.setItem('outreach:errors', JSON.stringify([row]));
  errors.mockRejectedValue(new Error('fora'));
  render(<ErrorLog />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Sem contato');
  expect(screen.getByText('sem resposta')).toBeInTheDocument();
});
