import { fireEvent, render, screen } from '@testing-library/react';
import { CampaignList } from './CampaignList';
import type { OutreachCampaign } from '../../../infra/adminOutreachApi';

const action = vi.hoisted(() => vi.fn().mockResolvedValue({}));
vi.mock('../../../infra/adminOutreachApi', () => ({ adminOutreachApi: { action } }));
vi.mock('./useCategories', () => ({
  useCategories: () => ({ list: [{ id: 'global', name: 'Geral' }], active: { id: 'global' } }),
}));

const campaign: OutreachCampaign = {
  id: 'campaign-1',
  name: 'Envio automático',
  status: 'CANCELED',
  startedAt: '2026-12-26T12:00:00.000Z',
  pauseReason: null,
  recipientCount: 23,
  sentCount: 4,
  failedCount: 0,
  skippedCount: 19,
};

it('oferece continuar uma campanha cancelada e confirma a retomada', async () => {
  const ask = vi.fn();
  render(<CampaignList campaigns={{ data: [campaign], meta: { page: 1, limit: 20, total: 1 } }} connected canManage busy={false} run={vi.fn()} ask={ask} onPage={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Continuar campanha' }));
  expect(ask).toHaveBeenCalledWith(expect.objectContaining({ title: 'Continuar campanha' }));
  await ask.mock.calls[0]![0].run();
  expect(action).toHaveBeenCalledWith('campaign-1', 'resume');
});

it('explica quando a conta só pode consultar campanhas', () => {
  render(<CampaignList campaigns={{ data: [campaign], meta: { page: 1, limit: 20, total: 1 } }} connected canManage={false} busy={false} run={vi.fn()} ask={vi.fn()} onPage={vi.fn()} />);
  expect(screen.queryByRole('button', { name: 'Continuar campanha' })).not.toBeInTheDocument();
  expect(screen.getByText(/Sua conta pode consultar campanhas/)).toBeInTheDocument();
});
