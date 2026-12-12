import { expect, test, type Page, type Route } from '@playwright/test';
import { acceptCookies } from './master/helpers';

/**
 * E2E **mockado** da geometria do sheet "Editar/ Novo combo".
 *
 * Este spec mede o DOM real (`getBoundingClientRect` + estilos computados) — o
 * jsdom não faz layout. Ele trava o comportamento do `ModalShell`
 * (`variant="sheet"`) exigido pelo dono:
 *
 *  · o painel respeita `visualViewport - 8px` (margem de 8 px do sheet);
 *  · o **footer** (Salvar/Cancelar) fica sempre dentro da viewport — antes o
 *    conteúdo vivia dentro do `<header>` e o painel (`overflow-hidden`)
 *    empurrava as ações para fora da tela em janelas baixas;
 *  · existe **um** scroller (o corpo do sheet): a lista de serviços não rouba
 *    a roda do mouse;
 *  · o scroll da página por trás fica travado (`body` **e** `html`);
 *  · o `Esc` fecha e devolve o scroll da página;
 *  · o foco preso no diálogo chega ao "Salvar" e o campo em foco aparece.
 *
 * Viewports: 1280×570 (janela real do dono) e 390×700 (celular).
 */

const SHOP_ID = '11111111-1111-4111-8111-111111111111';

const SERVICES = [
  { id: '22222222-2222-4222-8222-222222222221', name: 'Corte', price: 100 },
  { id: '22222222-2222-4222-8222-222222222222', name: 'Barba', price: 60 },
  { id: '22222222-2222-4222-8222-222222222223', name: 'Degradê', price: 70 },
  { id: '22222222-2222-4222-8222-222222222224', name: 'Pigmentação', price: 90 },
  { id: '22222222-2222-4222-8222-222222222225', name: 'Platinado', price: 180 },
  { id: '22222222-2222-4222-8222-222222222226', name: 'Luzes', price: 220 },
  { id: '22222222-2222-4222-8222-222222222227', name: 'Hidratação', price: 80 },
].map(service => ({
  ...service,
  avgTimeMinutes: 30,
  icon: 'scissors',
  barbershopId: SHOP_ID,
  active: true,
  publicBookable: true,
}));

const OWNER = {
  id: 'owner-geometry-e2e',
  name: 'Dona Geometria',
  email: 'dona@geometria.local',
  role: 'OWNER',
  barbershopId: SHOP_ID,
  active: true,
  emailVerified: true,
};

const COMBOS = Array.from({ length: 4 }, (_, index) => ({
  id: `combo-${index + 1}`,
  barbershopId: SHOP_ID,
  name: index === 0 ? 'Corte + Barba' : `Combo ${index + 1}`,
  description: null,
  comboPrice: 140,
  discountPercent: null,
  validFrom: null,
  validUntil: null,
  durationMinutes: null,
  isActive: true,
  sortOrder: index,
  items: [
    {
      id: `item-${index}-1`,
      serviceId: SERVICES[0].id,
      serviceName: SERVICES[0].name,
      variationId: null,
      sortOrder: 0,
      originalPrice: 100,
      discountedPrice: 80,
    },
    {
      id: `item-${index}-2`,
      serviceId: SERVICES[1].id,
      serviceName: SERVICES[1].name,
      variationId: null,
      sortOrder: 1,
      originalPrice: 60,
      discountedPrice: 60,
    },
  ],
}));

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

