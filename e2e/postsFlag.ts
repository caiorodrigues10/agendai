import type { Page } from '@playwright/test';

/**
 * Feature flag do módulo de Posts (`VITE_POSTS_ENABLED`) no app sob teste.
 *
 * O app publica o estado da flag em `document.documentElement.dataset.postsEnabled`
 * (ver `src/app/index.tsx`) — assim o e2e detecta o que o BUILD realmente
 * carregou, sem depender do `process.env` do runner (que pode ser diferente do
 * servidor apontado por `E2E_BASE_URL`).
 *
 * Specs que dependem do módulo de Posts (perfil público, página pública do
 * post, editor) devem ser pulados quando a flag está desligada: com o módulo
 * off elas não têm o que verificar.
 */
export async function isPostsEnabledInApp(page: Page): Promise<boolean> {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const state = await page.evaluate(() => document.documentElement.dataset.postsEnabled);
  return state === 'true';
}

/** Mensagem padrão de skip para specs que exigem o módulo de Posts ligado. */
export const POSTS_DISABLED_SKIP = 'módulo de Posts desligado (VITE_POSTS_ENABLED) — rode com a flag ligada';
