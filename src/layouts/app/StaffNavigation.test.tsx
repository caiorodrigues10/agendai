import { fireEvent, render, screen, within } from '@testing-library/react';
import { StaffNavigation } from './StaffNavigation';

describe('StaffNavigation', () => {
  it('mantém somente os destinos operacionais na barra compacta', () => {
    const { rerender } = render(<StaffNavigation activeTab="overview" userRole="OWNER" onNavigate={vi.fn()} />);
    const nav = screen.getByRole('navigation', { name: 'Navegação compacta do painel' });
    expect(within(nav).getAllByRole('button').map(button => button.textContent)).toEqual([
      'Hoje',
      'Fila',
      'Agenda',
      'Clientes',
      'Mais',
    ]);
    expect(within(nav).getByRole('button', { name: 'Hoje' })).toHaveAttribute('aria-current', 'page');

    rerender(<StaffNavigation activeTab="overview" userRole="OWNER" operationMode="QUEUE_ONLY" onNavigate={vi.fn()} />);
    expect(within(nav).queryByRole('button', { name: 'Agenda' })).not.toBeInTheDocument();

    rerender(<StaffNavigation activeTab="overview" userRole="OWNER" operationMode="APPOINTMENTS_ONLY" onNavigate={vi.fn()} />);
    expect(within(nav).queryByRole('button', { name: 'Fila' })).not.toBeInTheDocument();
  });

  it('abre as demais áreas no menu Mais', () => {
    render(<StaffNavigation activeTab="overview" userRole="OWNER" onNavigate={vi.fn()} />);
    const nav = screen.getByRole('navigation', { name: 'Navegação compacta do painel' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Mais' }));
    const moreMenu = screen.getByRole('dialog', { name: 'Mais opções' });
    expect(within(moreMenu).getByRole('button', { name: 'Configurações' })).toBeInTheDocument();
  });

  it('preserva o menu lateral e seu scroll ao mudar de área', () => {
    const { rerender } = render(<StaffNavigation activeTab="overview" userRole="OWNER" onNavigate={vi.fn()} />);
    const nav = screen.getByRole('navigation', { name: 'Navegação do painel' });
    nav.scrollTop = 240;
    rerender(<StaffNavigation activeTab="settings" userRole="OWNER" onNavigate={vi.fn()} />);
    expect(screen.getByRole('navigation', { name: 'Navegação do painel' })).toBe(nav);
    expect(nav.scrollTop).toBe(240);
    expect(within(nav).getByRole('button', { name: 'Configurações' })).toHaveAttribute('aria-current', 'page');
  });
});
