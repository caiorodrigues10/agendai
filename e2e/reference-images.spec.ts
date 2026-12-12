import { expect, test, type Page, type Route } from '@playwright/test';
import { acceptCookies } from './master/helpers';

/**
 * E2E **mockado** das IMAGENS DE REFERÊNCIA.
 *
 * Roda sem backend: toda a API `/api/**` é interceptada. O que este spec
 * trava é o **contrato do front**:
 *
 *  · o bloco "Referências" só aparece quando o **backend** diz que o salão
 *    aceita (`referenceImages.enabled`) — o front não decide sozinho;
 *  · o upload é **multipart pelo backend** (nunca direto ao Cloudinary): o
 *    front manda o arquivo + a sessão de upload;
 *  · o agendamento leva **ids + sessão de upload** — nunca URL, bytes ou nome
 *    de arquivo;
 *  · o dono vê a galeria no detalhe do agendamento e pode **apagar** a imagem
 *    (LGPD).
 */

const SHOP_ID = '11111111-1111-4111-8111-111111111111';
const SERVICE_ID = '22222222-2222-4222-8222-222222222221';
const STAFF_ID = '33333333-3333-4333-8333-333333333333';
const APPOINTMENT_ID = '44444444-4444-4444-8444-444444444444';
const IMAGE_ID = '55555555-5555-4555-8555-555555555555';

const OWNER = {
  id: 'owner-e2e',
  name: 'Dona E2E',
  email: 'dona@e2e.local',
  role: 'OWNER',
  barbershopId: SHOP_ID,
  active: true,
  emailVerified: true,
  permissions: [],
};

const REFERENCE_CONFIG = {
  enabled: true,
  segmentAvailable: true,
  ownerEnabled: null,
  label: 'Referências de unha',
  segmentLabel: 'Manicure e nails',
  maxImages: 5,
  maxBytes: 5 * 1024 * 1024,
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  allowedFormats: ['jpeg', 'png', 'webp'],
  maxCaptionLength: 140,
  maxDimension: 6000,
  privacyNotice: 'As imagens são vistas só pelo salão e apagadas depois do atendimento.',
  heicSupported: false,
};

const SERVICES = [
  {
    id: SERVICE_ID,
    name: 'Manicure',
    price: 60,
    avgTimeMinutes: 30,
    icon: 'scissors',
    barbershopId: SHOP_ID,
    active: true,
    publicBookable: true,
  },
];

/** JPEG mínimo (bytes fictícios): o fluxo é mockado, o front só checa o tipo. */
const FAKE_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

type Captured = {
  bookingPayload?: Record<string, unknown>;
  uploadRequests: Array<{ path: string; body: string }>;
  deletedImages: string[];
  uploadCount: number;
};

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

