/// <reference types="vitest/globals" />
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ComboList, PromotionList } from './OfferLists';
import { ServiceCombo, ServiceComboItem } from '../../infra/catalogApi';
import { Promotion } from '../../infra/offersApi';

/**
 * Cards de combo e promoção do painel do dono.
 *
 * Cobre o contrato de apresentação: campos completos, itens com "+N",
 * duração/desconto derivados (sem inventar número), selo com ícone + texto,
 * interruptor acessível e menu "⋯" com "Excluir" por último.
 */

const makeItem = (over: Partial<ServiceComboItem> = {}): ServiceComboItem => ({
  serviceId: 'svc-1',
  serviceName: 'Corte',
  originalPrice: 100,
  discountedPrice: 80,
  sortOrder: 0,
  ...over,
});

const makeCombo = (over: Partial<ServiceCombo> = {}): ServiceCombo => ({
  id: 'combo-1',
  name: 'Corte + Barba',
  description: 'Combo completo',
  comboPrice: 140,
  discountPercent: null,
  validFrom: null,
  validUntil: null,
  durationMinutes: null,
  isActive: true,
  items: [
    makeItem({ serviceId: 'svc-1', serviceName: 'Corte', originalPrice: 100, discountedPrice: 80, sortOrder: 0 }),
    makeItem({ serviceId: 'svc-2', serviceName: 'Barba', originalPrice: 60, discountedPrice: 60, sortOrder: 1 }),
  ],
  ...over,
});

