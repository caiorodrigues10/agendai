import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LuUsers } from 'react-icons/lu';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminTabBar } from './AdminTabBar';

const items = ['team', 'users', 'overview', 'tickets', 'accounts', 'whatsapp'].map((id) => ({
  to: `/master/${id}`,
  icon: LuUsers,
  label: id,
}));

const show = (phone: boolean, onMenu = vi.fn()) => {
  vi.stubGlobal('matchMedia', () => ({ matches: phone, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  render(
    <MemoryRouter initialEntries={['/master/whatsapp/shops']}>
      <AdminTabBar items={items} menuOpen={false} onMenu={onMenu} />
    </MemoryRouter>,
  );
  return onMenu;
};

describe('AdminTabBar', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('mostra quatro atalhos, marca a tela atual e abre o menu', () => {
    const onMenu = show(true);
    expect(screen.getAllByRole('link')).toHaveLength(4);
    expect(screen.getByRole('link', { name: 'whatsapp' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    expect(onMenu).toHaveBeenCalled();
  });

  it('não aparece em tela grande', () => {
    show(false);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});
