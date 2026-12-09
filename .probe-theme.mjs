import { chromium } from 'playwright';

/* Sonda TEMPORÁRIA 7 — toggle de tema: classe, tokens e cores do switch. */

const BASE = 'http://127.0.0.1:3003';
const SHOP_ID = '11111111-1111-4111-8111-111111111111';
const OWNER = { id: 'o', name: 'D', email: 'd@p.local', role: 'OWNER', barbershopId: SHOP_ID, active: true, emailVerified: true };
const COMBOS = [{ id: 'c1', barbershopId: SHOP_ID, name: 'Combo Inativo', description: null, comboPrice: 90, discountPercent: null, validFrom: null, validUntil: null, durationMinutes: null, isActive: false, sortOrder: 0, items: [] }];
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

const snap = label => page.evaluate(label => {
  const sw = document.querySelector('[role="switch"]');
  const cs = getComputedStyle(sw);
  return {
    label,
    htmlClass: document.documentElement.className,
    colorScheme: document.documentElement.style.colorScheme,
    storage: localStorage.getItem('agendai:theme'),
    tokenSurface2: getComputedStyle(document.documentElement).getPropertyValue('--ag-surface-2').trim(),
    tokenAccent: getComputedStyle(document.documentElement).getPropertyValue('--ag-accent').trim(),
    track: cs.backgroundColor,
    bodyBg: getComputedStyle(document.body).backgroundColor,
  };
}, label);

console.log('ANTES:', JSON.stringify(await snap('antes'), null, 1));
await page.getByRole('button', { name: 'Alternar tema' }).click();
await page.waitForTimeout(600);
console.log('DEPOIS:', JSON.stringify(await snap('depois'), null, 1));
await browser.close();
