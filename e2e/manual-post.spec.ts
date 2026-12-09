import { expect, test } from '@playwright/test';
import type { FeedPost } from '../src/types';

test('salva um rascunho de texto, publica e edita a legenda sem gerar arte', async ({ page }) => {
  const shopId = '11111111-1111-4111-8111-111111111111';
  const owner = { id: 'owner-test', role: 'OWNER', barbershopId: shopId, name: 'Ana', email: 'ana@example.test', emailVerified: true };
  const creationRequests: unknown[] = [];
  const generatorRequests: string[] = [];
  let post: FeedPost | undefined;
  await page.addInitScript(user => {
    localStorage.setItem('barber_user', JSON.stringify(user));
    localStorage.setItem('barber_remember_me', 'true');
    localStorage.setItem('agendai:cookie-consent-v2', 'essential');
  }, owner);
  await page.route('**/api/**', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    let data: unknown = [];
    if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'test-session', user: owner } });
    if (path === '/api/auth/me') return route.fulfill({ json: { user: owner } });
    if (path === '/api/subscriptions/me') data = { subscription: { id: 'sub-test', status: 'ACTIVE', planHasDashboard: true, planName: 'Pro' }, invoices: [] };
    else if (path === `/api/barbershops/${shopId}`) data = { id: shopId, name: 'Studio Ana', active: true, operationMode: 'HYBRID', openState: { open: true } };
    else if (path.endsWith('/onboarding')) data = { steps: [], progress: 0, nextStep: null, completed: true, welcomeSeen: true, dismissed: true };
    else if (path === '/api/posts' && method === 'GET') {
      const items = post && post.status === url.searchParams.get('status') ? [post] : [];
      return route.fulfill({ json: { success: true, data: items, meta: { total: items.length, page: 1, limit: 12 } } });
    } else if (path === '/api/posts' && method === 'POST') {
      const payload = req.postDataJSON();
      creationRequests.push(payload);
      post = { ...payload, id: 'post-manual', createdAt: Date.now(), status: 'draft', likes: 0 };
      data = post;
    } else if (post && path === `/api/posts/${post.id}/publish` && method === 'POST') {
      post = { ...post, status: 'published', publishedAt: Date.now() };
      data = post;
    } else if (post && path === `/api/posts/${post.id}` && method === 'PATCH') {
      post = { ...post, ...req.postDataJSON() };
      data = post;
    } else if (/\/posts\/(generate|preview|templates|palettes|suggest)/.test(path)) {
      generatorRequests.push(path);
      return route.fulfill({ status: 404, json: {} });
    }
    return route.fulfill({ json: { success: true, data } });
  });

  await page.goto('/app/posts?novo=1');
  const editor = page.getByRole('dialog');
  await editor.getByRole('textbox', { name: 'Título', exact: true }).fill('Horário no feriado');
  await editor.getByRole('textbox', { name: 'Legenda', exact: true }).fill('Abriremos às 9h.');
  await editor.getByRole('button', { name: 'Salvar rascunho' }).click();
  const card = page.getByRole('listitem').filter({ hasText: 'Horário no feriado' });
  await expect(card).toContainText('Abriremos às 9h.');
  await card.getByRole('button', { name: 'Publicar' }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole('tab', { name: 'Publicados' }).click();
  await expect(card).toContainText('Publicado');
  await card.getByRole('button', { name: 'Editar' }).click();
  await editor.getByRole('textbox', { name: 'Legenda', exact: true }).fill('Abriremos às 10h.');
  await editor.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(card).toContainText('Abriremos às 10h.');
  expect(post?.status).toBe('published');
  expect(creationRequests).toHaveLength(1);
  expect(generatorRequests).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});