async function mockApi(page: Page, captured: Captured, options: { referenceImagesEnabled?: boolean } = {}) {
  const enabled = options.referenceImagesEnabled ?? true;
  const config = { ...REFERENCE_CONFIG, enabled, segmentAvailable: enabled };

  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    // ─── Auth ──────────────────────────────────────────────────────────────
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
          businessSegment: 'NAIL_STUDIO',
          targetAudience: 'FEMININE',
          // A config vem do BACKEND — o front não duplica a política.
          referenceImages: config,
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
    if (path === `/api/barbershops/${SHOP_ID}/offers`) {
      // O painel de ofertas espera `combos`/`promotions` (não uma lista).
      return json(route, { success: true, data: { combos: [], promotions: [] } });
    }
    if (path === `/api/barbershops/${SHOP_ID}/staff`) {
      return json(route, { success: true, data: [{ id: STAFF_ID, name: 'Ana E2E' }] });
    }
    if (path === `/api/barbershops/${SHOP_ID}/onboarding`) {
      return json(route, { success: true, data: { completed: true, steps: [] } });
    }
    if (path === `/api/barbershops/${SHOP_ID}/reference-images/config`) {
      return json(route, { success: true, data: config });
    }
    if (path === `/api/barbershops/${SHOP_ID}/reference-images/settings`) {
      return json(route, { success: true, data: config });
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

    // ─── Upload multipart das imagens de referência ────────────────────────
    if (
      method === 'POST' &&
      (path === `/api/barbershops/${SHOP_ID}/reference-images/upload` ||
        path === '/api/appointments/reference-images/upload')
    ) {
      captured.uploadCount += 1;
      captured.uploadRequests.push({ path, body: request.postData() ?? '' });
      return json(
        route,
        {
          success: true,
          message: 'Imagem de referência enviada',
          data: {
            id: `img-${captured.uploadCount}`,
            uploadSessionId: 'session-e2e',
            uploadToken: 'token-e2e',
            caption: null,
            width: 800,
            height: 800,
            bytes: FAKE_JPEG.length,
            format: 'jpeg',
            expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
          },
        },
        201
      );
    }

    // ─── Galeria do dono ───────────────────────────────────────────────────
    if (path === `/api/appointments/${APPOINTMENT_ID}/reference-images` && method === 'GET') {
      return json(route, {
        success: true,
        data: [
          {
            id: IMAGE_ID,
            appointmentId: APPOINTMENT_ID,
            caption: 'unha quebrada',
            width: 800,
            height: 800,
            bytes: FAKE_JPEG.length,
            format: 'jpeg',
            status: 'ATTACHED',
            createdAt: new Date().toISOString(),
            url: 'https://res.cloudinary.com/demo/image/authenticated/e2e.jpg?sig=1',
            urlExpiresAt: new Date(Date.now() + 300_000).toISOString(),
          },
        ],
      });
    }
    if (
      method === 'DELETE' &&
      path === `/api/appointments/${APPOINTMENT_ID}/reference-images/${IMAGE_ID}`
    ) {
      captured.deletedImages.push(IMAGE_ID);
      return route.fulfill({ status: 204, body: '' });
    }

    // ─── Fila / agenda ─────────────────────────────────────────────────────
    if (path === '/api/queue' || path === '/api/queue/metrics') {
      return json(route, {
        success: true,
        data: path.endsWith('metrics') ? { completedCount: 0, peopleWaiting: 0 } : [],
      });
    }
    if (path === '/api/appointments/availability') {
      return json(route, { success: true, data: [] });
    }
    if (path === '/api/appointments/slots') {
      return json(route, {
        success: true,
        data: [{ time: '10:00', staffId: null, durationMinutes: 30 }],
      });
    }
    if (path === '/api/appointments' && method === 'GET') {
      const requestedDate = url.searchParams.get('date') ?? url.searchParams.get('from') ?? todayISO();
      return json(route, {
        success: true,
        data: [
          {
            id: APPOINTMENT_ID,
            barbershopId: SHOP_ID,
            customerName: 'Cliente E2E',
            whatsapp: '11987654321',
            serviceId: SERVICE_ID,
            serviceName: 'Manicure',
            staffId: STAFF_ID,
            date: requestedDate,
            time: '10:00',
            status: 'CONFIRMED',
            source: 'PUBLIC',
            // Só a CONTAGEM vem na listagem (indicador do card).
            referenceImagesCount: 1,
          },
        ],
        meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
      });
    }
    if (path === '/api/appointments/public' && method === 'POST') {
      captured.bookingPayload = (request.postDataJSON() ?? {}) as Record<string, unknown>;
      return json(
        route,
        { success: true, data: { id: APPOINTMENT_ID, manageToken: 'e2e-manage-token' } },
        201
      );
    }

    // Qualquer outra chamada: resposta vazia mas bem formada.
    return json(route, { success: true, data: [] });
  });
}

async function openPublicAgenda(page: Page) {
  await page.goto(`/queue/${SHOP_ID}`);
  const tab = page.getByRole('tab', { name: 'Agenda' });
  await tab.waitFor({ state: 'visible', timeout: 30_000 });
  // A aba pode já vir selecionada (depende do modo de operação do salão) —
  // clicar nela nesse caso derruba o elemento durante o re-render.
  if ((await tab.getAttribute('aria-selected')) !== 'true') {
    await tab.click();
  }
  await expect(page.getByRole('heading', { name: 'Escolha o dia' })).toBeVisible();
  await page.locator('.ag-calendar .rdp-day_button:not([disabled])').nth(1).click();
  await expect(page.getByRole('heading', { name: 'Selecione o Serviço' })).toBeVisible({
    timeout: 30_000,
  });
}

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

