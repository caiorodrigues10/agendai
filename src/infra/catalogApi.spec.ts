import { describe, expect, it } from 'vitest';
import { normalizeComboItem, normalizeServiceCombo, RawComboItem } from './catalogApi';

/**
 * O backend devolve o nome do serviço **aninhado** em `service.name`
 * (e `variation.name` para itens com variação) — nunca `serviceName`.
 * Estes testes travam o mapeador que achata o shape cru para o `serviceName`
 * único consumido pela UI, sem tocar no contrato do backend.
 */
describe('catalogApi — normalizeComboItem', () => {
  it('usa service.name (contrato real do backend)', () => {
    const item = normalizeComboItem({
      serviceId: 'svc-1',
      service: { id: 'svc-1', name: '  Corte  ' },
      originalPrice: 100,
      discountedPrice: 80,
      sortOrder: 0,
    });

    expect(item.serviceName).toBe('Corte');
    expect(item.serviceId).toBe('svc-1');
    expect(item.originalPrice).toBe(100);
    expect(item.discountedPrice).toBe(80);
  });

  it('cai para variation.name quando o serviço não traz nome', () => {
    const item = normalizeComboItem({
      serviceId: 'svc-1',
      service: { id: 'svc-1' },
      variation: { id: 'var-1', name: 'Corte na máquina' },
    });

    expect(item.serviceName).toBe('Corte na máquina');
  });

  it('aceita serviceName legado (mocks/testes antigos)', () => {
    const item = normalizeComboItem({
      serviceId: 'svc-1',
      serviceName: 'Barba',
    });

    expect(item.serviceName).toBe('Barba');
  });

  it('vira string vazia quando não há nome em lugar nenhum', () => {
    const item = normalizeComboItem({ serviceId: 'svc-1' });

    expect(item.serviceName).toBe('');
  });

  it('preenche campos numéricos ausentes com zero', () => {
    const item = normalizeComboItem({ serviceId: 'svc-1', serviceName: 'Corte' });

    expect(item.originalPrice).toBe(0);
    expect(item.discountedPrice).toBe(0);
    expect(item.sortOrder).toBe(0);
    expect(item.variationId).toBeNull();
  });
});

describe('catalogApi — normalizeServiceCombo', () => {
  it('normaliza todos os itens e mantém o resto do combo intacto', () => {
    const raw = {
      id: 'combo-1',
      name: 'Corte + Barba',
      comboPrice: 140,
      discountPercent: null,
      isActive: true,
      items: [
        { serviceId: 'svc-1', service: { name: 'Corte' }, originalPrice: 100, discountedPrice: 80, sortOrder: 0 },
        { serviceId: 'svc-2', serviceName: 'Barba', originalPrice: 60, discountedPrice: 60, sortOrder: 1 },
      ] satisfies RawComboItem[],
    };

    const combo = normalizeServiceCombo(raw);

    expect(combo.name).toBe('Corte + Barba');
    expect(combo.comboPrice).toBe(140);
    expect(combo.items.map(item => item.serviceName)).toEqual(['Corte', 'Barba']);
  });

  it('itens ausentes viram lista vazia (não quebra o card)', () => {
    const combo = normalizeServiceCombo({
      id: 'combo-2',
      name: 'Sem itens',
      comboPrice: 0,
      isActive: false,
    });

    expect(combo.items).toEqual([]);
  });
});
