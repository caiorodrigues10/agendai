import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { acceptCookies } from './master/helpers';

/**
 * E2E **opt-in** do sistema de combos/promoções contra o BACKEND REAL.
 *
 * Os specs mockados (`offers-owner.spec.ts`, `offers-public-coupon.spec.ts`)
 * travam o contrato do front, mas não provam que o **servidor** aceita e
 * calcula os mesmos números. Este spec fecha a lacuna:
 *
 *   E2E_BASE_URL=http://127.0.0.1:3003 \
 *   OFFERS_REAL_BACKEND=1 \
 *   E2E_OWNER_EMAIL=... E2E_OWNER_PASSWORD=... \
 *   npx playwright test e2e/offers-real-backend.spec.ts --project=desktop-chromium
 *
 * O dev server do Vite faz proxy de `/api` para o backend em :3333 (ver
 * `vite.config.ts`). Sem essas envs o spec é ignorado (mesmo padrão do
 * `post-editor-real-backend.spec.ts`).
 *
 * O que este spec prova (com o banco de verdade):
 *
 *  · a promoção criada **pelo painel** com 12,50% é gravada como `12.50`
 *    (`Voucher.value` é `Decimal(12,2)`) e devolvida como `12.5`;
 *  · a cotação pública aplica **12,5%** do preço de tabela, com centavo
 *    exato (12,5% de R$ 80,00 = R$ 10,00 — e de R$ 137,50 = R$ 17,19);
 *  · o cupom fixo de **R$ 7,35** entra como desconto de 7,35 (fracionário
 *    em centavos, não truncado para 7 ou arredondado para 7,4).
 *
 * Nada é deixado para trás: as promoções criadas são removidas no fim.
 */

const enabled =
  process.env.OFFERS_REAL_BACKEND === '1' &&
  Boolean(
    process.env.E2E_BASE_URL &&
      process.env.E2E_OWNER_EMAIL &&
      process.env.E2E_OWNER_PASSWORD,
  );

test.skip(
  !enabled,
  'Backend real: defina OFFERS_REAL_BACKEND=1, E2E_BASE_URL (:3003), E2E_OWNER_EMAIL e E2E_OWNER_PASSWORD',
);

const PERCENT_VALUE = 12.5;
const FIXED_VALUE = 7.35;

/** Sufixo único por execução (evita colisão com o cupom de outra rodada). */
const RUN_ID = Date.now().toString(36).toUpperCase().slice(-6);

interface Session {
  accessToken: string;
  barbershopId: string;
}

/** Login pela UI (sessão real) capturando o token da resposta. */
async function loginOwner(page: Page): Promise<Session> {
  await acceptCookies(page);
  await page.goto('/login');
  const form = page.locator('form').filter({ has: page.locator('#login-password') });
  await form.locator('input[type="email"]').fill(process.env.E2E_OWNER_EMAIL!);
  await form.locator('#login-password').fill(process.env.E2E_OWNER_PASSWORD!);

  const [response] = await Promise.all([
    page.waitForResponse(
      res => res.request().method() === 'POST' && res.url().includes('/api/auth/login'),
    ),
    form.getByRole('button', { name: 'Entrar', exact: true }).click(),
  ]);

  if (response.status() !== 200) {
    throw new Error(`login falhou (${response.status()}): ${await response.text()}`);
  }
  const body = (await response.json()) as {
    accessToken: string;
    user: { barbershopId?: string };
  };
  if (!body.user?.barbershopId) {
    throw new Error('usuário de teste não tem barbershopId (use um OWNER de salão)');
  }
  return { accessToken: body.accessToken, barbershopId: body.user.barbershopId };
}

/** Cabeçalho de autorização (sem `Content-Type`: DELETE sem corpo não leva). */
function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

