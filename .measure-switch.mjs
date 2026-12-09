import { chromium } from 'playwright';

/* Script TEMPORÁRIO de medição (Fase 1 — diagnóstico read-only). Será removido. */

const BASE = process.env.MEASURE_BASE ?? 'http://127.0.0.1:3003';
const SHOP_ID = '11111111-1111-4111-8111-111111111111';
const SERVICE_CORTE = '22222222-2222-4222-8222-222222222221';
const SERVICE_BARBA = '22222222-2222-4222-8222-222222222222';

const OWNER = {
  id: 'owner-measure',
  name: 'Dona Medição',
  email: 'dona@med.local',
  role: 'OWNER',
  barbershopId: SHOP_ID,
  active: true,
  emailVerified: true,
};

const SERVICES = [
  { id: SERVICE_CORTE, name: 'Corte', price: 100, avgTimeMinutes: 30, icon: 'scissors', barbershopId: SHOP_ID, active: true, publicBookable: true },
  { id: SERVICE_BARBA, name: 'Barba', price: 60, avgTimeMinutes: 20, icon: 'scissors', barbershopId: SHOP_ID, active: true, publicBookable: true },
];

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

const PROMOTIONS = [
  {
    id: 'promo-1',
    barbershopId: SHOP_ID,
    name: 'Promo Ativa',
    description: null,
    code: 'VERAO10',
    type: 'PERCENT',
    value: 10,
    scope: 'ALL',
    targetIds: [],
    stackable: false,
    state: 'ACTIVE',
    status: 'ACTIVE',
    weekdays: [],
    startMinutes: null,
    endMinutes: null,
    firstAppointmentOnly: false,
    professionalIds: [],
    channels: ['PUBLIC'],
    maxUses: 50,
    usedCount: 12,
    perClientLimit: 0,
    minPurchase: null,
    startAt: '2026-01-01T00:00:00.000Z',
    endAt: '2027-12-31T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();

await page.addInitScript(() => {
  localStorage.setItem('agendai:cookie-consent-v2', 'all');
  localStorage.removeItem('agendai:cookie-consent');
  localStorage.setItem('agendai:theme', 'dark');
});

await page.route('**/api/**', async route => {
  const request = route.request();
  const url = new URL(request.url());
  const path = url.pathname;
  const method = request.method();

  if (path === '/api/auth/login' || path === '/api/auth/refresh') {
    return json(route, { success: true, user: OWNER, accessToken: 'token' });
  }
  if (path === '/api/auth/me') return json(route, { success: true, user: OWNER });
  if (path === `/api/barbershops/${SHOP_ID}`) {
    return json(route, {
      success: true,
      data: {
        id: SHOP_ID, name: 'Salão Medição', shopName: 'Salão Medição', whatsapp: '11999999999',
        active: true, operationMode: 'HYBRID', openingMode: 'AUTO',
        businessSegment: 'BARBERSHOP', targetAudience: 'MASCULINE',
      },
    });
  }
  if (path === `/api/barbershops/${SHOP_ID}/schedule`) {
    return json(route, {
      success: true,
      data: Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, isOpen: true, openTime: '09:00', closeTime: '18:00' })),
    });
  }
  if (path === `/api/barbershops/${SHOP_ID}/onboarding`) {
    return json(route, { success: true, data: { completed: true, steps: [] } });
  }
  if (path === '/api/services') return json(route, { success: true, data: SERVICES });
  if (path === '/api/users') {
    return json(route, { success: true, data: [{ id: OWNER.id, name: OWNER.name, email: OWNER.email, role: 'OWNER', active: true }] });
  }
  if (path === '/api/service-categories') return json(route, { success: true, data: [] });
  if (path === `/api/barbershops/${SHOP_ID}/combos` && method === 'GET') {
    return json(route, { success: true, data: COMBOS });
  }
  if (path === `/api/barbershops/${SHOP_ID}/promotions` && method === 'GET') {
    return json(route, { success: true, data: PROMOTIONS });
  }
  if (path.startsWith(`/api/barbershops/${SHOP_ID}/combos/`) && method === 'PATCH') {
    const payload = request.postDataJSON() ?? {};
    const id = path.split('/').pop();
    const combo = COMBOS.find(c => c.id === id);
    return json(route, { success: true, data: { ...combo, ...payload } });
  }
  return json(route, { success: true, data: [] });
});

await page.goto(`${BASE}/login`);
const form = page.locator('form').filter({ has: page.locator('#login-password') });
await form.locator('input[type="email"]').fill(OWNER.email);
await form.locator('#login-password').fill('senha');
await form.getByRole('button', { name: 'Entrar', exact: true }).click();
await page.waitForURL(/\/app/, { timeout: 20_000 });

