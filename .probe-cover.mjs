import { chromium } from 'playwright';

/* Sonda TEMPORÁRIA 5 — quem cobre o ::before acima do botão, no viewport do teste. */

const BASE = 'http://127.0.0.1:3003';
const SHOP_ID = '11111111-1111-4111-8111-111111111111';
const OWNER = { id: 'o', name: 'D', email: 'd@p.local', role: 'OWNER', barbershopId: SHOP_ID, active: true, emailVerified: true };
const COMBOS = [{
  id: 'c1', barbershopId: SHOP_ID, name: 'Combo Ativo', description: null,
  comboPrice: 140, discountPercent: null, validFrom: null, validUntil: null,
  durationMinutes: null, isActive: true, sortOrder: 0,
  items: [
    { id: 'i1', serviceId: '22222222-2222-4222-8222-222222222221', serviceName: 'Corte', variationId: null, sortOrder: 0, originalPrice: 100, discountedPrice: 80 },
    { id: 'i2', serviceId: '22222222-2222-4222-8222-222222222222', serviceName: 'Barba', variationId: null, sortOrder: 1, originalPrice: 60, discountedPrice: 60 },
  ],
}];
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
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
  const cx = r.left + r.width / 2;
  const before = getComputedStyle(el, '::before');
  const stack = (x, y) => (document.elementsFromPoint(x, y) || []).slice(0, 3).map(n =>
    n === el ? 'BUTTON-SELF' : `${n.tagName.toLowerCase()}.${String(n.className).slice(0, 50)}`
  );
  const hits = (x, y) => { const n = document.elementFromPoint(x, y); return n === el || el.contains(n); };
  const bisect = (hitAt, missAt, test) => {
    let hit = hitAt, miss = missAt;
    for (let i = 0; i < 40; i++) { const mid = (hit + miss) / 2; if (test(mid)) hit = mid; else miss = mid; }
    return Math.round(hit * 1000) / 1000;
  };
  const left = bisect(r.left + 0.5, r.left - 3.5, v => hits(v, r.top + r.height / 2));
  const right = bisect(r.right - 0.5, r.right + 3.5, v => hits(v, r.top + r.height / 2));
  const top = bisect(r.top + 0.5, r.top - 15, v => hits(cx, v));
  const bottom = bisect(r.bottom - 0.5, r.bottom + 15, v => hits(cx, v));
  return {
    rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height },
    before: { top: before.top, bottom: before.bottom, left: before.left, right: before.right, width: before.width, height: before.height, content: before.content, position: before.position },
    hitArea: { left, right, top, bottom, width: Math.round((right - left) * 100) / 100, height: Math.round((bottom - top) * 100) / 100 },
    stacks: {
      above1px: stack(cx, r.top - 1),
      above6px: stack(cx, r.top - 6),
      above11px: stack(cx, r.top - 11),
      left1px: stack(r.left - 1, r.top + r.height / 2),
      right1px: stack(r.right + 1, r.top + r.height / 2),
      below1px: stack(cx, r.bottom + 1),
    },
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
