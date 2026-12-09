import { chromium } from 'playwright';

/* Sonda TEMPORÁRIA 4 — por que o botão hit-testa 1px além da borda esquerda. */

const BASE = 'http://127.0.0.1:3003';
const SHOP_ID = '11111111-1111-4111-8111-111111111111';
const OWNER = { id: 'o', name: 'D', email: 'd@p.local', role: 'OWNER', barbershopId: SHOP_ID, active: true, emailVerified: true };
const COMBOS = [{ id: 'c1', barbershopId: SHOP_ID, name: 'Combo Ativo', description: null, comboPrice: 140, discountPercent: null, validFrom: null, validUntil: null, durationMinutes: null, isActive: true, sortOrder: 0, items: [] }];
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => { localStorage.setItem('agendai:cookie-consent-v2', 'all'); localStorage.setItem('agendai:theme', 'dark'); });
await page.route('**/api/**', async route => {
  const path = new URL(route.request().url()).pathname;
  const method = route.request().method();
  if (path === '/api/auth/login' || path === '/api/auth/refresh') return json(route, { success: true, user: OWNER, accessToken: 't' });
  if (path === '/api/auth/me') return json(route, { success: true, user: OWNER });
  if (path === `/api/barbershops/${SHOP_ID}`) return json(route, { success: true, data: { id: SHOP_ID, name: 'S', shopName: 'S', whatsapp: '119', active: true, operationMode: 'HYBRID', openingMode: 'AUTO', businessSegment: 'BARBERSHOP', targetAudience: 'MASCULINE' } });
  if (path === `/api/barbershops/${SHOP_ID}/schedule`) return json(route, { success: true, data: Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, isOpen: true, openTime: '09:00', closeTime: '18:00' })) });
  if (path === `/api/barbershops/${SHOP_ID}/onboarding`) return json(route, { success: true, data: { completed: true, steps: [] } });
  if (path === '/api/services') return json(route, { success: true, data: [] });
  if (path === '/api/users') return json(route, { success: true, data: [{ id: OWNER.id, name: OWNER.name, email: OWNER.email, role: 'OWNER', active: true }] });
  if (path === `/api/barbershops/${SHOP_ID}/combos` && method === 'GET') return json(route, { success: true, data: COMBOS });
  return json(route, { success: true, data: [] });
});

await page.goto(`${BASE}/login`);
const form = page.locator('form').filter({ has: page.locator('#login-password') });
await form.locator('input[type="email"]').fill(OWNER.email);
await form.locator('#login-password').fill('senha');
await form.getByRole('button', { name: 'Entrar', exact: true }).click();
await page.waitForURL(/\/app/, { timeout: 20000 });
await page.goto(`${BASE}/app/offers`);
await page.locator('[role="switch"]').first().waitFor({ timeout: 20000 });

const out = await page.evaluate(() => {
  const el = document.querySelector('[role="switch"]');
  const r = el.getBoundingClientRect();
  const cy = r.top + r.height / 2;
  const hits = x => { const n = document.elementFromPoint(x, cy); return n === el || el.contains(n); };
  const bisect = (hitAt, missAt) => {
    let hit = hitAt, miss = missAt;
    for (let i = 0; i < 40; i++) { const mid = (hit + miss) / 2; if (hits(mid)) hit = mid; else miss = mid; }
    return Math.round(hit * 1000) / 1000;
  };
  const cs = getComputedStyle(el);
  const report = label => ({
    label,
    focusVisible: el.matches(':focus-visible'),
    active: document.activeElement === el,
    shadow: cs.boxShadow.slice(0, 80),
    outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineOffset}`,
    rect: [r.left, r.top, r.right, r.bottom],
    leftBoundary: bisect(r.left + 0.5, r.left - 1.5),
    topBoundaryVertical: (() => {
      const cx = r.left + r.width / 2;
      let hit = r.top + 0.5, miss = r.top - 1.5;
      for (let i = 0; i < 40; i++) { const mid = (hit + miss) / 2; const n = document.elementFromPoint(cx, mid); if (n === el || el.contains(n)) hit = mid; else miss = mid; }
      return Math.round(hit * 1000) / 1000;
    })(),
  });

  const results = [report('inicial')];

  // Some o thumb — se a anomalia for do thumb, muda.
  const thumb = el.querySelector('span');
  thumb.style.display = 'none';
  results.push(report('sem thumb'));
  thumb.style.display = '';

  // Desfoca tudo (garante que não há focus ring).
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  results.push(report('sem foco'));

  // Move o botão 50px — a anomalia acompanha?
  el.style.marginLeft = '50px';
  const r2 = el.getBoundingClientRect();
  results.push({
    label: 'margin-left 50',
    rect: [r2.left, r2.top, r2.right, r2.bottom],
    leftBoundary: bisect(r2.left + 0.5, r2.left - 1.5),
  });
  el.style.marginLeft = '';

  return results;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
