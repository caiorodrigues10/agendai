import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { adminOutreachApi as api } from '../../../infra/adminOutreachApi';
import { DailyLimit } from './DailyLimit';
import { Categories, categoryState } from './useCategories';

it('salva o limite da categoria', async () => {
  vi.spyOn(api, 'categoryLimit').mockResolvedValue({ limit: null, sentToday: 3, effectiveLimit: 20 });
  const save = vi.spyOn(api, 'saveCategoryLimit').mockResolvedValue({ limit: 10, sentToday: 3, effectiveLimit: 20 });
  render(
    <Categories.Provider value={categoryState([], 'cat-spa')}>
      <DailyLimit canManage busy={false} run={async (task) => { await task(); }} />
    </Categories.Provider>,
  );
  fireEvent.change(await screen.findByLabelText('Mensagens por dia nesta categoria'), { target: { value: '10' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar limite' }));
  await waitFor(() => expect(save).toHaveBeenCalledWith('cat-spa', 10));
});