/** Autenticação + JSON (para requests com corpo). */
function jsonHeaders(token: string) {
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

/** Amanhã (YYYY-MM-DD) — a promoção criada vale de hoje até +30 dias. */
function tomorrowYmd(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Serviço mais caro do salão (preço alto = desconto fixo não é zerado). */
async function pickService(request: APIRequestContext, session: Session) {
  const response = await request.get(
    `/api/services?barbershopId=${session.barbershopId}`,
    { headers: authHeaders(session.accessToken) },
  );
  expect(response.status(), await response.text()).toBe(200);
  const body = (await response.json()) as {
    data: Array<{ id: string; name: string; price: number; active?: boolean }>;
  };
  const services = (body.data ?? [])
    .filter(service => (service.active ?? true) && Number(service.price) > 0)
    .sort((a, b) => Number(b.price) - Number(a.price));
  if (services.length === 0) {
    throw new Error('o salão de teste não tem serviço ativo com preço');
  }
  return services[0];
}

async function listPromotions(request: APIRequestContext, session: Session) {
  const response = await request.get(
    `/api/barbershops/${session.barbershopId}/promotions`,
    { headers: authHeaders(session.accessToken) },
  );
  expect(response.status(), await response.text()).toBe(200);
  const body = (await response.json()) as {
    data: Array<{
      id: string;
      code: string | null;
      type: string;
      value: number;
      status: string;
    }>;
  };
  return body.data ?? [];
}

async function removePromotion(
  request: APIRequestContext,
  session: Session,
  id: string,
): Promise<void> {
  const response = await request.delete(
    `/api/barbershops/${session.barbershopId}/promotions/${id}`,
    { headers: authHeaders(session.accessToken) },
  );
  expect(response.status(), await response.text()).toBe(200);
}

/**
 * O painel redireciona para o **onboarding** enquanto o salão não termina a
 * configuração — e o e2e de ofertas nunca chega na aba. O spec dispensa o
 * onboarding e devolve o salão ao estado anterior no fim (mesmo `reopen` do
 * painel).
 */
async function ensureOnboardingDismissed(
  request: APIRequestContext,
  session: Session,
): Promise<boolean> {
  const statusResponse = await request.get(
    `/api/barbershops/${session.barbershopId}/onboarding`,
    { headers: authHeaders(session.accessToken) },
  );
  if (!statusResponse.ok()) return false;
  const status = (await statusResponse.json()) as {
    data?: { dismissed?: boolean; completed?: boolean };
  };
  const current = status.data ?? {};
  if (current.dismissed || current.completed) return false;

  const dismiss = await request.post(
    `/api/barbershops/${session.barbershopId}/onboarding/dismiss`,
    { headers: authHeaders(session.accessToken) },
  );
  return dismiss.ok();
}

async function restoreOnboarding(
  request: APIRequestContext,
  session: Session,
  dismissedBySpec: boolean,
): Promise<void> {
  if (!dismissedBySpec) return;
  await request.post(`/api/barbershops/${session.barbershopId}/onboarding/reopen`, {
    headers: authHeaders(session.accessToken),
  });
}

test('promoção fracionária (12,50%) criada no painel real é aplicada pelo servidor', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);

  const session = await loginOwner(page);
  const service = await pickService(request, session);
  const code = `QA12P50${RUN_ID}`;
  const dismissedBySpec = await ensureOnboardingDismissed(request, session);

  try {
    // 1) Criar pelo PAINEL (o mesmo caminho do dono).
    await page.goto('/app/offers');
    await expect(page.getByRole('heading', { name: 'Combos e Promoções' })).toBeVisible({
      timeout: 30_000,
    });
    await page.getByRole('tab', { name: /Promoções/ }).click();
    const newPromotion = page.getByRole('button', { name: 'Nova promoção' });
    await expect(newPromotion).toBeVisible({ timeout: 30_000 });
    await newPromotion.click();

    const dialog = page.getByRole('dialog').filter({ hasText: 'Nova promoção' });
    await expect(dialog).toBeVisible({ timeout: 30_000 });
    await dialog.getByLabel('Nome da promoção').fill('QA 12,50%');
    await dialog.getByLabel('Código do cupom').fill(code);
    await dialog.getByLabel('Valor do desconto').fill('12.5');
    await dialog.getByRole('button', { name: 'Tudo', exact: true }).click();
    await dialog.getByLabel('Estado da promoção').selectOption('ACTIVE');
    await dialog.getByRole('button', { name: 'Criar promoção' }).click();

    await expect(page.getByText('QA 12,50%').first()).toBeVisible({ timeout: 30_000 });

    // 2) O valor fracionário sobreviveu a ida e volta no banco.
    const created = (await listPromotions(request, session)).find(item => item.code === code);
    expect(created, `promoção ${code} não encontrada na listagem`).toBeTruthy();
    expect(created!.type).toBe('PERCENT');
    expect(created!.value).toBe(PERCENT_VALUE);
    expect(created!.status).toBe('ACTIVE');

    try {
      // 3) O cupom é válido para o público.
      const couponResponse = await request.post(
        `/api/barbershops/${session.barbershopId}/offers/coupon`,
        {
          headers: jsonHeaders(session.accessToken),
          data: { code, date: tomorrowYmd(), time: '10:00' },
        },
      );
      expect(couponResponse.status(), await couponResponse.text()).toBe(200);
      const coupon = (await couponResponse.json()) as {
        data: { valid: boolean; code: string; value?: number };
      };
      expect(coupon.data.valid).toBe(true);
      expect(coupon.data.code).toBe(code);
      expect(coupon.data.value).toBe(PERCENT_VALUE);

      // 4) A cotação aplica 12,5% — com centavo exato.
      const quoteResponse = await request.post(
        `/api/barbershops/${session.barbershopId}/offers/quote`,
        {
          headers: jsonHeaders(session.accessToken),
          data: {
            items: [{ kind: 'SERVICE', refId: service.id }],
            date: tomorrowYmd(),
            time: '10:00',
            couponCode: code,
          },
        },
      );
      expect(quoteResponse.status(), await quoteResponse.text()).toBe(200);
      const quote = (await quoteResponse.json()) as {
        data: { listTotal: number; discountTotal: number; total: number };
      };
      const expectedDiscount =
        Math.round(Number(quote.data.listTotal) * (PERCENT_VALUE / 100) * 100) / 100;
      expect(quote.data.discountTotal).toBeCloseTo(expectedDiscount, 2);
      expect(quote.data.total).toBeCloseTo(
        Math.max(Number(quote.data.listTotal) - expectedDiscount, 0),
        2,
      );
      expect(Number(quote.data.total)).toBeGreaterThanOrEqual(0);
    } finally {
      await removePromotion(request, session, created!.id);
    }
  } finally {
    await restoreOnboarding(request, session, dismissedBySpec);
  }
});

