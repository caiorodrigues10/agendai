import { fireEvent, render, screen } from '@testing-library/react';
import { CampaignList } from './CampaignList';
import type { OutreachCampaign } from '../../../infra/adminOutreachApi';

import { Categories, categoryState } from './useCategories';
const action = vi.hoisted(() => vi.fn().mockResolvedValue({}));
const remove = vi.hoisted(() => vi.fn().mockResolvedValue({}));
const activate = vi.hoisted(() => vi.fn().mockResolvedValue({}));
vi.mock('../../../infra/adminOutreachApi', () => ({ adminOutreachApi: { action, activate, remove } }));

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
  render(<Categories.Provider value={categoryState([{ id: 'global', name: 'Barbearia', active: true }])}>
    <CampaignList campaigns={{ data: [campaign], meta: { page: 1, limit: 20, total: 1 } }} connected canManage busy={false} run={vi.fn()} ask={ask} onPage={vi.fn()} />
  </Categories.Provider>);
  fireEvent.click(screen.getByRole('button', { name: 'Continuar campanha' }));
  expect(ask).toHaveBeenCalledWith(expect.objectContaining({ title: 'Continuar campanha' }));
  await ask.mock.calls[0]![0].run();
  expect(action).toHaveBeenCalledWith('campaign-1', 'resume');
});

it('explica o bloqueio e só ativa a categoria depois de confirmar', async () => {
  const ask = vi.fn();
  const running: OutreachCampaign = { ...campaign, status: 'RUNNING', sentToday: 0, pendingCount: 19, skippedCount: 0 };
  render(<Categories.Provider value={categoryState([{ id: 'cat-petshop', name: 'Petshop', active: true }])}>
    <CampaignList campaigns={{ data: [running], meta: { page: 1, limit: 20, total: 1 } }} connected canManage busy={false} run={vi.fn()} ask={ask} onPage={vi.fn()} />
  </Categories.Provider>);
  expect(screen.getByText('Categoria inativa')).toBeInTheDocument();
  expect(screen.queryByText('Enviando')).not.toBeInTheDocument();
  expect(screen.getByText('4 de 23 enviados no total')).toBeInTheDocument();
  expect(screen.getByText('19 pendentes')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ativar Barbearia' }));
  expect(activate).not.toHaveBeenCalled();
  await ask.mock.calls[0]![0].run();
  expect(activate).toHaveBeenCalledWith('global');
});

it('explica quando a conta só pode consultar campanhas', () => {
  render(<CampaignList campaigns={{ data: [campaign], meta: { page: 1, limit: 20, total: 1 } }} connected canManage={false} busy={false} run={vi.fn()} ask={vi.fn()} onPage={vi.fn()} />);
  expect(screen.queryByRole('button', { name: 'Continuar campanha' })).not.toBeInTheDocument();
  expect(screen.getByText(/Sua conta pode consultar campanhas/)).toBeInTheDocument();
});

it('exclui uma campanha cancelada só depois de confirmar', async () => {
  const ask = vi.fn();
  render(<CampaignList campaigns={{ data: [campaign], meta: { page: 1, limit: 20, total: 1 } }} connected canManage busy={false} run={vi.fn()} ask={ask} onPage={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
  expect(remove).not.toHaveBeenCalled();
  await ask.mock.calls[0]![0].run();
  expect(remove).toHaveBeenCalledWith('campaign-1');
});
