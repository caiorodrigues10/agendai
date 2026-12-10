import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createDesignState, designReducer } from '../designReducer';
import { buildPreviewPayload } from './previewPayload';

/**
 * Schema REAL do backend (o mesmo que valida `POST /api/posts/designs/preview`).
 *
 * O frontend espera o backend irmão no mesmo layout do monorepo local
 * (`agendai-projeto/{frontend,backend}`) — o mesmo pressuposto do
 * `npm run contract:check` e do CI (`API_CONTRACT_BACKEND`). Um import
 * estático derrubaria o arquivo inteiro quando o backend não está presente,
 * então o schema entra por `import.meta.glob` (expandido no transform pelo
 * Vite): sem correspondência os testes de contrato são **pulados com aviso**
 * (o `contract:check` continua reprovar sem backend).
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(here, '../../../..');
const backendRoot = path.resolve(
  process.env.API_CONTRACT_BACKEND || path.join(frontendRoot, '../backend')
);
const schemaFile = path.join(backendRoot, 'src/modules/posts/schemas/postsSchemas.ts');

interface PreviewSchema {
  safeParse(payload: unknown): { success: boolean };
}

const backendSchemas = import.meta.glob<{ designPreviewBodySchema: PreviewSchema }>(
  '../../../../../backend/src/modules/posts/schemas/postsSchemas.ts',
  { eager: true }
);
const designPreviewBodySchema: PreviewSchema | null =
  Object.values(backendSchemas)[0]?.designPreviewBodySchema ?? null;

if (!designPreviewBodySchema) {
  // eslint-disable-next-line no-console -- aviso visível de teste pulado
  console.warn(
    `[previewPayload] Schema do backend não encontrado em "${schemaFile}" — testes de contrato ` +
      'com designPreviewBodySchema pulados. É esperado o backend irmão em ../backend ' +
      '(o CI define API_CONTRACT_BACKEND para o contract:check).'
  );
}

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

/** Estado inicial com um design escolhido. */
function initialState() {
  return designReducer(createDesignState(), {
    type: 'select-design',
    designKey: 'barbershop-ouro-escuro',
    designVersion: 1,
  });
}

/** Estado do dono com título, serviços e promoção preenchidos. */
function ownerContentState() {
  const withHeadline = designReducer(
    designReducer(createDesignState(), {
      type: 'select-design',
      designKey: 'barbershop-ouro-escuro',
      designVersion: 1,
    }),
    { type: 'set-content-field', field: 'headline', value: 'Hoje abrimos às 09:00.' }
  );
  const withServices = designReducer(withHeadline, {
    type: 'set-content-services',
    services: [{ name: 'Corte', price: 45, icon: 'scissors' }],
  });
  return designReducer(withServices, {
    type: 'set-content-promo',
    promo: { kind: 'percent', percent: 20 },
  });
}

/** Rascunho antigo com vestígios dos campos legados (não podem vazar). */
function dirtyState() {
  const state = initialState();
  return {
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
}

describe('buildPreviewPayload — corpo enviado', () => {
  it('estado inicial monta o corpo mínimo (sem data nem overrides vazios)', () => {
    const payload = payloadOf(initialState());

    expect(payload).toEqual({
      barbershopId: SHOP_ID,
      designKey: 'barbershop-ouro-escuro',
      designVersion: 1,
      format: 'portrait',
    });
    expect(payload).not.toHaveProperty('data');
    expect(payload).not.toHaveProperty('overrides');
  });

  it('NUNCA envia os campos legados removidos', () => {
    const payload = payloadOf(dirtyState());
    const serialized = JSON.stringify(payload);

    for (const field of LEGACY_FIELDS) {
      expect(serialized).not.toContain(field);
    }
  });

  it('conteúdo do dono vira data com headline, serviços e promoção', () => {
    const payload = payloadOf(ownerContentState());

    expect(payload?.data).toMatchObject({
      headline: 'Hoje abrimos às 09:00.',
      services: [{ name: 'Corte', price: 45, icon: 'scissors' }],
      promo: { kind: 'percent', percent: 20 },
    });
  });

  it('sem estilo escolhido não há prévia (payload nulo)', () => {
    expect(payloadOf()).toBeNull();
  });
});

describe.skipIf(!designPreviewBodySchema)(
  'buildPreviewPayload — contrato com o schema real do backend',
  () => {
    const schema = designPreviewBodySchema!;

    it('estado inicial é aceito pelo schema do backend', () => {
      expect(schema.safeParse(payloadOf(initialState())).success).toBe(true);
    });

    it('corpo sem os campos legados (mesmo com vestígios no estado) é aceito', () => {
      expect(schema.safeParse(payloadOf(dirtyState())).success).toBe(true);
    });

    it('conteúdo do dono é aceito pelo schema do backend', () => {
      expect(schema.safeParse(payloadOf(ownerContentState())).success).toBe(true);
    });
  }
);
