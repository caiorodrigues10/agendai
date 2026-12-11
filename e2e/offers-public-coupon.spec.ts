import { expect, test, type Page, type Route } from '@playwright/test';
import { acceptCookies } from './master/helpers';

/**
 * E2E **mockado** da agenda pública (`/queue/:id`) com o motor de
 * combos/promoções.
 *
 * Roda sem backend: toda a API `/api/**` é interceptada por um "servidor"
 * de mentira que aplica as mesmas regras do motor real (preço de tabela,
 * cupom percentual sobre o total, snapshot do preço no agendamento).
 *
 * O que este spec trava é o **contrato do front**:
 *
 *  · a cotação vai para o servidor com **apenas ids** (serviço/combo) —
 *    o front nunca manda nem calcula preço;
 *  · o cupom é **validado pelo servidor** (`POST /offers/coupon`) — o front
 *    não decide se o cupom vale;
 *  · a economia exibida ("economia de X%" / "Você economiza R$ …") vem do
 *    agregado devolvido pelo servidor, não de conta feita na tela;
 *  · o agendamento público leva o **cupom** e o preço é do servidor.
 */

const SHOP_ID = '11111111-1111-4111-8111-111111111111';
const SERVICE_CORTE = '22222222-2222-4222-8222-222222222221';
const STAFF_ID = '33333333-3333-4333-8333-333333333333';
const COMBO_ID = '44444444-4444-4444-8444-444444444444';
const COUPON_CODE = 'E2E10';

/** Catálogo de mentira: preço de tabela por item (o front nunca vê isto). */
const LIST_PRICES: Record<string, number> = {
  [SERVICE_CORTE]: 100,
  [COMBO_ID]: 160,
};

/** Preço do combo (o servidor cobra o combo, não a soma dos serviços). */
const COMBO_PRICES: Record<string, number> = {
  [COMBO_ID]: 120,
};

/** Cupom de mentira: 12,5% de desconto sobre o saldo (após o combo). */
const COUPON_PERCENT = 12.5;

const SERVICES = [
  {
    id: SERVICE_CORTE,
    name: 'Corte',
    price: 100,
    avgTimeMinutes: 30,
    icon: 'scissors',
    barbershopId: SHOP_ID,
    active: true,
    publicBookable: true,
  },
];

type Captured = {
  quotePayloads: Array<Record<string, unknown>>;
  couponPayload?: Record<string, unknown>;
  bookingPayload?: Record<string, unknown>;
};

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

/** Cotação de mentira: mesma forma do motor (`listTotal`/`discountTotal`). */
function fakeQuote(payload: Record<string, unknown>) {
  const items = (payload.items ?? []) as Array<{ kind: string; refId: string }>;
  const listTotal = items.reduce((sum, item) => sum + (LIST_PRICES[item.refId] ?? 0), 0);
  // Desconto do próprio combo (serviço não tem preço próprio).
  const comboDiscount = items.reduce(
    (sum, item) =>
      item.kind === 'COMBO'
        ? sum + (LIST_PRICES[item.refId] ?? 0) - (COMBO_PRICES[item.refId] ?? LIST_PRICES[item.refId] ?? 0)
        : sum,
    0,
  );
  // Saldo após o combo — base do cupom (regra do motor: stackable sobre o saldo).
  const balance = Math.max(listTotal - comboDiscount, 0);
  const couponCode = String(payload.couponCode ?? '').toUpperCase();
  const hasCoupon = couponCode === COUPON_CODE;
  const couponDiscount = hasCoupon ? Math.round(balance * (COUPON_PERCENT / 100) * 100) / 100 : 0;
  const discountTotal = Math.round((comboDiscount + couponDiscount) * 100) / 100;
  const total = Math.max(listTotal - discountTotal, 0);

  return {
    success: true,
    data: {
      listTotal,
      discountTotal,
      total,
      lines: items.map(item => {
        const listPrice = LIST_PRICES[item.refId] ?? 0;
        const itemDiscount =
          item.kind === 'COMBO' ? listPrice - (COMBO_PRICES[item.refId] ?? listPrice) : 0;
        return {
          kind: item.kind,
          refId: item.refId,
          name: item.refId === COMBO_ID ? 'Combo E2E' : 'Corte',
          quantity: 1,
          unitListPrice: listPrice,
          listPrice,
          discountAmount: itemDiscount + (hasCoupon ? couponDiscount : 0),
          finalPrice: Math.max(listPrice - itemDiscount - (hasCoupon ? couponDiscount : 0), 0),
          durationMinutes: 30,
          services: [],
          appliedOffers: hasCoupon
            ? [
                {
                  promotionId: '55555555-5555-4555-8555-555555555555',
                  name: 'Promoção E2E',
                  code: COUPON_CODE,
                  type: 'PERCENT',
                  value: COUPON_PERCENT,
                  discount: couponDiscount,
                },
              ]
            : [],
        };
      }),
      appliedPromotions: hasCoupon
        ? [
            {
              promotionId: '55555555-5555-4555-8555-555555555555',
              promotionName: 'Promoção E2E',
              promotionCode: COUPON_CODE,
              discount: couponDiscount,
            },
          ]
        : [],
    },
  };
}

