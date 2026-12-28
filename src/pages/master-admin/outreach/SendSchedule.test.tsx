import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { adminOutreachApi as api } from '../../../infra/adminOutreachApi';
import { SendSchedule } from './SendSchedule';
import { Categories, categoryState } from './useCategories';

it('salva o horário da categoria escolhida', async () => {
  const info = { own: false, windowStartHour: 9, windowEndHour: 18, sendDays: [1, 2] };
  vi.spyOn(api, 'schedule').mockResolvedValue(info);
  const save = vi.spyOn(api, 'saveSchedule').mockResolvedValue({ ...info, own: true });
  render(
    <Categories.Provider value={categoryState([], 'cat-spa')}>
      <SendSchedule canManage busy={false} run={async (task) => { await task(); }} />
    </Categories.Provider>,
  );
  fireEvent.change(await screen.findByLabelText('Até'), { target: { value: '20' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sáb' }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }));
  expect(save).toHaveBeenCalledWith('cat-spa', { windowStartHour: 9, windowEndHour: 20, sendDays: [1, 2, 6] });
  expect(await screen.findByText('Esta categoria tem horário próprio.')).toBeTruthy();
});
