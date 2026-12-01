import { expect, test, type Page, type Route } from '@playwright/test';
import { acceptCookies } from './master/helpers';

/**
 * E2E **mockado** do painel "Combos e Promoções" (dono).
 *
 * Roda sem backend: toda a API `/api/**` é interceptada. O que este spec
 * trava é o **contrato do front**:
 *
 *  · o dono cria um combo → o front envia **apenas ids de serviço** (o preço
 *    é do servidor) e o combo criado volta na listagem;
 *  · o dono cria uma promoção → o front envia a **regra** (tipo, valor,
 *    escopo, cupom) e a promoção volta na listagem com o status exibido;
 *  · o painel **não calcula preço**: o valor enviado é o que o dono digitou
 *    e o servidor devolve o preço final (a UI exibe o que veio).
 */

const SHOP_ID = '11111111-1111-4111-8111-111111111111';
/** O schema do combo exige **UUID** nos ids de serviço (`z.string().uuid()`). */
const SERVICE_CORTE = '22222222-2222-4222-8222-222222222221';
const SERVICE_BARBA = '22222222-2222-4222-8222-222222222222';

const OWNER = {
  id: 'owner-e2e',
  name: 'Dona E2E',
  email: 'dona@e2e.local',
  role: 'OWNER',
  barbershopId: SHOP_ID,
  active: true,
  emailVerified: true,
};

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
  {
    id: SERVICE_BARBA,
    name: 'Barba',
    price: 60,
    avgTimeMinutes: 20,
    icon: 'scissors',
    barbershopId: SHOP_ID,
    active: true,
    publicBookable: true,
  },
];

/** Requests capturados para as asserções. */
type Captured = {
  comboPayload?: Record<string, unknown>;
  promotionPayload?: Record<string, unknown>;
};

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

/**
 * Mock da API. Mantém o estado em memória (combos/promoções criados) para
 * que a listagem devolva o que foi criado — como o backend faria.
 */
async function mockApi(page: Page, captured: Captured) {
  const combos: Array<Record<string, unknown>> = [];
  const promotions: Array<Record<string, unknown>> = [];

  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    // ─── Auth ──────────────────────────────────────────────────────────────
    // O backend responde `{ success, user, accessToken }` no **topo** (não
    // dentro de `data`) — é o que o `AuthContext` consome.
    if (path === '/api/auth/login' || path === '/api/auth/refresh') {
      return json(route, { success: true, user: OWNER, accessToken: 'e2e-access-token' });
    }
    if (path === '/api/auth/me') {
      return json(route, { success: true, user: OWNER });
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
    if (path === `/api/barbershops/${SHOP_ID}/onboarding`) {
      return json(route, { success: true, data: { completed: true, steps: [] } });
    }
    if (path === '/api/services') {
      return json(route, { success: true, data: SERVICES });
    }
    if (path === '/api/users') {
      return json(route, {
        success: true,
        data: [{ id: OWNER.id, name: OWNER.name, email: OWNER.email, role: 'OWNER', active: true }],
      });
    }
    if (path === '/api/service-categories') {
      return json(route, { success: true, data: [] });
    }

    // ─── Combos ───────────────────────────────────────────────────────────
    if (path === `/api/barbershops/${SHOP_ID}/combos`) {
      if (method === 'POST') {
        const payload = (request.postDataJSON() ?? {}) as Record<string, unknown>;
        captured.comboPayload = payload;
        const items = (payload.items ?? []) as Array<{ serviceId: string }>;
        const created = {
          id: 'combo-e2e-1',
          barbershopId: SHOP_ID,
          name: payload.name,
          description: payload.description ?? null,
          comboPrice: payload.comboPrice,
          discountPercent: payload.discountPercent ?? null,
          isActive: payload.isActive !== false,
          validFrom: payload.validFrom ?? null,
          validUntil: payload.validUntil ?? null,
          sortOrder: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          items: items.map((item, index) => ({
            id: `combo-item-${index + 1}`,
            serviceId: item.serviceId,
            serviceName: SERVICES.find(s => s.id === item.serviceId)?.name ?? '',
            variationId: null,
            sortOrder: index,
            originalPrice: 0,
            discountedPrice: 0,
          })),
        };
        combos.push(created);
        return json(route, { success: true, data: created }, 201);
      }
      return json(route, { success: true, data: combos });
    }

    // ─── Promoções ────────────────────────────────────────────────────────
    if (path === `/api/barbershops/${SHOP_ID}/promotions`) {
      if (method === 'POST') {
        const payload = (request.postDataJSON() ?? {}) as Record<string, unknown>;
        captured.promotionPayload = payload;
        const created = {
          id: 'promo-e2e-1',
          barbershopId: SHOP_ID,
          name: payload.name,
          description: payload.description ?? null,
          code: payload.code ?? null,
          type: payload.type,
          value: payload.value,
          scope: payload.scope,
          targetIds: payload.targetIds ?? [],
          stackable: payload.stackable ?? false,
          state: payload.state,
          status: payload.state === 'ACTIVE' ? 'ACTIVE' : 'DRAFT',
          weekdays: payload.weekdays ?? [],
          startMinutes: payload.startMinutes ?? null,
          endMinutes: payload.endMinutes ?? null,
          firstAppointmentOnly: payload.firstAppointmentOnly ?? false,
          professionalIds: [],
          channels: payload.channels ?? ['PUBLIC'],
          maxUses: payload.maxUses ?? null,
          usedCount: 0,
          perClientLimit: payload.perClientLimit ?? 0,
          minPurchase: payload.minPurchase ?? null,
          startAt: payload.startAt,
          endAt: payload.endAt,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        promotions.push(created);
        return json(route, { success: true, data: created }, 201);
      }
      return json(route, { success: true, data: promotions });
    }

    // Qualquer outra chamada: resposta vazia mas bem formada.
    return json(route, { success: true, data: [] });
  });
}

