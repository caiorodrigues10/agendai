import { chromium } from 'playwright';

/* Sonda TEMPORÁRIA 3 — isolar quem cobre o ponto 390.5 (1px à esquerda da trilha). */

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
  const stack = x => (document.elementsFromPoint(x, cy) || []).map(n =>
    n === el ? 'BUTTON-SELF' : `${n.tagName.toLowerCase()}.${String(n.className).slice(0, 40)}`
  );
  const hits = x => { const n = document.elementFromPoint(x, cy); return n === el || el.contains(n); };
  const bisect = (hitAt, missAt) => {
    let hit = hitAt, miss = missAt;
    for (let i = 0; i < 40; i++) { const mid = (hit + miss) / 2; if (hits(mid)) hit = mid; else miss = mid; }
    return Math.round(hit * 1000) / 1000;
  };
  const before = { at390_5: bisect(391, 389.5) };

  // Some o ::before e mede de novo
  const style = document.createElement('style');
  style.textContent = '[role="switch"]::before { display: none !important; }';
  document.head.appendChild(style);
  const after = { at390_5: bisect(391, 389.5) };
  style.remove();

  return {
    rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom },
    stack390_5: stack(390.5),
    stack391_5: stack(391.5),
    boundary_with_before: before,
    boundary_without_before: after,
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