await page.goto(`${BASE}/app/offers`);
await page.getByRole('heading', { name: 'Combos e Promoções' }).waitFor({ timeout: 20_000 });
await page.locator('[role="switch"]').first().waitFor({ timeout: 20_000 });
await page.waitForTimeout(500);

const report = await page.evaluate(() => {
  const round = n => Math.round(n * 10) / 10;
  const rectOf = el => {
    const r = el.getBoundingClientRect();
    return { x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height), right: round(r.right), left: round(r.left) };
  };

  const cards = [...document.querySelectorAll('ul > li')].filter(li => li.querySelector('[role="switch"]'));

  return cards.map(card => {
    const sw = card.querySelector('[role="switch"]');
    const thumb = sw.querySelector('span');
    const cs = getComputedStyle(sw);
    const ts = thumb ? getComputedStyle(thumb) : null;
    const before = getComputedStyle(sw, '::before');

    const edit = [...card.querySelectorAll('button')].find(b => b.textContent.replace(/\s+/g, ' ').trim() === 'Editar');
    const menu = card.querySelector('[aria-haspopup="menu"]');

    // Ancestrais com overflow/recorte e com flex-shrink
    const ancestors = [];
    let el = sw.parentElement;
    while (el && el !== document.documentElement) {
      const s = getComputedStyle(el);
      const clipped = s.overflow !== 'visible' || s.overflowX !== 'visible' || s.overflowY !== 'visible';
      const flexish = s.display.includes('flex') || s.display.includes('grid');
      if (clipped || flexish) {
        ancestors.push({
          tag: el.tagName.toLowerCase(),
          cls: String(el.className).slice(0, 70),
          display: s.display,
          overflow: s.overflow,
          overflowX: s.overflowX,
          overflowY: s.overflowY,
          rect: rectOf(el),
        });
      }
      el = el.parentElement;
    }

    // O que está pintado no canto direito da trilha?
    const swRect = sw.getBoundingClientRect();
    const hitRight = document.elementFromPoint(swRect.right - 2, swRect.top + swRect.height / 2);
    const hitLeft = document.elementFromPoint(swRect.left + 2, swRect.top + swRect.height / 2);
    const hitThumbCenter = document.elementFromPoint(
      swRect.left + (ts && ts.transform !== 'none' ? (thumb.getBoundingClientRect().left - swRect.left) + thumb.getBoundingClientRect().width / 2 : 10),
      swRect.top + swRect.height / 2
    );

    return {
      cardName: card.querySelector('p')?.textContent,
      switch: {
        rect: rectOf(sw),
        className: sw.getAttribute('class'),
        computed: {
          height: cs.height, width: cs.width,
          minHeight: cs.minHeight, minWidth: cs.minWidth,
          maxHeight: cs.maxHeight, maxWidth: cs.maxWidth,
          display: cs.display, position: cs.position,
          boxSizing: cs.boxSizing, padding: cs.padding, border: cs.border,
          overflow: cs.overflow, flexShrink: cs.flexShrink, flexBasis: cs.flexBasis,
          backgroundColor: cs.backgroundColor, backgroundImage: cs.backgroundImage,
          borderRadius: cs.borderRadius, opacity: cs.opacity,
          transform: cs.transform, transition: cs.transition,
        },
        scroll: { scrollWidth: sw.scrollWidth, clientWidth: sw.clientWidth, scrollHeight: sw.scrollHeight, clientHeight: sw.clientHeight },
      },
      before: {
        content: before.content, position: before.position,
        top: before.top, right: before.right, bottom: before.bottom, left: before.left,
        width: before.width, height: before.height,
        backgroundColor: before.backgroundColor, zIndex: before.zIndex,
        pointerEvents: before.pointerEvents,
      },
      thumb: thumb
        ? {
            rect: rectOf(thumb),
            computed: {
              backgroundColor: ts.backgroundColor, borderRadius: ts.borderRadius,
              transform: ts.transform, transition: ts.transition,
              position: ts.position, top: ts.top, left: ts.left,
              boxShadow: ts.boxShadow, width: ts.width, height: ts.height,
            },
            // posição relativa à trilha
            offsetLeft: round(thumb.getBoundingClientRect().left - swRect.left),
            offsetRight: round(swRect.right - thumb.getBoundingClientRect().right),
            insideTrack:
              thumb.getBoundingClientRect().left >= swRect.left - 0.5 &&
              thumb.getBoundingClientRect().right <= swRect.right + 0.5,
          }
        : null,
      hitTest: {
        rightEdge: hitRight ? `${hitRight.tagName.toLowerCase()}.${String(hitRight.className).slice(0, 50)}` : null,
        leftEdge: hitLeft ? `${hitLeft.tagName.toLowerCase()}.${String(hitLeft.className).slice(0, 50)}` : null,
        thumbCenter: hitThumbCenter ? `${hitThumbCenter.tagName.toLowerCase()}.${String(hitThumbCenter.className).slice(0, 50)}` : null,
      },
      spacing: {
        editRect: edit ? rectOf(edit) : null,
        menuRect: menu ? rectOf(menu) : null,
        gapSwitchToEdit: edit ? round(edit.getBoundingClientRect().left - swRect.right) : null,
        rowWrap: getComputedStyle(card.querySelector('[role="switch"]').parentElement).flexWrap,
      },
      ancestors,
    };
  });
});

