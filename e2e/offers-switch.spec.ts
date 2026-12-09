import { expect, test, type Page, type Route } from '@playwright/test';
import { acceptCookies } from './master/helpers';

/**
 * E2E **mockado** do interruptor ativar/desativar dos cards de ofertas
 * (`/app/offers`). Mede o DOM real (`getBoundingClientRect` + cores
 * computadas) — o jsdom não faz layout.
 *
 * Critérios da Fase 2 cobertos aqui:
 *
 *  · trilha ~44×24 px e o thumb **sempre dentro** da trilha nos dois
 *    estados — com o switch antigo (thumb `absolute` **sem âncora `left`**,
 *    posição estática no centro da linha do botão + `translate` por cima) o
 *    thumb medido saía para 42→62 px em trilha de 44 px e a primeira
 *    asserção deste spec falha;
 *  · área de clique ≥ 44×44 px via pseudo-elemento (sem inflar a trilha);
 *  · contraste thumb × trilha ≥ 3:1 (WCAG 2.1) nos dois temas;
 *  · Espaço/Enter ativam e o foco de teclado fica visível;
 *  · carregamento: `disabled` + `aria-busy` durante a requisição, sem duplo
 *    clique; falha mantém o estado anterior e mostra o erro;
 *  · em 360 px, switch/"Editar"/"⋯" sem sobreposição.
 */

const SHOP_ID = '11111111-1111-4111-8111-111111111111';
const SERVICE_CORTE = '22222222-2222-4222-8222-222222222221';
const SERVICE_BARBA = '22222222-2222-4222-8222-222222222222';

const OWNER = {
  id: 'owner-switch-e2e',
  name: 'Dona Switch',
  email: 'dona@switch.local',
  role: 'OWNER',
  barbershopId: SHOP_ID,
  active: true,
  emailVerified: true,
};

const COMBOS = [
  {
    id: 'combo-ativo',
    barbershopId: SHOP_ID,
    name: 'Combo Ativo',
    description: null,
    comboPrice: 140,
    discountPercent: null,
    validFrom: null,
    validUntil: null,
    durationMinutes: null,
    isActive: true,
    sortOrder: 0,
    items: [
      { id: 'i1', serviceId: SERVICE_CORTE, serviceName: 'Corte', variationId: null, sortOrder: 0, originalPrice: 100, discountedPrice: 80 },
      { id: 'i2', serviceId: SERVICE_BARBA, serviceName: 'Barba', variationId: null, sortOrder: 1, originalPrice: 60, discountedPrice: 60 },
    ],
  },
  {
    id: 'combo-inativo',
    barbershopId: SHOP_ID,
    name: 'Combo Inativo',
    description: null,
    comboPrice: 90,
    discountPercent: null,
    validFrom: null,
    validUntil: null,
    durationMinutes: null,
    isActive: false,
    sortOrder: 1,
    items: [
      { id: 'i3', serviceId: SERVICE_CORTE, serviceName: 'Corte', variationId: null, sortOrder: 0, originalPrice: 100, discountedPrice: 50 },
      { id: 'i4', serviceId: SERVICE_BARBA, serviceName: 'Barba', variationId: null, sortOrder: 1, originalPrice: 60, discountedPrice: 40 },
    ],
  },
];

/** Modo do PATCH /combos/:id — controla o teste de carregamento/falha. */
let patchMode: 'ok' | 'slow' | 'fail' = 'ok';
let patchCalls = 0;

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

async function mockApi(page: Page) {
  // Estado fresco por teste (o PATCH muta a lista em memória).
  const combos = COMBOS.map(combo => ({ ...combo, items: combo.items.map(item => ({ ...item })) }));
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
          name: 'Salão Switch',
          shopName: 'Salão Switch',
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
      return json(route, {
        success: true,
        data: [
          { id: SERVICE_CORTE, name: 'Corte', price: 100, avgTimeMinutes: 30, icon: 'scissors', barbershopId: SHOP_ID, active: true, publicBookable: true },
          { id: SERVICE_BARBA, name: 'Barba', price: 60, avgTimeMinutes: 20, icon: 'scissors', barbershopId: SHOP_ID, active: true, publicBookable: true },
        ],
      });
    }
    if (path === '/api/users') {
      return json(route, {
        success: true,
        data: [{ id: OWNER.id, name: OWNER.name, email: OWNER.email, role: 'OWNER', active: true }],
      });
    }
    if (path === '/api/service-categories') return json(route, { success: true, data: [] });

    if (path === `/api/barbershops/${SHOP_ID}/combos` && method === 'GET') {
      return json(route, { success: true, data: combos });
    }
    if (path.startsWith(`/api/barbershops/${SHOP_ID}/combos/`) && method === 'PATCH') {
      patchCalls += 1;
      if (patchMode === 'slow') {
        await new Promise(resolve => setTimeout(resolve, 1200));
      }
      if (patchMode === 'fail') {
        return json(
          route,
          { success: false, message: 'Erro ao atualizar o combo.' },
          500
        );
      }
      const id = path.split('/').pop();
      const combo = combos.find(item => item.id === id);
      const payload = request.postDataJSON() as Record<string, unknown>;
      Object.assign(combo ?? {}, payload);
      return json(route, { success: true, data: combo });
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
  // Dois cards com interruptor: Combo Ativo (ligado) e Combo Inativo (desligado).
  await expect(page.locator('[role="switch"]')).toHaveCount(2, { timeout: 20_000 });
}