async function mockApi(page: Page, captured: Captured) {
  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    // ─── Auth (visitante anônimo) ─────────────────────────────────────────
    if (path.startsWith('/api/auth/')) {
      return json(route, { success: false, message: 'Não autenticado' }, 401);
    }

    // ─── Salão ─────────────────────────────────────────────────────────────
    if (path === `/api/barbershops/${SHOP_ID}`) {
      return json(route, {
        success: true,
        data: {
          id: SHOP_ID,
          name: 'Salão E2E',
          shopName: 'Salão E2E',
          whatsapp: '11999999999',
          active: true,
          operationMode: 'HYBRID',
          openingMode: 'AUTO',
          businessSegment: 'BARBERSHOP',
          targetAudience: 'MASCULINE',
        },
      });
    }
    if (path === `/api/barbershops/${SHOP_ID}/schedule`) {
      return json(route, {
        success: true,
        data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
          dayOfWeek,
          isOpen: true,
          openTime: '09:00',
          closeTime: '18:00',
        })),
      });
    }
    if (path === `/api/barbershops/${SHOP_ID}/page-theme`) {
      return json(route, { success: true, data: null });
    }
    if (path === `/api/barbershops/${SHOP_ID}/public-products`) {
      return json(route, { success: true, data: [] });
    }
    if (path === `/api/barbershops/${SHOP_ID}/staff`) {
      return json(route, {
        success: true,
        data: [{ id: STAFF_ID, name: 'Barbeiro E2E' }],
      });
    }
    if (path === '/api/services') {
      return json(route, { success: true, data: SERVICES });
    }

    // ─── Fila / agenda ─────────────────────────────────────────────────────
    if (path === '/api/queue' || path === '/api/queue/metrics') {
      return json(route, { success: true, data: path.endsWith('metrics') ? { completedCount: 0, peopleWaiting: 0 } : [] });
    }
    if (path === '/api/appointments' || path === '/api/appointments/availability') {
      return json(route, { success: true, data: [] });
    }
    if (path === '/api/appointments/slots') {
      return json(route, {
        success: true,
        data: [{ time: '10:00', staffId: null, durationMinutes: 30 }],
      });
    }
    if (path === '/api/appointments/public' && method === 'POST') {
      captured.bookingPayload = (request.postDataJSON() ?? {}) as Record<string, unknown>;
      return json(route, {
        success: true,
        data: { id: '66666666-6666-4666-8666-666666666666', manageToken: 'e2e-manage-token' },
      }, 201);
    }

    // ─── Ofertas (combos/promoções públicas) ───────────────────────────────
    if (path === `/api/barbershops/${SHOP_ID}/offers`) {
      return json(route, {
        success: true,
        data: {
          combos: [
            {
              id: COMBO_ID,
              name: 'Combo E2E',
              description: 'Corte + Barba',
              listPrice: 160,
              price: 120,
              savings: 40,
              savingsPercent: 25,
              durationMinutes: 50,
              services: [
                { id: SERVICE_CORTE, name: 'Corte', price: 100, durationMinutes: 30 },
              ],
              validFrom: null,
              validUntil: null,
            },
          ],
          promotions: [
            {
              id: '55555555-5555-4555-8555-555555555555',
              name: 'Promoção E2E',
              code: COUPON_CODE,
              type: 'PERCENT',
              value: COUPON_PERCENT,
              scope: 'ALL',
              description: '12,5% de desconto',
              endsAt: '2099-12-31T23:59:59.000Z',
            },
          ],
        },
      });
    }
    if (path === `/api/barbershops/${SHOP_ID}/offers/coupon` && method === 'POST') {
      const payload = (request.postDataJSON() ?? {}) as Record<string, unknown>;
      captured.couponPayload = payload;
      const code = String(payload.code ?? '').toUpperCase();
      if (code !== COUPON_CODE) {
        return json(route, {
          success: true,
          data: { valid: false, reason: 'Cupom inválido ou expirado.', code },
        });
      }
      return json(route, {
        success: true,
        data: {
          valid: true,
          reason: null,
          code,
          promotionId: '55555555-5555-4555-8555-555555555555',
          name: 'Promoção E2E',
          type: 'PERCENT',
          value: COUPON_PERCENT,
        },
      });
    }
    if (path === `/api/barbershops/${SHOP_ID}/offers/quote` && method === 'POST') {
      const payload = (request.postDataJSON() ?? {}) as Record<string, unknown>;
      captured.quotePayloads.push(payload);
      return json(route, fakeQuote(payload));
    }

    // Qualquer outra chamada: resposta vazia mas bem formada.
    return json(route, { success: true, data: [] });
  });
}