/** Entra no painel do dono (login mockado). */
async function loginAsOwner(page: Page) {
  await page.goto('/login');
  const form = page.locator('form').filter({ has: page.locator('#login-password') });
  await form.locator('input[type="email"]').fill(OWNER.email);
  await form.locator('#login-password').fill('senha-e2e');
  await form.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.waitForURL(/\/app/, { timeout: 20_000 });
}

test.beforeEach(async ({ page }) => {
  await acceptCookies(page);
});

test('dono cria combo e promoção pelo painel (dados mockados)', async ({ page }) => {
  const captured: Captured = {};
  await mockApi(page, captured);

  await loginAsOwner(page);
  await page.goto('/app/offers');

  // ─── Combo ─────────────────────────────────────────────────────────────
  await expect(page.getByRole('heading', { name: 'Combos e Promoções' })).toBeVisible({
    timeout: 20_000,
  });

  await page.getByRole('button', { name: 'Novo combo' }).click();
  const comboDialog = page.getByRole('dialog').filter({ hasText: 'Novo combo' });
  await expect(comboDialog).toBeVisible();

  await comboDialog.getByLabel('Nome do combo').fill('Combo E2E');
  await comboDialog.getByLabel('Preço do combo em reais').fill('140');
  // O formulário envia **ids**: o rateio/preço final é do servidor.
  await comboDialog.getByText('Corte', { exact: true }).click();
  await comboDialog.getByText('Barba', { exact: true }).click();

  await comboDialog.getByRole('button', { name: 'Criar combo' }).click();

  await expect
    .poll(() => captured.comboPayload, { timeout: 15_000 })
    .toBeTruthy();
  expect(captured.comboPayload!.name).toBe('Combo E2E');
  expect(captured.comboPayload!.comboPrice).toBe(140);
  expect(captured.comboPayload!.items).toEqual([
    { serviceId: SERVICE_CORTE, sortOrder: 0 },
    { serviceId: SERVICE_BARBA, sortOrder: 1 },
  ]);
  // O front **não** manda preço por serviço — só ids.
  expect(JSON.stringify(captured.comboPayload!.items)).not.toContain('originalPrice');

  await expect(page.getByText('Combo E2E').first()).toBeVisible({ timeout: 15_000 });

  // ─── Promoção ──────────────────────────────────────────────────────────
  await page.getByRole('tab', { name: /Promoções/ }).click();
  await page.getByRole('button', { name: 'Nova promoção' }).click();

  const promoDialog = page.getByRole('dialog').filter({ hasText: 'Nova promoção' });
  await expect(promoDialog).toBeVisible();

  await promoDialog.getByLabel('Nome da promoção').fill('Promoção E2E');
  await promoDialog.getByLabel('Código do cupom').fill('e2e10');
  await promoDialog.getByLabel('Valor do desconto').fill('12.5');
  // "Percentual (%)" é o tipo padrão do formulário.
  await expect(promoDialog.getByRole('radio', { name: 'Percentual (%)' })).toBeChecked();
  await promoDialog.getByRole('button', { name: 'Tudo', exact: true }).click();
  await promoDialog.getByRole('button', { name: 'Criar promoção' }).click();

  await expect
    .poll(() => captured.promotionPayload, { timeout: 15_000 })
    .toBeTruthy();
  expect(captured.promotionPayload!.name).toBe('Promoção E2E');
  expect(captured.promotionPayload!.code).toBe('E2E10');
  expect(captured.promotionPayload!.type).toBe('PERCENT');
  // Valor fracionário preservado (12,50%) — o servidor recalcula o desconto.
  expect(captured.promotionPayload!.value).toBe(12.5);
  expect(captured.promotionPayload!.scope).toBe('ALL');
  expect(captured.promotionPayload!.targetIds).toEqual([]);

  await expect(page.getByText('Promoção E2E').first()).toBeVisible({ timeout: 15_000 });
});