test.beforeEach(async ({ page }) => {
  patchMode = 'ok';
  patchCalls = 0;
  await acceptCookies(page);
});

test('geometria: trilha 44×24 e thumb dentro da trilha nos 2 estados', async ({ page }) => {
  await mockApi(page);
  await openOffers(page);

  const measured = await page.evaluate(() => {
    const round = (n: number) => Math.round(n * 10) / 10;
    return [...document.querySelectorAll('[role="switch"]')].map(sw => {
      const thumb = sw.querySelector('span') as HTMLElement;
      const r = sw.getBoundingClientRect();
      const t = thumb.getBoundingClientRect();
      const card = sw.closest('li') as HTMLElement;
      const edit = [...card.querySelectorAll('button')].find(
        b => b.textContent?.replace(/\s+/g, ' ').trim() === 'Editar'
      );
      return {
        ariaChecked: sw.getAttribute('aria-checked'),
        track: { w: round(r.width), h: round(r.height), left: round(r.left), right: round(r.right) },
        thumb: {
          w: round(t.width),
          h: round(t.height),
          gapLeft: round(t.left - r.left),
          gapRight: round(r.right - t.right),
          gapTop: round(t.top - r.top),
          gapBottom: round(r.bottom - t.bottom),
          inside: t.left >= r.left - 0.5 && t.right <= r.right + 0.5 && t.top >= r.top - 0.5 && t.bottom <= r.bottom + 0.5,
        },
        trackBg: getComputedStyle(sw).backgroundColor,
        thumbBg: getComputedStyle(thumb).backgroundColor,
        editGap: edit ? round(edit.getBoundingClientRect().left - r.right) : null,
      };
    });
  });

  expect(measured).toHaveLength(2);
  const [ligado, desligado] = measured;

  for (const m of measured) {
    // Trilha visível ~44×24 px, sem recorte.
    expect(m.track.w, JSON.stringify(m)).toBe(44);
    expect(m.track.h, JSON.stringify(m)).toBe(24);
    // Thumb de 20 px SEMPRE dentro da trilha (bug antigo: 42→62 px / encostado).
    expect(m.thumb.inside, JSON.stringify(m)).toBe(true);
    expect(m.thumb.w).toBe(20);
    expect(m.thumb.h).toBe(20);
    // Thumb com contraste visual em relação à trilha.
    expect(m.thumbBg).not.toBe(m.trackBg);
    // Folga consistente de ~2 px na ponta ativa.
    expect(m.thumb.gapTop).toBeGreaterThanOrEqual(1);
    expect(m.thumb.gapTop).toBeLessThanOrEqual(4);
    expect(m.thumb.gapBottom).toBeGreaterThanOrEqual(1);
    expect(m.thumb.gapBottom).toBeLessThanOrEqual(4);
    // "Editar" nunca colado no interruptor.
    expect(m.editGap, JSON.stringify(m)).toBeGreaterThanOrEqual(4);
  }

  // Estado ligado: thumb encostado na DIREITA (2 px), não pendurado para fora.
  expect(ligado.ariaChecked).toBe('true');
  expect(ligado.thumb.gapRight).toBeGreaterThanOrEqual(1);
  expect(ligado.thumb.gapRight).toBeLessThanOrEqual(4);
  expect(ligado.thumb.gapLeft).toBeGreaterThan(10);

  // Estado desligado: thumb à ESQUERDA.
  expect(desligado.ariaChecked).toBe('false');
  expect(desligado.thumb.gapLeft).toBeGreaterThanOrEqual(1);
  expect(desligado.thumb.gapLeft).toBeLessThanOrEqual(4);
  expect(desligado.thumb.gapRight).toBeGreaterThan(10);
});

