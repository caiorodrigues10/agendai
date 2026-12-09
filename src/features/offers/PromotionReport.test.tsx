/// <reference types="vitest/globals" />
import { render, screen } from '@testing-library/react';
import { PromotionReport } from './PromotionReport';
import { Promotion, PromotionUsage } from '../../infra/offersApi';

/**
 * Regressão do `ModalShell` (variant="sheet"): o relatório (lista de usos) tem
 * que ficar dentro do **corpo rolável** — antes ele ia parar dentro do header
 * e o painel cortava a lista.
 */
const promotion = {
  id: 'promo-1',
  barbershopId: '11111111-1111-4111-8111-111111111111',
  name: 'Semana do combo',
} as unknown as Promotion;

const usages: PromotionUsage[] = Array.from({ length: 25 }, (_, index) => ({
  id: `uso-${index}`,
  clientId: 'cliente-1',
  appointmentId: null,
  discountAmount: 10,
  usedAt: '2026-12-08T12:00:00.000Z',
  cancelledAt: null,
}));

describe('PromotionReport — sheet rolável', () => {
  it('renderiza a lista de usos no corpo rolável', () => {
    render(
      <PromotionReport promotion={promotion} usages={usages} loading={false} onClose={vi.fn()} />,
    );

    const dialog = screen.getByRole('dialog');
    const body = dialog.querySelector('[data-modal-body="sheet"]') as HTMLElement;

    expect(body).toBeTruthy();
    expect(body).toHaveClass('overflow-y-auto');
    expect(body).toContainElement(screen.getByText('Usos válidos'));
    expect(dialog.querySelector('header')).not.toContainElement(screen.getByText('Usos válidos'));
  });
});
