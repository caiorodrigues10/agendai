import { fireEvent, render, screen, within } from '@testing-library/react';
import { StaffNavigation, StaffResourceDirectory } from './StaffNavigation';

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

describe('StaffResourceDirectory', () => {
  it('expõe os recursos autorizados e permite abrir diretamente um deles', () => {
    const onNavigate = vi.fn();
    render(<StaffResourceDirectory userRole="EMPLOYEE" permissions={['REPORTS_VIEW']} onNavigate={onNavigate} />);
    const directory = screen.getByRole('region', { name: 'Recursos do painel' });
    expect(within(directory).queryByRole('button', { name: /^Equipe/ })).not.toBeInTheDocument();
    fireEvent.click(within(directory).getByRole('button', { name: /^Relatórios/ }));
    expect(onNavigate).toHaveBeenCalledWith('reports');
  });

  it('sinaliza recursos Pro e retira a configuração inicial após conclusão', () => {
    const { rerender } = render(<StaffResourceDirectory userRole="OWNER" hasDashboard={false} onNavigate={vi.fn()} />);
    expect(screen.getByRole('button', { name: /^Produtos .*Recurso do Pro/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Configuração inicial/ })).toBeInTheDocument();
    rerender(<StaffResourceDirectory userRole="OWNER" hasDashboard onboardingCompleted onNavigate={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /^Configuração inicial/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Produtos/ })).not.toHaveTextContent('Recurso do Pro');
  });
});
