import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { AdminSelects } from './AdminSelects';

it('abre a lista própria e entrega o valor ao onChange do select', () => {
  const change = vi.fn();
  render(
    <>
      <select aria-label="Categoria" defaultValue="a" onChange={(e) => change(e.target.value)}>
        <option value="a">Barbearia</option>
        <option value="b">Petshop</option>
      </select>
      <AdminSelects />
    </>,
  );
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'Petshop' }));
  expect(change).toHaveBeenCalledWith('b');
  expect(screen.queryByRole('listbox')).toBeNull();
});
