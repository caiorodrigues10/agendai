import { fireEvent, render, screen } from '@testing-library/react';
import { NumbersSummary } from './NumbersSummary';
import { Categories, categoryState } from './useCategories';

const row = { sentToday: 1, dailyLimit: 30, pending: 4, failures: 0, running: true, pauseReason: null };
vi.mock('../../../infra/adminOutreachApi', () => ({
  adminOutreachApi: { numbers: async () => [{ ...row, channel: '', state: 'open' }, { ...row, channel: 'cat-petshop', state: 'close' }] },
}));

it('alerta o número desconectado e abre a aba dele', async () => {
  const onChannel = vi.fn();
  render(<Categories.Provider value={categoryState([{ id: 'cat-petshop', name: 'Petshop', active: false, ownNumber: true }])}>
    <NumbersSummary onChannel={onChannel} />
  </Categories.Provider>);
  expect(await screen.findByRole('alert')).toHaveTextContent('sem conexão');
  fireEvent.click(screen.getByRole('button', { name: /Desconectado/ }));
  expect(onChannel).toHaveBeenCalledWith('cat-petshop');
});
