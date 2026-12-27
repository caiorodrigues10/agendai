import { fireEvent, render, screen } from '@testing-library/react';
import { NumberTabs } from './NumberTabs';
import { Categories, categoryState } from './useCategories';

const addNumber = vi.hoisted(() => vi.fn().mockResolvedValue({}));
vi.mock('../../../infra/adminOutreachApi', () => ({ adminOutreachApi: { addNumber, removeNumber: vi.fn() } }));

const saved = [{ id: 'cat-petshop', name: 'Petshop', active: false, ownNumber: true }];

it('mostra uma aba por número e só cria outro depois de confirmar', async () => {
  const ask = vi.fn();
  const onChannel = vi.fn();
  render(<Categories.Provider value={categoryState(saved)}>
    <NumberTabs canManage busy={false} ask={ask} onChannel={onChannel} />
  </Categories.Provider>);
  expect(screen.getAllByRole('button')).toHaveLength(2);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'cat-spa' } });
  expect(addNumber).not.toHaveBeenCalled();
  await ask.mock.calls[0]![0].run();
  expect(addNumber).toHaveBeenCalledWith('cat-spa');
  expect(onChannel).toHaveBeenCalledWith('cat-spa');
});

it('na aba de um número próprio a categoria dela é a ativa', () => {
  expect(categoryState(saved, 'cat-petshop').active.id).toBe('cat-petshop');
});