test('cliente público anexa 2 imagens e agenda (dados mockados)', async ({ page }) => {
  const captured: Captured = { uploadRequests: [], deletedImages: [], uploadCount: 0 };
  await mockApi(page, captured);

  await openPublicAgenda(page);

  // O bloco só aparece porque o BACKEND disse que o salão aceita.
  await expect(page.getByRole('heading', { name: 'Referências de unha' })).toBeVisible({
    timeout: 20_000,
  });

  // 2 imagens → 2 uploads multipart pelo backend.
  await page.locator('[data-testid="reference-images-file-input"]').setInputFiles([
    { name: 'unha-1.jpg', mimeType: 'image/jpeg', buffer: FAKE_JPEG },
    { name: 'unha-2.jpg', mimeType: 'image/jpeg', buffer: FAKE_JPEG },
  ]);
  await expect(page.getByTestId('reference-images-counter')).toContainText('2 de 5', {
    timeout: 20_000,
  });
  expect(captured.uploadCount).toBe(2);
  expect(captured.uploadRequests[0].path).toBe(
    `/api/barbershops/${SHOP_ID}/reference-images/upload`
  );
  // O front fala com o BACKEND (multipart), nunca com o Cloudinary.
  expect(captured.uploadRequests[0].body).toContain('name="file"');

  // Agenda.
  await page.getByRole('heading', { name: 'Manicure', exact: true }).click();
  await page.getByRole('button', { name: '10:00', exact: true }).click();
  await page.getByPlaceholder('Seu nome completo').fill('Cliente E2E');
  await page.getByPlaceholder('WhatsApp (11) 99999-9999').fill('11987654321');
  await page.getByRole('button', { name: /Confirmar Agendamento/ }).click();

  await expect(page.getByRole('heading', { name: 'Agendamento Confirmado!' })).toBeVisible({
    timeout: 20_000,
  });

  // O agendamento leva os IDS + a sessão — nunca URL/bytes.
  expect(captured.bookingPayload?.referenceImageIds).toEqual(['img-1', 'img-2']);
  expect(captured.bookingPayload?.referenceImageUploadSessionId).toBe('session-e2e');
  const serialized = JSON.stringify(captured.bookingPayload);
  expect(serialized).not.toContain('cloudinary');
  expect(serialized).not.toContain('data:image');
});

test('não mostra o bloco e não faz chamada de rede quando o salão não aceita imagens', async ({
  page,
}) => {
  const captured: Captured = { uploadRequests: [], deletedImages: [], uploadCount: 0 };
  await mockApi(page, captured, { referenceImagesEnabled: false });

  await openPublicAgenda(page);

  await expect(page.getByRole('heading', { name: 'Selecione o Serviço' })).toBeVisible();
  await expect(page.getByTestId('reference-images-uploader')).toHaveCount(0);
  expect(captured.uploadCount).toBe(0);
});

test('dono vê a galeria no detalhe do agendamento e apaga a imagem', async ({ page }) => {
  const captured: Captured = { uploadRequests: [], deletedImages: [], uploadCount: 0 };
  await mockApi(page, captured);

  await loginAsOwner(page);
  await page.goto('/app/appointments');
  await page.locator('.ag-calendar .rdp-selected .rdp-day_button').click();

  // Indicador discreto no card.
  await expect(page.getByTestId('appointment-reference-indicator')).toBeVisible({
    timeout: 30_000,
  });

  // Abre o detalhe → a galeria carrega (URL assinada).
  await page.getByRole('button', { name: /Cliente E2E/ }).first().click();
  await expect(page.getByTestId('reference-gallery')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('reference-gallery-thumb').first().click();
  await expect(page.getByTestId('reference-gallery-lightbox')).toBeVisible();
  await expect(page.getByText('unha quebrada')).toBeVisible();

  // Remove (LGPD) — só o dono.
  await page.getByTestId('reference-gallery-delete').click();
  await expect.poll(() => captured.deletedImages.length).toBe(1);
  expect(captured.deletedImages[0]).toBe(IMAGE_ID);
});