test('área de clique do switch ≥ 44×44 px sem inflar a trilha', async ({ page }) => {
  await mockApi(page);
  await openOffers(page);

  const hit = await page.evaluate(() => {
    const sw = document.querySelector('[role="switch"]') as HTMLElement;
    const r = sw.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const hits = (x: number, y: number) => {
      const el = document.elementFromPoint(x, y);
      return el === sw || sw.contains(el);
    };
    // Bissecção fracionária: o passo inteiro subconta ~1 px porque as
    // bordas do hit-test do Chromium são exclusivas.
    const boundary = (hitAt: number, missAt: number, test: (v: number) => boolean) => {
      let hit = hitAt;
      let miss = missAt;
      for (let i = 0; i < 40; i += 1) {
        const mid = (hit + miss) / 2;
        if (test(mid)) hit = mid;
        else miss = mid;
      }
      return Math.round(hit * 100) / 100;
    };
    const left = boundary(cx, cx - 60, v => hits(v, cy));
    const right = boundary(cx, cx + 60, v => hits(v, cy));
    const top = boundary(cy, cy - 60, v => hits(cx, v));
    const bottom = boundary(cy, cy + 60, v => hits(cx, v));
    return {
      width: Math.round((right - left) * 100) / 100,
      height: Math.round((bottom - top) * 100) / 100,
      // À direita da trilha (gap de 4 px até o "Editar") não é o switch.
      overflowsRight: hits(r.right + 4, cy),
      trackW: Math.round(r.width),
      trackH: Math.round(r.height),
    };
  });

  // Área real ≥ 44×44 (medida: 46×46) com a trilha continuando 44×24.
  expect(hit.width, JSON.stringify(hit)).toBeGreaterThanOrEqual(44);
  expect(hit.height, JSON.stringify(hit)).toBeGreaterThanOrEqual(44);
  expect(hit.trackW).toBe(44);
  expect(hit.trackH).toBe(24);
  // Sem estouro horizontal para o botão "Editar".
  expect(hit.overflowsRight).toBe(false);
});