async function mockApi(page: Page) {
  await page.route('**/api/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();

    if (path === '/api/auth/login' || path === '/api/auth/refresh') {
      return json(route, { success: true, user: OWNER, accessToken: 'e2e-access-token' });
    }
    if (path === '/api/auth/me') return json(route, { success: true, user: OWNER });
    if (path === `/api/barbershops/${SHOP_ID}`) {
      return json(route, {
        success: true,
        data: {
          id: SHOP_ID,
          name: 'Salão Geometria',
          shopName: 'Salão Geometria',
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
    if (path === '/api/services') return json(route, { success: true, data: SERVICES });
    if (path === '/api/users') {
      return json(route, {
        success: true,
        data: [{ id: OWNER.id, name: OWNER.name, email: OWNER.email, role: 'OWNER', active: true }],
      });
    }
    if (path === '/api/service-categories') return json(route, { success: true, data: [] });
    if (path === `/api/barbershops/${SHOP_ID}/combos` && method === 'GET') {
      return json(route, { success: true, data: COMBOS });
    }
    if (path === `/api/barbershops/${SHOP_ID}/promotions`) {
      return json(route, { success: true, data: [] });
    }
    return json(route, { success: true, data: [] });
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

async function openOffers(page: Page) {
  await loginAsOwner(page);
  await page.goto('/app/offers');
  await expect(page.getByRole('heading', { name: 'Combos e Promoções' })).toBeVisible({
    timeout: 20_000,
  });
}

/** Abre o sheet "Editar combo" (o primeiro card da listagem). */
async function openComboSheet(page: Page) {
  await page.getByRole('button', { name: 'Editar' }).first().click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Editar combo' });
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await expect(dialog.getByLabel('Nome do combo')).toBeVisible();
  return dialog;
}

/** Medição do DOM do sheet (geometria + estilos computados). */
async function measureSheet(page: Page) {
  return page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
    const body = dialog.querySelector('[data-modal-body="sheet"]') as HTMLElement | null;
    const footer = dialog.querySelector('[data-modal-footer="sheet"]') as HTMLElement | null;
    const header = dialog.querySelector('header') as HTMLElement | null;
    const services = [...dialog.querySelectorAll('fieldset')].find(fieldset =>
      (fieldset.textContent ?? '').includes('Serviços do combo'),
    );

    const rect = (element: Element | null) => {
      if (!element) return null;
      const r = element.getBoundingClientRect();
      return {
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        left: Math.round(r.left),
        right: Math.round(r.right),
        width: Math.round(r.width),
        height: Math.round(r.height),
      };
    };

    const buttons = [...dialog.querySelectorAll('button')];
    const save = buttons.find(button =>
      (button.textContent ?? '').includes('Salvar alterações'),
    );
    const cancel = buttons.find(button => (button.textContent ?? '').trim() === 'Cancelar');
    const inViewport = (element: Element | null) => {
      if (!element) return false;
      const r = element.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth;
    };

    const listScrollers = services
      ? [...services.querySelectorAll('*')]
          .filter(element => {
            const overflowY = getComputedStyle(element).overflowY;
            return overflowY === 'auto' || overflowY === 'scroll';
          })
          .map(element => ({
            tag: element.tagName,
            className: String(element.className),
            overflowY: getComputedStyle(element).overflowY,
          }))
      : [];

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      panel: rect(dialog),
      header: rect(header),
      body: body
        ? {
            ...rect(body),
            scrollTop: body.scrollTop,
            scrollHeight: body.scrollHeight,
            clientHeight: body.clientHeight,
            overflowY: getComputedStyle(body).overflowY,
          }
        : null,
      footer: rect(footer),
      save: rect(save),
      cancel: rect(cancel),
      saveInViewport: inViewport(save),
      cancelInViewport: inViewport(cancel),
      listScrollers,
      htmlOverflowY: getComputedStyle(document.documentElement).overflowY,
      bodyOverflowY: getComputedStyle(document.body).overflowY,
      bodyWidth: Math.round(document.body.getBoundingClientRect().width),
      headerWidth: Math.round(
        (document.querySelector('header')?.getBoundingClientRect().width ?? 0),
      ),
      pageScrollTop: document.scrollingElement?.scrollTop ?? 0,
      pageScrollHeight: document.scrollingElement?.scrollHeight ?? 0,
      pageClientHeight: document.scrollingElement?.clientHeight ?? 0,
    };
  });
}

const VIEWPORTS = [
  { label: '1280×570', width: 1280, height: 570 },
  { label: '390×700', width: 390, height: 700 },
];

test.describe('sheet de combo — geometria e scroll', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    // Viewports fixos: a medição é determinística e não depende do
    // dispositivo do projeto do Playwright.
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Mede viewports fixos (desktop-chromium).');
    await acceptCookies(page);
    await mockApi(page);
  });

  for (const viewport of VIEWPORTS) {
    test(`${viewport.label}: footer visível, scroller único e página travada`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openOffers(page);
      const dialog = await openComboSheet(page);

      // Aguarda a animação de entrada antes de medir a geometria do painel.
      await expect.poll(async () => {
        const { panel } = await measureSheet(page);
        return panel !== null && panel.top >= 0 && panel.bottom <= viewport.height;
      }).toBe(true);
      await expect.poll(async () => {
        const first = (await measureSheet(page)).panel?.top;
        await page.waitForTimeout(100);
        const second = (await measureSheet(page)).panel?.top;
        return first !== undefined && second !== undefined && Math.abs(first - second) <= 1;
      }).toBe(true);

      const before = await measureSheet(page);

      // O painel respeita a margem de 8 px do sheet.
      expect(before.panel!.height, JSON.stringify(before)).toBeLessThanOrEqual(
        viewport.height - 8 + 1,
      );

      // O corpo rolável existe (o conteúdo NÃO fica dentro do header).
      expect(before.body, JSON.stringify(before)).not.toBeNull();
      expect(before.body!.overflowY, JSON.stringify(before)).toBe('auto');
      expect(before.body!.scrollHeight, JSON.stringify(before)).toBeGreaterThan(
        before.body!.clientHeight,
      );

      // O footer fica sempre dentro da viewport.
      expect(before.saveInViewport, JSON.stringify(before)).toBe(true);
      expect(before.cancelInViewport, JSON.stringify(before)).toBe(true);

      // A lista de serviços não tem scroller próprio (não rouba a roda).
      expect(before.listScrollers, JSON.stringify(before)).toEqual([]);

      // A página por trás está travada (body **e** html).
      expect(before.bodyOverflowY, JSON.stringify(before)).toBe('hidden');
      expect(before.htmlOverflowY, JSON.stringify(before)).toBe('hidden');

      // ─── A roda do mouse rola o sheet (e só ele) ─────────────────────────
      const nameBox = await dialog.getByLabel('Nome do combo').boundingBox();
      expect(nameBox).not.toBeNull();
      await page.mouse.move(nameBox!.x + nameBox!.width / 2, nameBox!.y + nameBox!.height / 2);
      await page.mouse.wheel(0, 300);
      await expect.poll(async () => (await measureSheet(page)).body!.scrollTop).toBeGreaterThan(0);

      const scrolled = await measureSheet(page);
      // Header e footer não se movem (ficam fixos).
      expect(Math.abs(scrolled.header!.top - before.header!.top), JSON.stringify(scrolled)).toBeLessThanOrEqual(2);
      expect(Math.abs(scrolled.footer!.top - before.footer!.top), JSON.stringify(scrolled)).toBeLessThanOrEqual(2);
      expect(scrolled.saveInViewport, JSON.stringify(scrolled)).toBe(true);
      // A página por trás não rola.
      expect(scrolled.pageScrollTop, JSON.stringify(scrolled)).toBe(before.pageScrollTop);

      // ─── A página por trás não rola com a roda do mouse ────────────────
      // (com `overflow:hidden` no `html`, a rolagem programática ainda
      // acontece — o que precisa falhar é a rolagem do usuário.)
      expect(before.pageScrollHeight, JSON.stringify(before)).toBeGreaterThan(
        before.pageClientHeight,
      );
      await page.mouse.move(4, 4);
      await page.mouse.wheel(0, 400);
      await page.waitForTimeout(200);
      const locked = await measureSheet(page);
      expect(locked.pageScrollTop, JSON.stringify(locked)).toBe(before.pageScrollTop);

      // ─── Esc fecha e devolve o scroll da página ─────────────────────────
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog').filter({ hasText: 'Editar combo' })).toHaveCount(0);
      const afterClose = await page.evaluate(() => ({
        body: getComputedStyle(document.body).overflowY,
        html: getComputedStyle(document.documentElement).overflowY,
        bodyWidth: Math.round(document.body.getBoundingClientRect().width),
        headerWidth: Math.round(
          (document.querySelector('header')?.getBoundingClientRect().width ?? 0),
        ),
      }));
      expect(afterClose.body).not.toBe('hidden');
      expect(afterClose.html).not.toBe('hidden');
      // Sem "puxão" de layout ao abrir/fechar (a scrollbar some, a página não muda).
      expect(afterClose.bodyWidth).toBe(before.bodyWidth);
      expect(afterClose.headerWidth).toBe(before.headerWidth);
    });
  }

  test('foco preso: Tab chega ao "Salvar" e o campo em foco aparece', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 570 });
    await openOffers(page);
    const dialog = await openComboSheet(page);

    // O campo do fim do formulário aparece quando recebe foco.
    const active = dialog.getByLabel('Combo ativo');
    await active.focus();
    const activeRect = await active.evaluate(element => {
      const r = element.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, visible: r.top >= 0 && r.bottom <= window.innerHeight };
    });
    expect(activeRect.visible, JSON.stringify(activeRect)).toBe(true);

    // Tab caminha até o "Salvar alterações" (foco preso no diálogo).
    const save = dialog.getByRole('button', { name: 'Salvar alterações' });
    let reached = false;
    for (let i = 0; i < 40 && !reached; i += 1) {
      await page.keyboard.press('Tab');
      reached = await save.evaluate(element => document.activeElement === element);
    }
    expect(reached, 'o foco não chegou ao botão de salvar').toBe(true);
    const saveVisible = await save.evaluate(element => {
      const r = element.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= window.innerHeight;
    });
    expect(saveVisible).toBe(true);
  });

  test('nome do combo acompanha os serviços marcados (novo combo)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 570 });
    await openOffers(page);

    await page.getByRole('button', { name: 'Novo combo' }).click();
    const dialog = page.getByRole('dialog').filter({ hasText: 'Novo combo' });
    await expect(dialog).toBeVisible();

    const name = dialog.getByLabel('Nome do combo');
    await expect(name).toHaveValue('');

    await dialog.getByText('Corte', { exact: true }).click();
    await expect(name).toHaveValue('Corte');

    await dialog.getByText('Barba', { exact: true }).click();
    await expect(name).toHaveValue('Corte + Barba');
  });

  test('editar não sobrescreve o nome salvo e oferece a sugestão', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 570 });
    await openOffers(page);
    const dialog = await openComboSheet(page);

    const name = dialog.getByLabel('Nome do combo');
    await expect(name).toHaveValue('Corte + Barba');

    await dialog.getByText('Luzes', { exact: true }).click();
    await expect(name).toHaveValue('Corte + Barba');

    const action = dialog.getByRole('button', { name: /Usar nome sugerido/ });
    await expect(action).toBeVisible();
    await expect(action).toHaveText('Usar nome sugerido: Corte + Barba + Luzes');

    await action.click();
    await expect(name).toHaveValue('Corte + Barba + Luzes');
  });
});
