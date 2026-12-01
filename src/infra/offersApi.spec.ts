import { describe, expect, it } from 'vitest';
import { normalizePricingQuote } from './offersApi';

/**
 * O motor do backend devolve os agregados como `listTotal` / `discountTotal`.
 * O adaptador converte para o shape da UI (`listPrice` / `discountAmount`) —
 * sem recalcular nada: os números vêm do servidor.
 */
describe('offersApi — normalizePricingQuote', () => {
  it('converte listTotal/discountTotal do motor para o shape da UI', () => {
    const quote = normalizePricingQuote({
      listTotal: 30,
      discountTotal: 3,
      total: 27,
      lines: [],
      appliedPromotions: [
        {
          promotionId: 'promo-1',
          promotionName: 'Promoção 10%',
          promotionCode: 'UI10',
          discount: 3,
        },
      ],
    });

    expect(quote.listPrice).toBe(30);
    expect(quote.discountAmount).toBe(3);
    expect(quote.total).toBe(27);
    expect(quote.savingsPercent).toBe(10);
    expect(quote.appliedPromotions).toHaveLength(1);
  });

  it('aceita também o payload já normalizado (idempotente)', () => {
    const quote = normalizePricingQuote({
      listPrice: 100,
      discountAmount: 25,
      total: 75,
    });

    expect(quote.listPrice).toBe(100);
    expect(quote.discountAmount).toBe(25);
    expect(quote.total).toBe(75);
    expect(quote.savingsPercent).toBe(25);
  });

  it('não deixa o total ficar negativo quando o desconto excede a lista', () => {
    const quote = normalizePricingQuote({ listTotal: 10, discountTotal: 40 });

    expect(quote.total).toBe(0);
    expect(quote.listPrice).toBe(10);
    expect(quote.discountAmount).toBe(40);
  });

  it('sem desconto, a economia percentual é zero', () => {
    const quote = normalizePricingQuote({ listTotal: 30, discountTotal: 0, total: 30 });

    expect(quote.savingsPercent).toBe(0);
    expect(quote.discountAmount).toBe(0);
  });
});
