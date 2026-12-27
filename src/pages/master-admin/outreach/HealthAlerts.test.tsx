import { render, screen } from '@testing-library/react';
import { HealthAlerts } from './HealthAlerts';

vi.mock('../../../infra/adminOutreachApi', () => ({
  adminOutreachApi: { health: async () => [{ channel: '', kind: 'recovery', message: 'A Evolution não está guardando as mensagens' }] },
}));

it('mostra o aviso do número', async () => {
  render(<HealthAlerts />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Número principal');
});