console.log(JSON.stringify(report, null, 2));

// ── Estado DESLIGADO, medindo após clique ─────────────────────────────────
const beforeClick = await page.evaluate(() => {
  const sw = document.querySelectorAll('[role="switch"]')[0];
  const thumb = sw.querySelector('span');
  const s = sw.getBoundingClientRect();
  const t = thumb.getBoundingClientRect();
  return {
    ariaChecked: sw.getAttribute('aria-checked'),
    label: sw.getAttribute('aria-label'),
    thumbOffsetLeft: Math.round((t.left - s.left) * 10) / 10,
    thumbOffsetRight: Math.round((s.right - t.right) * 10) / 10,
    trackW: Math.round(s.width), trackH: Math.round(s.height),
    trackBg: getComputedStyle(sw).backgroundColor,
    thumbBg: getComputedStyle(thumb).backgroundColor,
    transform: getComputedStyle(thumb).transform,
  };
});
console.log('--- ANTES DO CLIQUE (estado renderizado) ---');
console.log(JSON.stringify(beforeClick, null, 2));

// ── Detalhe estático: posição layout × translate × text-align ─────────────
const detail = await page.evaluate(() => {
  const sw = document.querySelector('[role="switch"]');
  const thumb = sw.querySelector('span');
  const cs = getComputedStyle(thumb);
  const bs = getComputedStyle(sw);
  return {
    thumbOffsetLeft_layout: thumb.offsetLeft,
    thumbOffsetTop_layout: thumb.offsetTop,
    thumbOffsetParent: thumb.offsetParent?.tagName,
    thumbComputedLeft: cs.left,
    thumbTranslate: cs.translate,
    thumbTransform: cs.transform,
    buttonDisplay: bs.display,
    buttonTextAlign: bs.textAlign,
    buttonDirection: bs.direction,
    buttonJustifyContent: bs.justifyContent,
    buttonPadding: bs.padding,
    buttonBorder: bs.borderWidth,
    buttonWidth: bs.width,
    buttonContentWidth: sw.clientWidth,
  };
});
console.log('--- DETALHE ESTATICO DO THUMB ---');
console.log(JSON.stringify(detail, null, 2));

// ── A/B: injeta as duas variantes de classe e media ──────────────────────
const ab = await page.evaluate(() => {
  const host = document.createElement('div');
  host.id = 'ab-host';
  host.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;padding:20px;background:#0b0f0d;';
  host.innerHTML = `
    <div id="vA" data-variant="A-whatsapp" style="margin-bottom:12px">
      <button type="button" role="switch" aria-checked="true" aria-label="A"
        class="relative h-6 w-11 rounded-full transition-colors disabled:opacity-50 bg-accent">
        <span aria-hidden="true" class="absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-transform translate-x-5"></span>
      </button>
    </div>
    <div id="vB" data-variant="B-card" style="margin-bottom:12px">
      <button type="button" role="switch" aria-checked="true" aria-label="B"
        class="relative h-6 w-11 shrink-0 rounded-full outline-none transition-colors before:absolute before:-inset-y-3 before:-inset-x-2 before:content-[''] bg-accent">
        <span aria-hidden="true" class="absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-transform translate-x-5"></span>
      </button>
    </div>
    <div id="vC" data-variant="C-card-com-left" style="margin-bottom:12px">
      <button type="button" role="switch" aria-checked="true" aria-label="C"
        class="relative h-6 w-11 shrink-0 rounded-full outline-none transition-colors before:absolute before:-inset-y-3 before:-inset-x-2 before:content-[''] bg-accent">
        <span aria-hidden="true" class="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-transform translate-x-5"></span>
      </button>
    </div>`;
  document.body.appendChild(host);

  const measure = id => {
    const btn = document.querySelector(`#${id} button`);
    const thumb = btn.querySelector('span');
    const br = btn.getBoundingClientRect();
    const tr = thumb.getBoundingClientRect();
    const cs = getComputedStyle(thumb);
    return {
      variant: document.querySelector(`#${id}`).dataset.variant,
      track: { w: Math.round(br.width), h: Math.round(br.height) },
      thumbOffsetLeft_layout: thumb.offsetLeft,
      thumbOffsetLeft_rendered: Math.round((tr.left - br.left) * 10) / 10,
      thumbOffsetRight_rendered: Math.round((br.right - tr.right) * 10) / 10,
      thumbComputedLeft: cs.left,
      thumbTranslate: cs.translate,
      buttonTextAlign: getComputedStyle(btn).textAlign,
      buttonDisplay: getComputedStyle(btn).display,
      insideTrack: tr.left >= br.left - 0.5 && tr.right <= br.right + 0.5,
    };
  };
  const out = [measure('vA'), measure('vB'), measure('vC')];
  host.remove();
  return out;
});
console.log('--- A/B: variante WhatsAppAi (A) vs card (B) vs card com left-0.5 (C) ---');
console.log(JSON.stringify(ab, null, 2));