test('contraste thumb × trilha ≥ 3:1 nos temas claro e escuro', async ({ page }) => {
  await mockApi(page);
  await openOffers(page);

  const measure = () =>
    page.evaluate(() => {
      const parse = (s: string) => {
        const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(s);
        return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
      };
      const lum = ([r, g, b]: number[]) => {
        const f = (c: number) => {
          c /= 255;
          return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const ratio = (a: number[] | null, b: number[] | null) => {
        if (!a || !b) return null;
        const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
        return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
      };
      return [...document.querySelectorAll('[role="switch"]')].map(sw => {
        const thumb = sw.querySelector('span') as HTMLElement;
        return {
          checked: sw.getAttribute('aria-checked'),
          dark: document.documentElement.classList.contains('dark'),
          track: getComputedStyle(sw).backgroundColor,
          thumb: getComputedStyle(thumb).backgroundColor,
          ratio: ratio(
            parse(getComputedStyle(sw).backgroundColor),
            parse(getComputedStyle(thumb).backgroundColor)
          ),
        };
      });
    });

  const expectAllPass = (rows: Awaited<ReturnType<typeof measure>>, theme: string) => {
    for (const row of rows) {
      console.warn(
        `[contraste] tema=${theme} dark=${row.dark} ligado=${row.checked} trilha=${row.track} thumb=${row.thumb} ratio=${row.ratio}`
      );
      // A medição tem que ser realmente do tema pedido (senão o teste mede
      // o mesmo tema duas vezes e passa em falso).
      expect(row.dark, JSON.stringify(row)).toBe(theme === 'escuro');
      expect(row.ratio, JSON.stringify(row)).toBeGreaterThanOrEqual(3);
    }
  };

  // Tema escuro (padrão).
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(true);
  expectAllPass(await measure(), 'escuro');

  // Tema claro (toggle ao vivo, sem reload).
  await page.getByRole('button', { name: 'Alternar tema' }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(false);
  // `transition-colors` (150 ms) no thumb/trilha: espera assentar antes de
  // medir, senão a cor lida é a do início da interpolação (a do tema escuro).
  await page.waitForTimeout(400);
  expectAllPass(await measure(), 'claro');
});

test('prefers-reduced-motion: transição do interruptor é praticamente nula', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockApi(page);
  await openOffers(page);

  const durations = await page.evaluate(() => {
    const sw = document.querySelector('[role="switch"]') as HTMLElement;
    const thumb = sw.querySelector('span') as HTMLElement;
    return {
      thumb: parseFloat(getComputedStyle(thumb).transitionDuration),
      button: parseFloat(getComputedStyle(sw).transitionDuration),
    };
  });

  // `styles/base.css` zera `transition-duration` (0.01ms) sob reduced-motion.
  expect(durations.thumb).toBeLessThan(0.05);
  expect(durations.button).toBeLessThan(0.05);
});

test('teclado: Espaço e Enter alternam e o foco fica visível', async ({ page }) => {
  await mockApi(page);
  await openOffers(page);

  const sw = page.locator('[role="switch"]').first();
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect(sw).toHaveAttribute('aria-label', 'Desativar combo');

  await sw.focus();
  await page.keyboard.press('Space');
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  await expect(sw).toHaveAttribute('aria-label', 'Ativar combo');
  await expect.poll(() => patchCalls).toBe(1);

  // Foco de teclado visível: o `disabled` derruba o foco p/ <body> durante a
  // requisição e o componente devolve — espera o anel do :focus-visible.
  await expect
    .poll(() => sw.evaluate(el => (document.activeElement === el ? getComputedStyle(el).boxShadow : 'none')))
    .not.toBe('none');

  await page.keyboard.press('Enter');
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect.poll(() => patchCalls).toBe(2);
  await expect
    .poll(() => sw.evaluate(el => (document.activeElement === el ? getComputedStyle(el).boxShadow : 'none')))
    .not.toBe('none');
});

test('carregamento: disabled + aria-busy durante a requisição, sem duplo clique', async ({ page }) => {
  patchMode = 'slow';
  await mockApi(page);
  await openOffers(page);

  const sw = page.locator('[role="switch"]').first();
  await sw.click();

  await expect(sw).toHaveAttribute('aria-busy', 'true');
  await expect(sw).toBeDisabled();

  // Duplo clique durante a requisição: só 1 PATCH.
  const box = await sw.boundingBox();
  if (box) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
  expect(patchCalls).toBe(1);

  // Ao concluir: estado alternado, controle reabilitado, sem aria-busy.
  await expect(sw).toHaveAttribute('aria-checked', 'false', { timeout: 10_000 });
  await expect(sw).not.toBeDisabled();
  await expect(sw).not.toHaveAttribute('aria-busy');
  expect(patchCalls).toBe(1);
});

test('falha na requisição mantém o estado anterior e mostra o erro', async ({ page }) => {
  patchMode = 'fail';
  await mockApi(page);
  await openOffers(page);

  const sw = page.locator('[role="switch"]').first();
  await expect(sw).toHaveAttribute('aria-checked', 'true');

  await sw.click();

  // Sem atualização otimista: o estado anterior permanece.
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect(sw).not.toBeDisabled();
  await expect(sw).not.toHaveAttribute('aria-busy');
  // O erro aparece no painel.
  await expect(page.getByRole('alert')).toBeVisible();
});

test('em 360 px switch, "Editar" e "⋯" ficam sem sobreposição', async ({ page }) => {
  await mockApi(page);
  await openOffers(page);
  await page.setViewportSize({ width: 360, height: 780 });

  const rects = await page.evaluate(() => {
    const round = (n: number) => Math.round(n * 10) / 10;
    const card = document.querySelector('[role="switch"]')?.closest('li') as HTMLElement;
    const pick = (el: Element | null | undefined) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: round(r.left), top: round(r.top), right: round(r.right), bottom: round(r.bottom), w: round(r.width), h: round(r.height) };
    };
    const buttons = [...card.querySelectorAll('button')];
    return {
      sw: pick(card.querySelector('[role="switch"]')),
      edit: pick(buttons.find(b => b.textContent?.replace(/\s+/g, ' ').trim() === 'Editar')),
      menu: pick(card.querySelector('[aria-haspopup="menu"]')),
    };
  });

  const overlap = (a: Rect | null, b: Rect | null) =>
    Boolean(a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom);

  type Rect = NonNullable<typeof rects.sw>;
  expect(rects.sw).not.toBeNull();
  expect(rects.edit).not.toBeNull();
  expect(rects.menu).not.toBeNull();
  expect(overlap(rects.sw, rects.edit), JSON.stringify(rects)).toBe(false);
  expect(overlap(rects.sw, rects.menu), JSON.stringify(rects)).toBe(false);
  expect(overlap(rects.edit, rects.menu), JSON.stringify(rects)).toBe(false);
  // Alvos ≥ 44 px na vertical (menu e Editar) e trilha intacta.
  expect(rects.edit!.h).toBeGreaterThanOrEqual(44);
  expect(rects.menu!.h).toBeGreaterThanOrEqual(44);
  expect(rects.sw!.w).toBe(44);
  expect(rects.sw!.h).toBe(24);
  // Tudo cabe na viewport de 360 px.
  expect(rects.menu!.right).toBeLessThanOrEqual(360);
});
