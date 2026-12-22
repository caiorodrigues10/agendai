import { fireEvent, render, screen, within } from '@testing-library/react';
import { StaffNavigation, StaffResourceDirectory } from './StaffNavigation';

describe('StaffNavigation', () => {
  it('mantém Hoje, Agenda, Clientes e Serviços com rótulos visíveis na barra compacta', () => {
    render(<StaffNavigation activeTab="overview" userRole="OWNER" onNavigate={vi.fn()} />);
    const nav = screen.getByRole('navigation', { name: 'Navegação compacta do painel' });
    const buttons = within(nav).getAllByRole('button');
    expect(buttons.map(button => button.getAttribute('aria-label'))).toEqual([
      'Hoje',
      'Agenda',
      'Clientes',
      'Serviços',
      'Menu',
    ]);
    // Rótulos visíveis (não só aria-label), em alvos de toque de 44px.
    expect(buttons.map(button => button.textContent)).toEqual([
      'Hoje',
      'Agenda',
      'Clientes',
      'Serviços',
      'Menu',
    ]);
    expect(buttons.every(button => button.className.includes('min-h-11'))).toBe(true);
    // Os demais destinos saíram da barra, mas seguem acessíveis pelo Menu.
    expect(within(nav).queryByRole('button', { name: 'Promoções' })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('button', { name: 'Minha página' })).not.toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: 'Hoje' })).toHaveAttribute('aria-current', 'page');
  });

  it('abre as demais áreas no menu Menu', () => {
    render(<StaffNavigation activeTab="overview" userRole="OWNER" onNavigate={vi.fn()} />);
    const nav = screen.getByRole('navigation', { name: 'Navegação compacta do painel' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Menu' }));
    const moreMenu = screen.getByRole('dialog', { name: 'Mais opções' });
    expect(within(moreMenu).getByRole('button', { name: 'Configurações' })).toBeInTheDocument();
    // Promoções e Minha página saíram da barra, mas ficam no Menu.
    expect(within(moreMenu).getByRole('button', { name: 'Promoções' })).toBeInTheDocument();
    expect(within(moreMenu).getByRole('button', { name: 'Minha página' })).toBeInTheDocument();
    // Agenda e Clientes já estão na barra: não se repetem na folha.
    expect(within(moreMenu).queryByRole('button', { name: 'Clientes' })).not.toBeInTheDocument();
    expect(within(moreMenu).queryByRole('button', { name: 'Agenda' })).not.toBeInTheDocument();
  });

  it('agrupa o menu Menu por assunto e mantém a conta fixa no rodapé', () => {
    render(<StaffNavigation activeTab="overview" userRole="OWNER" onNavigate={vi.fn()} />);
    const nav = screen.getByRole('navigation', { name: 'Navegação compacta do painel' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Menu' }));
    const moreMenu = screen.getByRole('dialog', { name: 'Mais opções' });
    const money = within(moreMenu).getByRole('region', { name: 'Dinheiro' });
    expect(within(money).getByRole('button', { name: 'Financeiro' })).toBeInTheDocument();
    expect(within(money).getByRole('button', { name: 'Notas fiscais' })).toBeInTheDocument();
    const business = within(moreMenu).getByRole('region', { name: 'Meu negócio' });
    expect(within(business).getByRole('button', { name: 'Minhas unidades' })).toBeInTheDocument();
    const account = within(moreMenu).getByRole('group', { name: 'Conta' });
    for (const name of ['Configurações', 'Ajuda', 'Plano', 'Perfil']) {
      expect(within(account).getByRole('button', { name })).toBeInTheDocument();
    }
  });

  it('esconde a Agenda da barra e do menu Menu quando o modo é só fila', () => {
    render(<StaffNavigation activeTab="overview" userRole="OWNER" operationMode="QUEUE_ONLY" onNavigate={vi.fn()} />);
    const nav = screen.getByRole('navigation', { name: 'Navegação compacta do painel' });
    // visibleTabs preservado: sem Agenda no modo só fila, nem na barra.
    expect(within(nav).queryByRole('button', { name: 'Agenda' })).not.toBeInTheDocument();
    fireEvent.click(within(nav).getByRole('button', { name: 'Menu' }));
    const moreMenu = screen.getByRole('dialog', { name: 'Mais opções' });
    expect(within(moreMenu).queryByRole('button', { name: 'Agenda' })).not.toBeInTheDocument();
  });

  it('oculta recursos do Pro no menu lateral e compacto quando o plano não libera dashboard', () => {
    render(<StaffNavigation activeTab="overview" userRole="OWNER" hasDashboard={false} onNavigate={vi.fn()} />);
    const sidebar = screen.getByRole('navigation', { name: 'Navegação do painel' });
    expect(within(sidebar).queryByRole('button', { name: 'Relatórios' })).not.toBeInTheDocument();
    expect(within(sidebar).queryByRole('button', { name: 'Financeiro' })).not.toBeInTheDocument();

    const compact = screen.getByRole('navigation', { name: 'Navegação compacta do painel' });
    fireEvent.click(within(compact).getByRole('button', { name: 'Menu' }));
    const moreMenu = screen.getByRole('dialog', { name: 'Mais opções' });
    expect(within(moreMenu).queryByRole('button', { name: 'Relatórios' })).not.toBeInTheDocument();
    expect(within(moreMenu).queryByRole('button', { name: 'Financeiro' })).not.toBeInTheDocument();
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

  it('mostra convite ao Pro sem oferecer recursos bloqueados e retira a configuração inicial após conclusão', () => {
    const onNavigate = vi.fn();
    const { rerender } = render(<StaffResourceDirectory userRole="OWNER" hasDashboard={false} onNavigate={onNavigate} />);
    expect(screen.queryByRole('button', { name: /^Produtos/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Relatórios/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Financeiro/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Conhecer o Pro' }));
    expect(onNavigate).toHaveBeenCalledWith('subscription');
    expect(screen.getByRole('button', { name: /^Configuração inicial/ })).toBeInTheDocument();
    rerender(<StaffResourceDirectory userRole="OWNER" hasDashboard onboardingCompleted onNavigate={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /^Configuração inicial/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Produtos/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Conhecer o Pro' })).not.toBeInTheDocument();
  });
});