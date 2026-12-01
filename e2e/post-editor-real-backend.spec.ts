import { expect, test } from '@playwright/test';
import { login } from './master/helpers';

/**
 * E2E do editor de post contra o BACKEND REAL (sem mock de /api).
 *
 * O e2e existente (`post-editor.spec.ts`) intercepta as chamadas de API e por
 * isso passa mesmo com o `POST /api/posts/designs/preview` quebrado (400
 * "Dados inválidos"). Este spec fala com o backend local de verdade:
 *
 *   E2E_BASE_URL=http://127.0.0.1:3003 \
 *   POST_EDITOR_REAL_BACKEND=1 \
 *   E2E_OWNER_EMAIL=... E2E_OWNER_PASSWORD=... \
 *   npx playwright test e2e/post-editor-real-backend.spec.ts --project=desktop-chromium
 *
 * O dev server do Vite faz proxy de `/api` para o backend em :3333 (ver
 * `vite.config.ts`). Sem essas envs o spec é ignorado (mesmo padrão do
 * harness `POST_EDITOR_QA`).
 */
const enabled =
  process.env.POST_EDITOR_REAL_BACKEND === '1' &&
  Boolean(process.env.E2E_BASE_URL && process.env.E2E_OWNER_EMAIL && process.env.E2E_OWNER_PASSWORD);

test.skip(
  !enabled,
  'Backend real: defina POST_EDITOR_REAL_BACKEND=1, E2E_BASE_URL (:3003), E2E_OWNER_EMAIL e E2E_OWNER_PASSWORD',
);
// O módulo de Posts é uma feature flag (`VITE_POSTS_ENABLED`, desligada por
// padrão): `/app/posts` não existe com a flag desligada. O processo do teste e
// o dev server apontado por E2E_BASE_URL precisam estar com ela ligada.
test.skip(
  process.env.VITE_POSTS_ENABLED !== 'true',
  'Módulo de Posts desligado — rode com VITE_POSTS_ENABLED=true (no processo e no dev server).',
);

test('a prévia do editor vem do backend real (JPEG) e não mostra "Dados inválidos"', async ({ page }) => {
  const previewResponses: { status: number; body: string }[] = [];

  page.on('response', async response => {
    if (!response.url().includes('/api/posts/designs/preview')) return;
    previewResponses.push({ status: response.status(), body: await response.text().catch(() => '') });
  });

  await login(page, process.env.E2E_OWNER_EMAIL!, process.env.E2E_OWNER_PASSWORD!);
  await page.goto('/app/posts');

  await page.getByRole('button', { name: 'Criar post' }).click();
  // O editor abre asking o objetivo do post (dialog "Criar post").
  await page.getByRole('button', { name: /Divulgar serviço/ }).click();

  // Escopo no DIÁLOGO do editor: a grade de publicações existentes também usa
  // `PostPreviewBox` (mesmo `alt`), então um seletor global casaria com o card
  // de um post já publicado em vez da prévia do editor.
  const editor = page.getByRole('dialog', { name: 'Editor de publicação' });
  const preview = editor.getByAltText('Prévia do post').filter({ visible: true }).first();
  await expect(preview).toBeVisible({ timeout: 30_000 });
  await expect(preview).toHaveAttribute('src', /^data:image\/jpeg;base64,/);

  // O dono digita um título: a prévia é refeita pelo backend real.
  await editor.getByLabel(/Título principal/).fill('Hoje abrimos às 09:00.');
  await expect
    .poll(() => previewResponses.filter(item => item.status === 200).length, { timeout: 30_000 })
    .toBeGreaterThan(0);

  const failures = previewResponses.filter(item => item.status >= 400);
  expect(failures, `respostas 4xx/5xx da prévia: ${JSON.stringify(failures)}`).toHaveLength(0);
  expect(await page.getByText('Dados inválidos').count()).toBe(0);

  await expect(preview).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
});
