import { render, screen } from '@testing-library/react';
import { ConnectionLog } from './ConnectionLog';

vi.mock('../../../infra/adminOutreachApi', () => ({
  adminOutreachApi: { connectionLog: async () => [{ state: 'close', at: '2026-12-27T15:00:00Z', reason: 'código 500' }] },
}));

it('mostra a desconexão e o motivo', async () => {
  render(<ConnectionLog channel="" state="close" />);
  expect(await screen.findByText('Desconectou')).toBeVisible();
  expect(screen.getByText(/código 500/)).toBeVisible();
});
