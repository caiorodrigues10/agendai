import { describe, expect, it } from 'vitest';
import { PromotionFormSchema } from './schemas.offers';

/**
 * Schema do formulário de promoção (dono).
 *
 * O ponto crítico é o tratamento dos campos numéricos **opcionais**
 * (`maxUses`, `perClientLimit`, `minPurchase`): o react-hook-form devolve
 * `""` quando o `input type="number"` está vazio. Sem o `preprocess`, o
 * `z.coerce.number()` transforma `""` em **0** e o `.min(1)` do limite de
 * usos reprova — o dono **não conseguia salvar a promoção** com o campo
 * "Limite de usos" em branco (que a tela trata como opcional, "∞").
 */

const base = {
  name: 'Promoção de teste',
  description: '',
  code: 'E2E10',
  type: 'PERCENT' as const,
  value: 12.5,
  scope: 'ALL' as const,
  targetIds: [] as string[],
  stackable: false,
  state: 'ACTIVE' as const,
  startAt: '2026-01-01T10:00',
  endAt: '2026-12-31T23:59',
  weekdays: [] as number[],
  startMinutes: '',
  endMinutes: '',
  firstAppointmentOnly: false,
  channels: ['PUBLIC' as const],
};

describe('PromotionFormSchema — campos numéricos opcionais', () => {
  it('aceita o limite de usos vazio (campo opcional, "∞")', () => {
    const result = PromotionFormSchema.safeParse({ ...base, maxUses: '' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.maxUses).toBeUndefined();
  });

  it('aceita "por cliente" e "compra mínima" vazios', () => {
    const result = PromotionFormSchema.safeParse({
      ...base,
      maxUses: '',
      perClientLimit: '',
      minPurchase: '',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.perClientLimit).toBeUndefined();
      expect(result.data.minPurchase).toBeUndefined();
    }
  });

  it('preserva o valor fracionário do desconto (12,50%)', () => {
    const result = PromotionFormSchema.safeParse({ ...base, maxUses: '', value: 12.5 });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.value).toBe(12.5);
  });

  it('rejeita limite de usos preenchido com valor inválido (< 1)', () => {
    const result = PromotionFormSchema.safeParse({ ...base, maxUses: 0 });
    expect(result.success).toBe(false);
  });

  it('rejeita desconto percentual acima de 100%', () => {
    const result = PromotionFormSchema.safeParse({ ...base, value: 120 });
    expect(result.success).toBe(false);
  });
});