test('cupom fixo fracionário (R$ 7,35) entra como desconto de 7,35', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);

  const session = await loginOwner(page);
  const service = await pickService(request, session);
  const code = `QAFIX${RUN_ID}`;
  const now = new Date();
  const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  // Criado direto pela API (o painel é coberto no teste anterior).
  const createResponse = await request.post(
    `/api/barbershops/${session.barbershopId}/promotions`,
    {
      headers: jsonHeaders(session.accessToken),
      data: {
        name: 'QA fixo 7,35',
        code,
        type: 'FIXED',
        value: FIXED_VALUE,
        scope: 'ALL',
        targetIds: [],
        stackable: false,
        state: 'ACTIVE',
        startAt: now.toISOString(),
        endAt: in30.toISOString(),
        weekdays: [],
        firstAppointmentOnly: false,
        professionalIds: [],
        channels: ['PUBLIC'],
      },
    },
  );
  expect(createResponse.status(), await createResponse.text()).toBe(201);
  const created = (await createResponse.json()) as { data: { id: string; value: number } };
  expect(created.data.value).toBe(FIXED_VALUE);

  try {
    const quoteResponse = await request.post(
      `/api/barbershops/${session.barbershopId}/offers/quote`,
      {
        headers: jsonHeaders(session.accessToken),
        data: {
          items: [{ kind: 'SERVICE', refId: service.id }],
          date: tomorrowYmd(),
          time: '10:00',
          couponCode: code,
        },
      },
    );
    expect(quoteResponse.status(), await quoteResponse.text()).toBe(200);
    const quote = (await quoteResponse.json()) as {
      data: { listTotal: number; discountTotal: number; total: number };
    };
    // O serviço precisa valer pelo menos o desconto fixo (senão zera).
    expect(Number(quote.data.listTotal)).toBeGreaterThanOrEqual(FIXED_VALUE);
    expect(Number(quote.data.discountTotal)).toBeCloseTo(FIXED_VALUE, 2);
    expect(Number(quote.data.total)).toBeCloseTo(
      Math.max(Number(quote.data.listTotal) - FIXED_VALUE, 0),
      2,
    );
  } finally {
    await removePromotion(request, session, created.data.id);
  }
});