const makePromotion = (over: Partial<Promotion> = {}): Promotion => ({
  id: 'promo-1',
  name: 'Promo de verão',
  description: null,
  code: 'VERAO10',
  type: 'PERCENT',
  value: 10,
  scope: 'ALL',
  targetIds: [],
  stackable: false,
  state: 'ACTIVE',
  status: 'ACTIVE',
  weekdays: [],
  startMinutes: null,
  endMinutes: null,
  firstAppointmentOnly: false,
  professionalIds: [],
  channels: ['PUBLIC'],
  maxUses: 50,
  usedCount: 12,
  perClientLimit: 0,
  minPurchase: null,
  startAt: '2026-01-01T00:00:00.000Z',
  endAt: '2026-12-31T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

const renderCombos = (
  combos: ServiceCombo[],
  handlers: {
    onEdit?: () => void;
    onToggle?: () => void;
    onDuplicate?: () => void;
    onDelete?: () => void;
    serviceDurations?: ReadonlyMap<string, number>;
  } = {}
) =>
  render(
    <ComboList
      combos={combos}
      serviceDurations={handlers.serviceDurations}
      onEdit={handlers.onEdit ?? vi.fn()}
      onToggle={handlers.onToggle ?? vi.fn()}
      onDuplicate={handlers.onDuplicate ?? vi.fn()}
      onDelete={handlers.onDelete ?? vi.fn()}
    />
  );

const renderPromotions = (
  promotions: Promotion[],
  handlers: {
    onEdit?: () => void;
    onToggle?: () => void;
    onDuplicate?: () => void;
    onReport?: () => void;
    onDelete?: () => void;
  } = {}
) =>
  render(
    <PromotionList
      promotions={promotions}
      onEdit={handlers.onEdit ?? vi.fn()}
      onToggle={handlers.onToggle ?? vi.fn()}
      onDuplicate={handlers.onDuplicate ?? vi.fn()}
      onReport={handlers.onReport ?? vi.fn()}
      onDelete={handlers.onDelete ?? vi.fn()}
    />
  );

describe('ComboList — card de combo', () => {
  it('exibe todos os campos: nome, preço, desconto derivado, duração e itens', () => {
    renderCombos([makeCombo()], {
      serviceDurations: new Map([
        ['svc-1', 30],
        ['svc-2', 20],
      ]),
    });

    expect(screen.getByText('Corte + Barba')).toBeInTheDocument();
    expect(screen.getByText('Combo completo')).toBeInTheDocument();
    // Preço do combo + preço de tabela riscado (100 + 60).
    expect(screen.getByText('R$ 140,00')).toBeInTheDocument();
    expect(screen.getByText('R$ 160,00')).toBeInTheDocument();
    // Desconto derivado: 20 / 160 = 12,5% → arredonda para 13%.
    expect(screen.getByText('-13%')).toBeInTheDocument();
    expect(screen.getByText('economia de R$ 20,00')).toBeInTheDocument();
    // Duração derivada (soma dos serviços) é marcada como aproximada.
    expect(screen.getByText('~50min')).toBeInTheDocument();
    expect(screen.getByText('Ativo')).toBeInTheDocument();
  });

  it('renderiza sem descrição sem quebrar o card', () => {
    renderCombos([makeCombo({ description: null })]);

    expect(screen.getByText('Corte + Barba')).toBeInTheDocument();
    expect(screen.queryByText('Combo completo')).not.toBeInTheDocument();
    expect(screen.getByText('R$ 140,00')).toBeInTheDocument();
  });

  it('com 1 item não mostra o botão "+N"', () => {
    renderCombos([makeCombo({ items: [makeItem()] })]);

    expect(screen.getByText('Corte')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /\+\d+/ })).not.toBeInTheDocument();
  });

  it('com 5+ itens esconde atrás de "+N" expansível (aria-expanded)', () => {
    const fiveItems = ['Corte', 'Barba', 'Massagem', 'Esmalte', 'Escova'].map(
      (serviceName, index) => makeItem({ serviceId: `svc-${index}`, serviceName, sortOrder: index })
    );
    renderCombos([makeCombo({ items: fiveItems })]);

    const toggle = screen.getByRole('button', { name: '+3 serviços' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Corte')).toBeInTheDocument();
    expect(screen.queryByText('Massagem')).not.toBeInTheDocument();

    fireEvent.click(toggle);
    const collapse = screen.getByRole('button', { name: 'Mostrar menos' });
    expect(collapse).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Massagem')).toBeInTheDocument();
    expect(screen.getByText('Esmalte')).toBeInTheDocument();
    expect(screen.getByText('Escova')).toBeInTheDocument();

    fireEvent.click(collapse);
    expect(screen.getByRole('button', { name: '+3 serviços' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.queryByText('Massagem')).not.toBeInTheDocument();
  });

  it('inativo fica esmaecido, legível e com interruptor acessível', () => {
    renderCombos([makeCombo({ isActive: false })]);

    const card = screen.getByText('Corte + Barba').closest('li');
    expect(card).toHaveClass('opacity-70');
    expect(screen.getByText('Inativo')).toBeInTheDocument();

    const toggle = screen.getByRole('switch', { name: 'Ativar combo' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    // Legível mesmo esmaecido.
    expect(screen.getByText('Corte + Barba')).toBeInTheDocument();
    expect(screen.getByText('R$ 140,00')).toBeInTheDocument();
  });

  it('ativa/desativa pelo interruptor visível (não pelo menu)', async () => {
    const onToggle = vi.fn();
    renderCombos([makeCombo()], { onToggle });

    const toggle = screen.getByRole('switch', { name: 'Desativar combo' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(toggle);
    // Aguarda o ciclo do estado de carregamento do card (in/out do busy).
    await waitFor(() => expect(onToggle).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toggle).not.toBeDisabled());
    // O menu não tem ação de ativar/desativar.
    expect(screen.queryByRole('menuitem', { name: 'Ativar' })).not.toBeInTheDocument();
  });

  it('exibe a validade quando o combo tem janela', () => {
    renderCombos([
      makeCombo({ validFrom: '2026-01-01T00:00:00.000Z', validUntil: '2026-12-31T00:00:00.000Z' }),
    ]);

    expect(screen.getByText('Válido de 01/01/2026 até 31/12/2026')).toBeInTheDocument();
  });

  it('usa durationMinutes do combo quando veio preenchido (sem "~")', () => {
    renderCombos([makeCombo({ durationMinutes: 110 })], {
      serviceDurations: new Map([
        ['svc-1', 30],
        ['svc-2', 20],
      ]),
    });

    expect(screen.getByText('1h50')).toBeInTheDocument();
    expect(screen.queryByText('~1h50')).not.toBeInTheDocument();
  });

  it('não inventa desconto quando não há economia', () => {
    const { container } = renderCombos([makeCombo({ comboPrice: 160 })]);

    expect(screen.getByText('R$ 160,00')).toBeInTheDocument();
    expect(container.textContent).not.toContain('%');
    expect(container.textContent).not.toContain('economia de');
  });

  it('mostra o desconto do servidor quando existe', () => {
    renderCombos([makeCombo({ discountPercent: 10 })]);

    expect(screen.getByText('-10%')).toBeInTheDocument();
  });

  it('modo Desconto %: −20%, tabela riscada, economia, 3 itens e duração derivada', () => {
    renderCombos(
      [
        makeCombo({
          comboPrice: 96,
          discountPercent: 20,
          items: [
            makeItem({ serviceId: 'svc-1', serviceName: 'Corte', originalPrice: 45, discountedPrice: 36, sortOrder: 0 }),
            makeItem({ serviceId: 'svc-2', serviceName: 'Barba', originalPrice: 30, discountedPrice: 24, sortOrder: 1 }),
            makeItem({ serviceId: 'svc-3', serviceName: 'Barba terapia', originalPrice: 45, discountedPrice: 36, sortOrder: 2 }),
          ],
        }),
      ],
      {
        serviceDurations: new Map([
          ['svc-1', 30],
          ['svc-2', 20],
          ['svc-3', 30],
        ]),
      },
    );

    expect(screen.getByText('R$ 96,00')).toBeInTheDocument();
    // Tabela riscada = soma dos `originalPrice` (45 + 30 + 45).
    expect(screen.getByText('R$ 120,00')).toBeInTheDocument();
    expect(screen.getByText('-20%')).toBeInTheDocument();
    expect(screen.getByText('economia de R$ 24,00')).toBeInTheDocument();
    // 2 itens visíveis + o terceiro atrás do "+1".
    expect(screen.getByRole('button', { name: '+1 serviço' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+1 serviço' }));
    expect(screen.getByText('Barba terapia')).toBeInTheDocument();
    // Duração derivada dos 3 serviços (30 + 20 + 30 = 80min).
    expect(screen.getByText('~1h20')).toBeInTheDocument();
  });

  it('usa o discountPercent do servidor mesmo sem economia derivada dos itens', () => {
    const { container } = renderCombos([makeCombo({ comboPrice: 160, discountPercent: 20 })]);

    // O percentual do servidor não depende da soma dos itens…
    expect(screen.getByText('-20%')).toBeInTheDocument();
    // …mas sem economia real não há tabela riscada nem economia (nada inventado).
    expect(container.textContent).not.toContain('economia de');
    expect(container.querySelector('.line-through')).toBeNull();
  });

  it('mostra o nome do serviço junto de cada preço', () => {
    renderCombos([makeCombo()]);

    const corte = screen.getByText('Corte').closest('li');
    expect(corte).not.toBeNull();
    expect(within(corte as HTMLElement).getByText('R$ 80,00')).toBeInTheDocument();

    const barba = screen.getByText('Barba').closest('li');
    expect(barba).not.toBeNull();
    expect(within(barba as HTMLElement).getByText('R$ 60,00')).toBeInTheDocument();
  });

  it('o menu "⋯" expõe rótulo acessível, duplicar e excluir por último', () => {
    renderCombos([makeCombo()]);

    const menuButton = screen.getByRole('button', { name: 'Mais ações do combo' });
    expect(menuButton).toHaveAttribute('aria-haspopup', 'menu');
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(menuButton);
    const menu = screen.getByRole('menu', { name: 'Mais ações do combo' });
    expect(within(menu).getAllByRole('menuitem').map(item => item.textContent)).toEqual([
      'Duplicar',
      'Excluir',
    ]);
  });

  it('excluir pede confirmação no padrão do ConfirmDialog', async () => {
    const onDelete = vi.fn();
    renderCombos([makeCombo()], { onDelete });

    fireEvent.click(screen.getByRole('button', { name: 'Mais ações do combo' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Excluir' }));

    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Excluir combo')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });
});

describe('PromotionList — card de promoção', () => {
  it('exibe todos os campos: regra, cupom, vigência, usos e selo', () => {
    renderPromotions([makePromotion()]);

    expect(screen.getByText('Promo de verão')).toBeInTheDocument();
    expect(screen.getByText(/10% de desconto/)).toBeInTheDocument();
    expect(screen.getByText(/cupom VERAO10/)).toBeInTheDocument();
    expect(screen.getByText(/Válida de 01\/01\/2026 até 31\/12\/2026/)).toBeInTheDocument();
    expect(screen.getByText(/12\/50 usos/)).toBeInTheDocument();
    expect(screen.getByText('Ativa')).toBeInTheDocument();
  });

  it('promoção sem código aparece como automática', () => {
    renderPromotions([makePromotion({ code: null })]);

    expect(screen.getByText(/· automática/)).toBeInTheDocument();
  });

  it('selo "Agendada" para rascunho que ainda vai começar', () => {
    renderPromotions([
      makePromotion({ status: 'DRAFT', state: 'DRAFT', startAt: '2099-03-01T00:00:00.000Z' }),
    ]);

    expect(screen.getByText('Agendada')).toBeInTheDocument();
  });

  it('selo "Expirada" para promoção com vigência encerrada', () => {
    renderPromotions([makePromotion({ status: 'EXPIRED' })]);

    expect(screen.getByText('Expirada')).toBeInTheDocument();
  });

  it('promoção fora de ativa fica esmaecida e legível', () => {
    renderPromotions([makePromotion({ status: 'PAUSED' })]);

    const card = screen.getByText('Promo de verão').closest('li');
    expect(card).toHaveClass('opacity-70');
    expect(screen.getByText('Pausada')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Ativar promoção' })).toBeInTheDocument();
  });

  it('interruptor pausa/ativa com rótulo acessível', async () => {
    const onToggle = vi.fn();
    renderPromotions([makePromotion()], { onToggle });

    const toggle = screen.getByRole('switch', { name: 'Pausar promoção' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(toggle);
    await waitFor(() => expect(onToggle).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toggle).not.toBeDisabled());
  });

  it('menu "⋯" traz Duplicar, Ver usos e Excluir por último', () => {
    renderPromotions([makePromotion()]);

    const menuButton = screen.getByRole('button', { name: 'Mais ações da promoção' });
    expect(menuButton).toHaveAttribute('aria-haspopup', 'menu');

    fireEvent.click(menuButton);
    const menu = screen.getByRole('menu', { name: 'Mais ações da promoção' });
    expect(within(menu).getAllByRole('menuitem').map(item => item.textContent)).toEqual([
      'Duplicar',
      'Ver usos',
      'Excluir',
    ]);
  });

  it('ações do menu chamam os handlers correspondentes', () => {
    const onDuplicate = vi.fn();
    const onReport = vi.fn();
    const onEdit = vi.fn();
    renderPromotions([makePromotion()], { onDuplicate, onReport, onEdit });

    fireEvent.click(screen.getByRole('button', { name: 'Mais ações da promoção' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Duplicar' }));
    expect(onDuplicate).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Mais ações da promoção' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Ver usos' }));
    expect(onReport).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('excluir pede confirmação no padrão do ConfirmDialog', async () => {
    const onDelete = vi.fn();
    renderPromotions([makePromotion()], { onDelete });

    fireEvent.click(screen.getByRole('button', { name: 'Mais ações da promoção' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Excluir' }));

    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByText('Excluir promoção')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });
});

describe('interruptor — carregamento e falha', () => {
  it('durante a requisição desabilita o interruptor e ignora novo clique', async () => {
    let resolveToggle: () => void = vi.fn();
    const pending = new Promise<void>(resolve => {
      resolveToggle = resolve;
    });
    const onToggle = vi.fn(() => pending);
    renderCombos([makeCombo()], { onToggle });

    const sw = screen.getByRole('switch', { name: 'Desativar combo' });
    fireEvent.click(sw);

    await waitFor(() => expect(sw).toBeDisabled());
    expect(sw).toHaveAttribute('aria-busy', 'true');
    // Sem duplo clique: o ref trava antes do re-render e o botão está disabled.
    fireEvent.click(sw);
    fireEvent.click(sw);
    expect(onToggle).toHaveBeenCalledTimes(1);

    resolveToggle();
    await waitFor(() => expect(sw).not.toBeDisabled());
    expect(sw).not.toHaveAttribute('aria-busy');
    expect(sw).toHaveAttribute('aria-checked', 'true');
  });

  it('falha na requisição mantém o estado anterior e reabilita o controle', async () => {
    const onToggle = vi.fn(() => Promise.reject(new Error('falhou')));
    renderCombos([makeCombo()], { onToggle });

    const sw = screen.getByRole('switch', { name: 'Desativar combo' });
    fireEvent.click(sw);

    await waitFor(() => expect(onToggle).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(sw).not.toBeDisabled());
    // Estado anterior preservado (sem atualização otimista).
    expect(sw).toHaveAttribute('aria-checked', 'true');
    expect(sw).toHaveAttribute('aria-label', 'Desativar combo');
  });

  it('promoção também desabilita durante a requisição', async () => {
    let resolveToggle: () => void = vi.fn();
    const pending = new Promise<void>(resolve => {
      resolveToggle = resolve;
    });
    const onToggle = vi.fn(() => pending);
    renderPromotions([makePromotion()], { onToggle });

    const sw = screen.getByRole('switch', { name: 'Pausar promoção' });
    fireEvent.click(sw);

    await waitFor(() => expect(sw).toBeDisabled());
    expect(sw).toHaveAttribute('aria-busy', 'true');
    expect(onToggle).toHaveBeenCalledTimes(1);

    resolveToggle();
    await waitFor(() => expect(sw).not.toBeDisabled());
  });
});

describe('listas vazias', () => {
  it('mostra o estado vazio de combos e de promoções', () => {
    const { unmount } = renderCombos([]);
    expect(
      screen.getByText('Nenhum combo cadastrado. Comece agrupando dois ou mais serviços.')
    ).toBeInTheDocument();
    unmount();

    renderPromotions([]);
    expect(
      screen.getByText('Nenhuma promoção cadastrada. Crie um cupom ou uma promoção automática.')
    ).toBeInTheDocument();
  });
});
