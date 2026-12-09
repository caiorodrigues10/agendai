/// <reference types="vitest/globals" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PromotionForm } from './PromotionForm';
import { offersApi, Promotion } from '../../infra/offersApi';

// Só o que o form usa ao salvar — os demais testes deste arquivo não submetem.
vi.mock('../../infra/offersApi', () => ({
  offersApi: { createPromotion: vi.fn(), updatePromotion: vi.fn() },
}));

/**
 * Regressão do `ModalShell` (variant="sheet"): o formulário tem que ficar
 * dentro do **corpo rolável** e o footer (Salvar/Cancelar) fora dele — senão
 * o painel (`overflow-hidden`) empurra as ações para fora da viewport em
 * janelas baixas.
 */
describe('PromotionForm — sheet rolável', () => {
  it('renderiza o formulário no corpo rolável e mantém o footer fora dele', () => {
    render(
      <PromotionForm
        open
        barbershopId='11111111-1111-4111-8111-111111111111'
        services={[]}
        categories={[]}
        combos={[]}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog');
    const body = dialog.querySelector('[data-modal-body="sheet"]') as HTMLElement;
    const footer = dialog.querySelector('[data-modal-footer="sheet"]') as HTMLElement;

    expect(body).toBeTruthy();
    expect(body).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto');
    expect(body).toContainElement(screen.getByLabelText('Nome da promoção'));
    expect(dialog.querySelector('header')).not.toContainElement(
      screen.getByLabelText('Nome da promoção'),
    );

    expect(footer).toBeTruthy();
    expect(footer).toContainElement(screen.getByRole('button', { name: 'Criar promoção' }));
    expect(footer).toContainElement(screen.getByRole('button', { name: 'Cancelar' }));
    expect(body).not.toContainElement(screen.getByRole('button', { name: 'Criar promoção' }));
  });
});

describe('PromotionForm — salvar', () => {
  const renderForm = (promotion?: Promotion | null) =>
    render(
      <PromotionForm
        open
        barbershopId='11111111-1111-4111-8111-111111111111'
        services={[]}
        categories={[]}
        combos={[]}
        promotion={promotion ?? null}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );

  beforeEach(() => {
    vi.mocked(offersApi.createPromotion).mockClear();
    vi.mocked(offersApi.updatePromotion).mockClear();
  });

  it('o payload não leva professionalIds (servidor usa [] por padrão)', async () => {
    vi.mocked(offersApi.createPromotion).mockResolvedValue({} as Promotion);
    renderForm();

    fireEvent.change(screen.getByLabelText('Nome da promoção'), {
      target: { value: 'Promo QA' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar promoção' }));

    await waitFor(() => expect(offersApi.createPromotion).toHaveBeenCalledTimes(1));
    const [, payload] = vi.mocked(offersApi.createPromotion).mock.calls[0];
    // Sem a chave: criação cai no default [] do servidor e a edição não
    // zera uma restrição de profissional já existente.
    expect(payload).not.toHaveProperty('professionalIds');
    expect(payload.name).toBe('Promo QA');
  });

  it('cupom com menos de 3 caracteres é reprovado antes de chamar a API', async () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('Nome da promoção'), {
      target: { value: 'Promo QA' },
    });
    fireEvent.change(screen.getByLabelText('Código do cupom'), {
      target: { value: 'AB' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar promoção' }));

    expect(
      await screen.findByText('O cupom precisa de pelo menos 3 caracteres'),
    ).toBeInTheDocument();
    expect(offersApi.createPromotion).not.toHaveBeenCalled();
  });

  it('cupom vazio continua válido (promoção automática)', async () => {
    vi.mocked(offersApi.createPromotion).mockResolvedValue({} as Promotion);
    renderForm();

    fireEvent.change(screen.getByLabelText('Nome da promoção'), {
      target: { value: 'Promo QA' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar promoção' }));

    await waitFor(() => expect(offersApi.createPromotion).toHaveBeenCalledTimes(1));
    const [, payload] = vi.mocked(offersApi.createPromotion).mock.calls[0];
    expect(payload.code).toBeNull();
  });
});
