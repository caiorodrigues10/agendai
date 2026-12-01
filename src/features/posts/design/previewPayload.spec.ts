import { describe, expect, it } from 'vitest';
// Schema REAL do backend (o mesmo que valida `POST /api/posts/designs/preview`).
// O repo do frontend espera o backend irmão no mesmo layout do monorepo local
// (`agendai-projeto/{frontend,backend}`) — o mesmo pressuposto do
// `npm run contract:check` e do CI (`API_CONTRACT_BACKEND`).
import { designPreviewBodySchema } from '../../../../../backend/src/modules/posts/schemas/postsSchemas';
import { createDesignState, designReducer } from '../designReducer';
import { buildPreviewPayload } from './previewPayload';

const SHOP_ID = '11111111-1111-4111-8111-111111111111';

/** Campos legados removidos do Design v3 — recusados com 400 pelo backend. */
const LEGACY_FIELDS = ['templateKey', 'paletteKey', 'designOptions', 'priceSplit'];

function payloadOf(state = createDesignState()) {
  return buildPreviewPayload({
    barbershopId: SHOP_ID,
    designKey: state.designKey,
    designVersion: state.designVersion,
    format: 'portrait',
    designContent: state.designContent,
    designOverrides: state.designOverrides,
  });
}

describe('buildPreviewPayload', () => {
  it('estado inicial: monta o corpo mínimo e o backend aceita', () => {
    const state = designReducer(createDesignState(), {
      type: 'select-design',
      designKey: 'barbershop-ouro-escuro',
      designVersion: 1,
    });

    const payload = payloadOf(state);

    expect(payload).toEqual({
      barbershopId: SHOP_ID,
      designKey: 'barbershop-ouro-escuro',
      designVersion: 1,
      format: 'portrait',
    });
    // Conteúdo/overrides vazios não entram no corpo.
    expect(payload).not.toHaveProperty('data');
    expect(payload).not.toHaveProperty('overrides');

    const parsed = designPreviewBodySchema.safeParse(payload);
    expect(parsed.success).toBe(true);
  });

  it('NUNCA envia os campos legados removidos', () => {
    const state = designReducer(createDesignState(), {
      type: 'select-design',
      designKey: 'barbershop-ouro-escuro',
      designVersion: 1,
    });
    // Rascunho antigo (ou dado hidratado) pode ter vestígio legado: ele não
    // pode vazar para o corpo da prévia.
    const dirty = {
      ...state,
      designContent: {
        ...state.designContent,
        headline: 'Hoje abrimos às 09:00.',
        priceSplit: { items: [] },
        templateKey: 'price-split',
      } as never,
      designOverrides: {
        ...state.designOverrides,
        paletteKey: 'brand',
        designOptions: { priceSplit: true },
      } as never,
    };

    const payload = payloadOf(dirty);
    const serialized = JSON.stringify(payload);

    for (const field of LEGACY_FIELDS) {
      expect(serialized).not.toContain(field);
    }
    expect(designPreviewBodySchema.safeParse(payload).success).toBe(true);
  });

  it('conteúdo do dono: o corpo passa no schema real do backend', () => {
    const state = designReducer(
      designReducer(createDesignState(), {
        type: 'select-design',
        designKey: 'barbershop-ouro-escuro',
        designVersion: 1,
      }),
      { type: 'set-content-field', field: 'headline', value: 'Hoje abrimos às 09:00.' },
    );
    const withServices = designReducer(state, {
      type: 'set-content-services',
      services: [{ name: 'Corte', price: 45, icon: 'scissors' }],
    });
    const withPromo = designReducer(withServices, {
      type: 'set-content-promo',
      promo: { kind: 'percent', percent: 20 },
    });

    const payload = payloadOf(withPromo);

    expect(payload?.data).toMatchObject({
      headline: 'Hoje abrimos às 09:00.',
      services: [{ name: 'Corte', price: 45, icon: 'scissors' }],
      promo: { kind: 'percent', percent: 20 },
    });
    const parsed = designPreviewBodySchema.safeParse(payload);
    expect(parsed.success).toBe(true);
  });

  it('sem estilo escolhido não há prévia (payload nulo)', () => {
    expect(payloadOf()).toBeNull();
  });
});
