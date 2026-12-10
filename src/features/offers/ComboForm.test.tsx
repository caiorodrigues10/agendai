/// <reference types="vitest/globals" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ComboForm } from './ComboForm';
import { Service } from '../../types';
import { catalogApi, ServiceCombo } from '../../infra/catalogApi';

// Só o que o form usa ao salvar — os demais testes deste arquivo não submetem.
vi.mock('../../infra/catalogApi', () => ({
  catalogApi: { updateCombo: vi.fn(), createCombo: vi.fn() },
}));

const SERVICE_CORTE = '22222222-2222-4222-8222-222222222221';
const SERVICE_BARBA = '22222222-2222-4222-8222-222222222222';
const SERVICE_LUZES = '22222222-2222-4222-8222-222222222223';

const services: Service[] = [
  { id: SERVICE_CORTE, name: 'Corte', price: 100, avgTimeMinutes: 30, icon: 'scissors' },
  { id: SERVICE_BARBA, name: 'Barba', price: 60, avgTimeMinutes: 20, icon: 'scissors' },
  { id: SERVICE_LUZES, name: 'Luzes', price: 120, avgTimeMinutes: 40, icon: 'scissors' },
];

const existingCombo: ServiceCombo = {
  id: 'combo-1',
  name: 'Corte + Barba',
  description: null,
  comboPrice: 140,
  discountPercent: null,
  isActive: true,
  items: [
    {
      id: 'item-1',
      serviceId: SERVICE_CORTE,
      serviceName: 'Corte',
      originalPrice: 100,
      discountedPrice: 80,
      sortOrder: 0,
    },
    {
      id: 'item-2',
      serviceId: SERVICE_BARBA,
      serviceName: 'Barba',
      originalPrice: 60,
      discountedPrice: 60,
      sortOrder: 1,
    },
  ],
};

const renderForm = (combo?: ServiceCombo | null) =>
  render(
    <ComboForm
      open
      barbershopId='11111111-1111-4111-8111-111111111111'
      services={services}
      combo={combo ?? null}
      onClose={vi.fn()}
      onSaved={vi.fn()}
    />,
  );

const nameInput = () => screen.getByLabelText('Nome do combo') as HTMLInputElement;
const checkService = (name: string) =>
  fireEvent.click(screen.getByRole('checkbox', { name: new RegExp(name) }));

describe('ComboForm — nome do combo', () => {
  it('sugere o nome automaticamente a partir dos serviços marcados (na ordem)', async () => {
    renderForm();

    expect(nameInput()).toHaveValue('');

    checkService('Corte');
    await waitFor(() => expect(nameInput()).toHaveValue('Corte'));

    checkService('Barba');
    await waitFor(() => expect(nameInput()).toHaveValue('Corte + Barba'));
  });

  it('atualiza o nome automático quando um serviço é desmarcado', async () => {
    renderForm();

    checkService('Corte');
    checkService('Barba');
    await waitFor(() => expect(nameInput()).toHaveValue('Corte + Barba'));

    checkService('Corte');
    await waitFor(() => expect(nameInput()).toHaveValue('Barba'));
  });

  it('limpa o nome automático quando não sobra nenhum serviço', async () => {
    renderForm();

    checkService('Corte');
    await waitFor(() => expect(nameInput()).toHaveValue('Corte'));

    checkService('Corte');
    await waitFor(() => expect(nameInput()).toHaveValue(''));
  });

  it('não sobrescreve o nome digitado pelo dono', async () => {
    renderForm();

    fireEvent.change(nameInput(), { target: { value: 'Combo da casa' } });
    checkService('Corte');
    checkService('Barba');

    await waitFor(() => expect(screen.getByRole('button', { name: /Usar nome sugerido/ })).toBeVisible());
    expect(nameInput()).toHaveValue('Combo da casa');
  });

  it('volta a sugerir quando o campo é apagado', async () => {
    renderForm();

    fireEvent.change(nameInput(), { target: { value: 'Combo da casa' } });
    checkService('Corte');
    await waitFor(() => expect(nameInput()).toHaveValue('Combo da casa'));

    fireEvent.change(nameInput(), { target: { value: '' } });
    await waitFor(() => expect(nameInput()).toHaveValue('Corte'));
  });

  it('na edição nunca sobrescreve o nome salvo e oferece a sugestão como ação', async () => {
    renderForm(existingCombo);

    expect(nameInput()).toHaveValue('Corte + Barba');
    expect(screen.queryByRole('button', { name: /Usar nome sugerido/ })).not.toBeInTheDocument();

    // Marcar outro serviço muda a sugestão, mas o nome salvo continua.
    checkService('Luzes');
    const action = await screen.findByRole('button', { name: /Usar nome sugerido/ });
    expect(action).toHaveTextContent('Usar nome sugerido: Corte + Barba + Luzes');
    expect(nameInput()).toHaveValue('Corte + Barba');

    fireEvent.click(action);
    await waitFor(() => expect(nameInput()).toHaveValue('Corte + Barba + Luzes'));
  });

  it('anuncia a sugestão para leitor de tela', async () => {
    renderForm();

    checkService('Corte');
    await waitFor(() =>
      expect(screen.getByText('Nome sugerido: Corte')).toHaveAttribute('aria-live', 'polite'),
    );
  });

  it('mantém o botão de sugestão com alvo de toque de 44 px e foco visível', async () => {
    renderForm(existingCombo);

    checkService('Luzes');
    const action = await screen.findByRole('button', { name: /Usar nome sugerido/ });

    expect(action).toHaveClass('min-h-11');
    expect(action.className).toContain('focus-visible:ring-2');
  });
});

