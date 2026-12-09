import { chromium } from 'playwright';

/* Sonda TEMPORÁRIA (Fase 2) — foco visível + área de clique. Será removida. */

const BASE = 'http://127.0.0.1:3003';
const SHOP_ID = '11111111-1111-4111-8111-111111111111';
const OWNER = {
  id: 'owner-probe', name: 'Dona Prova', email: 'dona@probe.local',
  role: 'OWNER', barbershopId: SHOP_ID, active: true, emailVerified: true,
};
const COMBOS = [{
  id: 'combo-ativo', barbershopId: SHOP_ID, name: 'Combo Ativo', description: null,
  comboPrice: 140, discountPercent: null, validFrom: null, validUntil: null,
  durationMinutes: null, isActive: true, sortOrder: 0,
  items: [{ id: 'i1', serviceId: '22222222-2222-4222-8222-222222222221', serviceName: 'Corte', variationId: null, sortOrder: 0, originalPrice: 100, discountedPrice: 80 }],
}];

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  localStorage.setItem('agendai:cookie-consent-v2', 'all');
  localStorage.setItem('agendai:theme', 'dark');
});
await page.route('**/api/**', async route => {
  const path = new URL(route.request().url()).pathname;
  const method = route.request().method();
  if (path === '/api/auth/login' || path === '/api/auth/refresh') return json(route, { success: true, user: OWNER, accessToken: 't' });
  if (path === '/api/auth/me') return json(route, { success: true, user: OWNER });
  if (path === `/api/barbershops/${SHOP_ID}`) return json(route, { success: true, data: { id: SHOP_ID, name: 'S', shopName: 'S', whatsapp: '119', active: true, operationMode: 'HYBRID', openingMode: 'AUTO', businessSegment: 'BARBERSHOP', targetAudience: 'MASCULINE' } });
  if (path === `/api/barbershops/${SHOP_ID}/schedule`) return json(route, { success: true, data: Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, isOpen: true, openTime: '09:00', closeTime: '18:00' })) });
  if (path === `/api/barbershops/${SHOP_ID}/onboarding`) return json(route, { success: true, data: { completed: true, steps: [] } });
  if (path === '/api/services') return json(route, { success: true, data: [{ id: '22222222-2222-4222-8222-222222222221', name: 'Corte', price: 100, avgTimeMinutes: 30, icon: 'scissors', barbershopId: SHOP_ID, active: true, publicBookable: true }] });
  if (path === '/api/users') return json(route, { success: true, data: [{ id: OWNER.id, name: OWNER.name, email: OWNER.email, role: 'OWNER', active: true }] });
  if (path === `/api/barbershops/${SHOP_ID}/combos` && method === 'GET') return json(route, { success: true, data: COMBOS });
  if (path.startsWith(`/api/barbershops/${SHOP_ID}/combos/`) && method === 'PATCH') return json(route, { success: true, data: { ...COMBOS[0], ...(route.request().postDataJSON() ?? {}) } });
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

const sw = page.locator('[role="switch"]').first();
const probe = () => sw.evaluate(el => ({
  active: document.activeElement === el,
  focusVisible: el.matches(':focus-visible'),
  shadow: getComputedStyle(el).boxShadow,
  outline: `${getComputedStyle(el).outlineStyle} ${getComputedStyle(el).outlineWidth} ${getComputedStyle(el).outlineColor}`,
}));

await sw.focus();
console.log('APÓS focus():', JSON.stringify(await probe(), null, 1));
await page.keyboard.press('Space');
await page.waitForTimeout(300);
console.log('APÓS Space:', JSON.stringify(await probe(), null, 1));
await page.keyboard.press('Tab');
console.log('APÓS Tab (saiu):', JSON.stringify(await probe(), null, 1));

// Área de clique com bissecção (precisão sub-pixel)
const area = await page.evaluate(() => {
  const el = document.querySelector('[role="switch"]');
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const hits = (x, y) => { const n = document.elementFromPoint(x, y); return n === el || el.contains(n); };
  const bisect = (hitAt, missAt, test) => {
    let hit = hitAt, miss = missAt;
    for (let i = 0; i < 40; i++) {
      const mid = (hit + miss) / 2;
      if (test(mid)) hit = mid; else miss = mid;
    }
    return { hit: Math.round(hit * 1000) / 1000, miss: Math.round(miss * 1000) / 1000 };
  };
  const left = bisect(cx, cx - 60, v => hits(v, cy));
  const right = bisect(cx, cx + 60, v => hits(v, cy));
  const top = bisect(cy, cy - 60, v => hits(cx, v));
  const bottom = bisect(cy, cy + 60, v => hits(cx, v));
  return {
    track: { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height },
    left, right, top, bottom,
    width: Math.round((right.miss - left.miss) * 100) / 100,
    height: Math.round((bottom.miss - top.miss) * 100) / 100,
  };
});
console.log('ÁREA:', JSON.stringify(area, null, 1));

await browser.close();