await page.locator('[role="switch"]').first().click();
await page.waitForTimeout(600);

const afterClick = await page.evaluate(() => {
  const sw = document.querySelectorAll('[role="switch"]')[0];
  const thumb = sw.querySelector('span');
  const s = sw.getBoundingClientRect();
  const t = thumb.getBoundingClientRect();
  return {
    ariaChecked: sw.getAttribute('aria-checked'),
    label: sw.getAttribute('aria-label'),
    thumbOffsetLeft: Math.round((t.left - s.left) * 10) / 10,
    thumbOffsetRight: Math.round((s.right - t.right) * 10) / 10,
    trackW: Math.round(s.width), trackH: Math.round(s.height),
    trackBg: getComputedStyle(sw).backgroundColor,
    thumbBg: getComputedStyle(thumb).backgroundColor,
    transform: getComputedStyle(thumb).transform,
    disabled: sw.hasAttribute('disabled'),
  };
});
console.log('--- DEPOIS DO CLIQUE (toggle) ---');
console.log(JSON.stringify(afterClick, null, 2));

// ── Estilos globais que possam afetar botões ──────────────────────────────
const globalCss = await page.evaluate(() => {
  const out = [];
  for (const sheet of document.styleSheets) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const rule of rules) {
      const sel = rule.cssText ?? '';
      if (/^\s*button[\s,{.]/.test(sel) || /\bbutton\s*\{/.test(sel)) {
        out.push(sel.slice(0, 300));
      }
    }
  }
  return out.slice(0, 20);
});
console.log('--- REGRAS CSS GLOBAIS DE button ---');
console.log(JSON.stringify(globalCss, null, 2));

// ── Contraste do thumb × trilha nos 2 temas (WCAG 2.1) ────────────────────
const contrastReport = await page.evaluate(() => {
  const parse = s => {
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(s || '');
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  };
  const lum = ([r, g, b]) => {
    const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    if (!a || !b) return null;
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
  };

  const tokens = [
    '--color-accent', '--color-accent-fg', '--color-surface-2', '--color-surface',
    '--color-text-primary', '--color-text-secondary', '--color-text-muted',
    '--color-bg', '--color-border', '--color-border-strong',
  ];
  // Fallback para --ag-* caso o Tailwind não emita a variável do @theme inline.
  const varExpr = name => `var(${name}, var(${name.replace('--color-', '--ag-')}))`;

  const out = {};
  const html = document.documentElement;
  for (const theme of ['dark', 'light']) {
    html.classList.toggle('dark', theme === 'dark');
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;width:4px;height:4px;';
    document.body.appendChild(probe);
    const colors = {};
    for (const t of tokens) {
      probe.style.backgroundColor = varExpr(t);
      colors[t] = getComputedStyle(probe).backgroundColor;
    }
    probe.remove();
    const rgb = Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, parse(v)]));
    const accent = rgb['--color-accent'];
    const off = rgb['--color-surface-2'];
    const cands = ['--color-text-primary', '--color-accent-fg', '--color-bg', '--color-surface', '--color-text-secondary', '--color-border-strong'];
    out[theme] = {
      accent: colors['--color-accent'],
      surface2: colors['--color-surface-2'],
      thumb_vs_trilha_ligada: Object.fromEntries(cands.map(c => [c, { color: colors[c], ratio: ratio(accent, rgb[c]) }])),
      thumb_vs_trilha_desligada: Object.fromEntries(cands.map(c => [c, { color: colors[c], ratio: ratio(off, rgb[c]) }])),
    };
  }
  html.classList.add('dark');
  return out;
});
console.log('--- CONTRASTE THUMB x TRILHA (WCAG, 2 temas) ---');
console.log(JSON.stringify(contrastReport, null, 2));

await browser.close();