/** Abre a agenda pública e vai para a aba "Agenda". */
async function openPublicAgenda(page: Page) {
  await page.goto(`/queue/${SHOP_ID}`);
  await page.getByRole('tab', { name: 'Agenda' }).click();
  await expect(page.getByRole('heading', { name: 'Escolha o dia' })).toBeVisible();
  await page.locator('.ag-calendar .rdp-day_button:not([disabled])').nth(1).click();
  await expect(page.getByRole('heading', { name: 'Selecione o Serviço' })).toBeVisible({
    timeout: 30_000,
  });
}

test.beforeEach(async ({ page }) => {
  await acceptCookies(page);
});

test('cliente público aplica cupom e vê a economia (dados mockados)', async ({ page }) => {
  const captured: Captured = { quotePayloads: [] };
  await mockApi(page, captured);

  await openPublicAgenda(page);

  // 1) Serviço (preço de tabela vem do servidor).
  await page.getByRole('heading', { name: 'Corte', exact: true }).click();

  // 2) Horário — habilita a cotação (data + serviço + horário).
  await page.getByRole('button', { name: '10:00', exact: true }).click();

  // 3) Cupom: a validade é decidida pelo servidor.
  await page.getByLabel('Cupom de desconto').fill('e2e10');
  await page.getByRole('button', { name: 'Aplicar cupom' }).click();
  await expect(page.getByText('Cupom E2E10 aplicado')).toBeVisible({ timeout: 15_000 });

  // O front mandou o código **como digitado** (normalizado), nunca o preço.
  expect(captured.couponPayload?.code).toBe('E2E10');

  // 4) Economia exibida — números do servidor (12,5% de R$ 100,00).
  const summary = page.getByText('Resumo do agendamento').locator('..');
  await expect(summary).toContainText('economia de 12.5%', { timeout: 15_000 });
  await expect(summary).toContainText('R$ 87,50');
  await expect(summary).toContainText('R$ 12,50');

  // 5) A cotação vai com **ids apenas** + cupom.
  const quote = captured.quotePayloads.find(p => p.couponCode === COUPON_CODE);
  expect(quote).toBeTruthy();
  expect(quote!.items).toEqual([{ kind: 'SERVICE', refId: SERVICE_CORTE }]);
  expect(JSON.stringify(quote)).not.toContain('price');

  // 6) Agendamento público leva o cupom.
  await page.getByPlaceholder('Seu nome completo').fill('Cliente E2E');
  await page.getByPlaceholder('WhatsApp (11) 99999-9999').fill('11987654321');
  await page.getByRole('button', { name: /Confirmar Agendamento/ }).click();

  await expect(page.getByRole('heading', { name: 'Agendamento Confirmado!' })).toBeVisible({
    timeout: 20_000,
  });
  expect(captured.bookingPayload?.couponCode).toBe(COUPON_CODE);
  expect(captured.bookingPayload?.serviceId).toBe(SERVICE_CORTE);
  expect(captured.bookingPayload?.time).toBe('10:00');
});

test('cliente público escolhe um combo e vê o preço do combo (dados mockados)', async ({ page }) => {
  const captured: Captured = { quotePayloads: [] };
  await mockApi(page, captured);

  await openPublicAgenda(page);

  // O combo do salão aparece na agenda pública (preço do servidor).
  await expect(page.getByRole('heading', { name: 'Combo E2E' })).toBeVisible({ timeout: 20_000 });

  await page.getByRole('button', { name: /Combo E2E/ }).click();
  await page.getByRole('button', { name: '10:00', exact: true }).click();

  const summary = page.getByText('Resumo do agendamento').locator('..');
  await expect(summary).toContainText('R$ 160,00', { timeout: 15_000 });
  await expect(summary).toContainText('R$ 120,00');
  // 40 de 160 = 25% de economia (calculado pelo "servidor" mockado).
  await expect(summary).toContainText('economia de 25%');

  // Sem cupom: a cotação do combo leva **o id do combo** (não os serviços).
  const quote = captured.quotePayloads.at(-1);
  expect(quote?.items).toEqual([{ kind: 'COMBO', refId: COMBO_ID }]);
  expect(quote?.couponCode).toBeNull();
});