describe('ComboForm — salvar edição', () => {
  beforeEach(() => {
    vi.mocked(catalogApi.updateCombo).mockClear();
    vi.mocked(catalogApi.createCombo).mockClear();
  });

  it('em "Desconto %" envia items e discountPercent (o preço é do servidor)', async () => {
    vi.mocked(catalogApi.updateCombo).mockResolvedValue(existingCombo);
    renderForm(existingCombo);

    fireEvent.click(screen.getByRole('radio', { name: 'Desconto %' }));
    fireEvent.change(screen.getByLabelText('Desconto percentual do combo'), {
      target: { value: '20' },
    });
    checkService('Luzes');

    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(catalogApi.updateCombo).toHaveBeenCalledTimes(1));
    const [, , payload] = vi.mocked(catalogApi.updateCombo).mock.calls[0];

    expect(payload.discountPercent).toBe(20);
    // No modo percentual só o desconto viaja: o preço final (Σ tabela − %) é
    // calculado pelo servidor (100 + 60 + 120 = 280 → menos 20% = 224).
    expect(payload.comboPrice).toBeUndefined();
    // Os itens são os serviços marcados, na ordem em que foram marcados.
    expect(payload.items?.map(item => item.serviceId)).toEqual([
      SERVICE_CORTE,
      SERVICE_BARBA,
      SERVICE_LUZES,
    ]);
  });

  it('trocar de modo preserva o valor digitado em cada modo', async () => {
    vi.mocked(catalogApi.updateCombo).mockResolvedValue(existingCombo);
    renderForm(existingCombo);

    // O preço fixo abre em pt-BR com 2 casas ("140,00").
    expect(screen.getByLabelText('Preço do combo em reais')).toHaveValue('140,00');

    // Preço fixo → Desconto %: digita 15.
    fireEvent.click(screen.getByRole('radio', { name: 'Desconto %' }));
    expect(screen.queryByLabelText('Preço do combo em reais')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Desconto percentual do combo'), {
      target: { value: '15' },
    });

    // Desconto % → Preço fixo: o preço original (140,00) continua lá.
    fireEvent.click(screen.getByRole('radio', { name: 'Preço fixo' }));
    expect(screen.getByLabelText('Preço do combo em reais')).toHaveValue('140,00');

    // Preço fixo → Desconto %: o 15 digitado antes continua lá.
    fireEvent.click(screen.getByRole('radio', { name: 'Desconto %' }));
    expect(screen.getByLabelText('Desconto percentual do combo')).toHaveValue(15);

    // Volta para preço fixo, edita e salva: só o preço fixo é enviado.
    fireEvent.click(screen.getByRole('radio', { name: 'Preço fixo' }));
    fireEvent.change(screen.getByLabelText('Preço do combo em reais'), {
      target: { value: '200' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(catalogApi.updateCombo).toHaveBeenCalledTimes(1));
    const [, , payload] = vi.mocked(catalogApi.updateCombo).mock.calls[0];
    expect(payload.comboPrice).toBe(200);
    expect(payload.discountPercent).toBeNull();
  });

  it('o preço fixo aceita vírgula e ponto e formata 2 casas ao sair do campo', async () => {
    vi.mocked(catalogApi.updateCombo).mockResolvedValue(existingCombo);
    renderForm(existingCombo);

    const priceInput = screen.getByLabelText('Preço do combo em reais');
    fireEvent.change(priceInput, { target: { value: '52,5' } });
    fireEvent.blur(priceInput);
    await waitFor(() => expect(priceInput).toHaveValue('52,50'));

    fireEvent.change(priceInput, { target: { value: '52.5' } });
    fireEvent.blur(priceInput);
    await waitFor(() => expect(priceInput).toHaveValue('52,50'));
  });
});