import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConnectTab } from './ConnectTab';
import type { OutreachOverview } from '../../../infra/adminOutreachApi';

const provision = vi.hoisted(() => vi.fn());
vi.mock('../../../infra/adminOutreachApi', () => ({
  adminOutreachApi: { provision, logout: vi.fn() },
}));

const overview = {
  instance: { configured: true, instanceName: 'outreach', state: 'close' },
} as OutreachOverview;

it('descarta o código antigo e reinicia a conexão ao corrigir o número de divulgação', async () => {
  provision
    .mockResolvedValueOnce({ pairingCode: 'ANTIGO', qrBase64: null, webhookRegistered: true })
    .mockResolvedValueOnce({ pairingCode: 'NOVO', qrBase64: null, webhookRegistered: true });
  render(<ConnectTab overview={overview} canManage busy={false} run={async task => { await task(); }} ask={vi.fn()} />);

  const phone = screen.getByRole('textbox', { name: 'Número do chip com DDD' });
  const generate = screen.getByRole('button', { name: 'Gerar código para este número' });
  expect(generate).toBeDisabled();
  fireEvent.change(phone, { target: { value: '11912345678' } });
  fireEvent.click(generate);
  expect(await screen.findByText('ANTIGO')).toBeVisible();
  fireEvent.change(phone, { target: { value: '21987654321' } });
  expect(screen.queryByText('ANTIGO')).not.toBeInTheDocument();
  fireEvent.click(generate);
  expect(await screen.findByText('NOVO')).toBeVisible();
  await waitFor(() => expect(provision).toHaveBeenLastCalledWith('5521987654321', true));
});
