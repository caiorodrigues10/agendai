import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { adminOutreachApi as api } from '../../../infra/adminOutreachApi';
import { SendSchedule } from './SendSchedule';

it('salva o horário e os dias escolhidos', async () => {
  const save = vi.spyOn(api, 'saveSchedule').mockResolvedValue(null);
  render(<SendSchedule limits={{ windowStartHour: 9, windowEndHour: 18, sendDays: [1, 2] }} canManage busy={false} run={async (task) => { await task(); }} />);
  fireEvent.change(screen.getByLabelText('Até'), { target: { value: '20' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sáb' }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }));
  expect(save).toHaveBeenCalledWith({ windowStartHour: 9, windowEndHour: 20, sendDays: [1, 2, 6] });
});
