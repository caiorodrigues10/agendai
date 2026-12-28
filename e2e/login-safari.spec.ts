import { test, expect, type Page } from '@playwright/test';

/**
 * ITEM 1 — login em Safari/WebKit (sem `requestIdleCallback`):
 * 1) submit completo obtém o token e envia no corpo do POST /api/auth/login;
 * 2) script do reCAPTCHA bloqueado → erro claro, sem envio, e retry reinjeta o script;
 * 3) script do GIS bloqueado → nova tentativa após falha de rede;
 * 4) conta salva → recarga com cookie ou formulário preenchido após 401.
 *
 * Os casos do Google usam `VITE_RECAPTCHA_SITE_KEY` no build (chave de teste).
 * Todos removem `requestIdleCallback` ANTES de qualquer script (estado do WebKit).
 */

const RECAPTCHA_BLOCKED_MSG = 'Não foi possível validar a proteção antiabuso. Tente novamente.';

// Precisa da chave de teste do Google no BUILD (o e2e hermético serve o api.js
// por route stub). Sem ela o getRecaptchaToken é inerte e os testes não provam
// nada — igual a e2e/master/, que só roda com E2E_MASTER_*.
function requireGoogleBuild() {
  test.skip(
    !process.env.VITE_RECAPTCHA_SITE_KEY,
    'build sem VITE_RECAPTCHA_SITE_KEY (chave de teste do Google)',
  );
}

const RECAPTCHA_OK_JS =
  "window.grecaptcha = { execute: async (key, opts) => 'tok-e2e-' + (opts && opts.action) };";

const GIS_OK_JS = `
window.google = { accounts: { id: {
  initialize: () => {},
  renderButton: (host, options) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = options.text === 'signin_with' ? 'Entrar com Google' : 'Cadastrar com Google';
    host.appendChild(button);
  },
} } };
`;

/** Simula WebKit: remove a API de idle antes de qualquer script da página. */
const disableIdleApi = () => {
  Object.defineProperty(window, 'requestIdleCallback', { value: undefined, configurable: true, writable: true });
  Object.defineProperty(window, 'cancelIdleCallback', { value: undefined, configurable: true, writable: true });
};

async function stubLoginCapture(page: Page) {
  const bodies: Record<string, unknown>[] = [];
  await page.route('**/api/auth/login', async route => {
    bodies.push(JSON.parse(route.request().postData() || '{}'));
    // Shape real do backend: { user, accessToken } no top level (sem envelope).
    await route.fulfill({
      json: {
        user: { id: 'u-e2e', name: 'Dono Teste', email: 'dono@salao.com', role: 'OWNER' },
        accessToken: 'at-e2e',
      },
    });
  });
  return bodies;
}

async function dismissConsent(page: Page) {
  const dialog = page.getByRole('dialog', { name: /consentimento de cookies/i });
  try {
    await dialog.waitFor({ state: 'visible', timeout: 2000 });
  } catch {
    return; // sem banner de cookies nesta build/sessão
  }
  await dialog.getByRole('button', { name: /só o necessário/i }).click();
  await expect(dialog).toBeHidden();
}

async function fillLoginForm(page: Page) {
  await page.goto('/login');
  await dismissConsent(page);
  await page.getByPlaceholder('seu@email.com').fill('dono@salao.com');
  await page.getByPlaceholder('Sua senha').fill('senha-forte-123');
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(disableIdleApi);
  // Consentimento de cookies já registrado: o banner é `fixed bottom-0` e
  // pode cobrir o botão do Google quando aparece depois do clique (runner
  // lento). O spec não é sobre cookies — dispensa o banner.
  await page.addInitScript(() => {
    try {
      localStorage.setItem('agendai:cookie-consent-v2', 'essential');
    } catch {
      /* modo privado */
    }
  });
});

test('sem requestIdleCallback: login com reCAPTCHA envia o token no corpo e navega', async ({ page }) => {
  requireGoogleBuild();
  await page.route('**/recaptcha/api.js*', route =>
    route.fulfill({ contentType: 'application/javascript', body: RECAPTCHA_OK_JS }),
  );
  const bodies = await stubLoginCapture(page);

  await fillLoginForm(page);
  await page.getByRole('button', { name: /^entrar$/i }).click();

  await page.waitForURL(/\/app\//, { timeout: 15000 });
  expect(bodies.length).toBeGreaterThan(0);
  expect(bodies[0].email).toBe('dono@salao.com');
  expect(bodies[0].recaptchaToken).toBe('tok-e2e-login');
  expect(bodies[0].password).toBe('senha-forte-123');

  // Pré-carregamento: sem rIC, o fallback por setTimeout ainda agenda o load.
  await expect(page.locator('script[src*="recaptcha/api.js"]')).toHaveCount(1, { timeout: 9000 });
  // Selo flutuante sempre escondido: nenhuma classe no `body` e o CSS mantém
  // `.grecaptcha-badge` oculto (a atribuição fica no texto abaixo do botão).
  await expect(page.locator('body')).not.toHaveClass(/recaptcha-visible/);
  await expect(page.locator('.grecaptcha-badge')).toBeHidden();
});

test('api.js bloqueado: erro claro, sem envio, e o retry reinjeta o script', async ({ page }) => {
  requireGoogleBuild();
  let blocked = true;
  await page.route('**/recaptcha/api.js*', async route => {
    if (blocked) return route.abort();
    return route.fulfill({ contentType: 'application/javascript', body: RECAPTCHA_OK_JS });
  });
  const bodies = await stubLoginCapture(page);

  await fillLoginForm(page);
  await page.getByRole('button', { name: /^entrar$/i }).click();

  await expect(page.getByText(RECAPTCHA_BLOCKED_MSG)).toBeVisible({ timeout: 10000 });
  expect(bodies).toHaveLength(0); // nada enviado sem token

  blocked = false;
  await page.getByRole('button', { name: /^entrar$/i }).click();

  await page.waitForURL(/\/app\//, { timeout: 15000 });
  expect(bodies[0].recaptchaToken).toBe('tok-e2e-login');
});

test('GIS bloqueado: nova tentativa após falha de rede', async ({ page }) => {
  requireGoogleBuild();
  let blocked = true;
  await page.route('https://accounts.google.com/gsi/client*', async route => {
    if (blocked) return route.abort();
    return route.fulfill({ contentType: 'application/javascript', body: GIS_OK_JS });
  });

  await page.goto('/login');
  await dismissConsent(page);
  const googleBtn = page.getByRole('button', { name: /entrar com google/i });

  await expect(page.getByText(/Não foi possível carregar o Google/)).toBeVisible();
  blocked = false;
  await page.getByRole('button', { name: /tentar novamente/i }).click();
  await expect(googleBtn).toBeVisible();
});

test.describe('conta salva', () => {
  const account = { id: 'owner-e2e', name: 'Ana Teste', email: 'ana@example.test' };
  const user = {
    ...account,
    barbershopId: '11111111-1111-4111-8111-111111111111',
    role: 'OWNER',
    emailVerified: true,
  };

  test.beforeEach(async ({ page }) => {
    // Só o atalho inicial. Na recarga, a sessão precisa vir do próprio app.
    await page.addInitScript(saved => {
      if (location.pathname === '/login' && !localStorage.getItem('barber_saved_accounts')) {
        localStorage.setItem('barber_saved_accounts', JSON.stringify([saved]));
      }
    }, account);
    await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
    await page.routeWebSocket('**/api/ws*', () => undefined);
    await page.route('**/recaptcha/api.js*', route =>
      route.fulfill({ contentType: 'application/javascript', body: RECAPTCHA_OK_JS }),
    );
    await page.route('https://accounts.google.com/gsi/client*', route =>
      route.fulfill({ contentType: 'application/javascript', body: GIS_OK_JS }),
    );
    await page.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/auth/me') return route.fulfill({ json: { user } });
      if (path === '/api/subscriptions/me') {
        return route.fulfill({ json: { success: true, data: { subscription: { status: 'ACTIVE' } } } });
      }
      if (path === `/api/barbershops/${user.barbershopId}`) {
        const data = { id: user.barbershopId, name: 'Salão de teste', active: true };
        return route.fulfill({ json: { success: true, data } });
      }
      return route.fulfill({ status: 503, json: { message: 'API fora do cenário' } });
    });
  });

  for (const path of ['/cadastro', '/login']) {
    test(`sessão restaurada em ${path} não exibe o formulário enquanto aguarda a API`, async ({ page }) => {
      await page.addInitScript(cached => {
        localStorage.setItem('barber_user', JSON.stringify(cached));
        localStorage.setItem('barber_remember_me', 'true');
        // Detecta até um formulário montado e removido entre duas asserções.
        const selector = '#login-password, input[name="ownerName"]';
        new MutationObserver(records => {
          for (const record of records) {
            for (const node of record.addedNodes) {
              if (node instanceof Element && (node.matches(selector) || node.querySelector(selector))) {
                sessionStorage.setItem('formularioExibido', 'sim');
              }
            }
          }
        }).observe(document, { childList: true, subtree: true });
      }, user);

      let releaseSession!: () => void;
      let releaseSubscription!: () => void;
      const session = new Promise<void>(resolve => { releaseSession = resolve; });
      const subscription = new Promise<void>(resolve => { releaseSubscription = resolve; });
      let checks = 0;
      await page.route('**/api/auth/refresh', async route => {
        await session;
        await route.fulfill({ json: { user, accessToken: 'restored-session' } });
      });
      await page.route('**/api/subscriptions/me', async route => {
        checks++;
        await subscription;
        await route.fulfill({ json: { success: true, data: { subscription: { status: 'ACTIVE' } } } });
      });
      const loading = page.getByRole('status', { name: 'Carregando', exact: true });
      try {
        await page.goto(path);
        await expect(loading).toBeVisible();
        expect(checks).toBe(0);
        releaseSession();
        await expect.poll(() => checks).toBe(1);
        await expect(loading).toBeVisible();
      } finally {
        releaseSession();
        releaseSubscription();
      }
      await expect(page.getByRole('navigation', { name: /Navegação (compacta )?do painel/ }))
        .toBeVisible({ timeout: 15_000 });
      await expect(page).toHaveURL(/\/app\//);
      expect(await page.evaluate(() => sessionStorage.getItem('formularioExibido'))).toBeNull();
      expect(checks).toBe(1);
    });
  }

  test('recarrega o painel só com o cookie e se recupera de uma falha temporária', async ({ page, browserName }) => {
    await page.route('**/api/auth/switch-account', route =>
      route.fulfill({
        headers: { 'Set-Cookie': 'refresh_token=fixture; HttpOnly; Path=/api/auth; SameSite=Lax' },
        json: { user, accessToken: 'access-fixture' },
      }),
    );
    let attempts = 0;
    await page.route('**/api/auth/refresh', async route => {
      // O WebKit omite Cookie na interceptação. Consulte os cookies aplicáveis
      // à URL real do refresh e, no Chromium, valide também o cabeçalho enviado.
      const request = route.request();
      const cookies = await page.context().cookies(request.url());
      const hasCookie = cookies.some(
        c => c.httpOnly && c.name === 'refresh_token' && c.value === 'fixture',
      );
      const sent = browserName === 'webkit'
        || (await request.headerValue('cookie'))?.includes('refresh_token=fixture');
      if (!hasCookie || !sent) return route.fulfill({ status: 401 });
      if (++attempts === 1) return route.fulfill({ status: 503 });
      return route.fulfill({ json: { user, accessToken: 'renewed-fixture' } });
    });

    await page.goto('/login');
    const switching = page.waitForRequest('**/api/auth/switch-account');
    await page.getByRole('button', { name: /ana@example\.test/ }).click();
    expect((await switching).postDataJSON()).toEqual({ userId: account.id });
    const nav = page.getByRole('navigation', { name: /Navegação (compacta )?do painel/ });
    await expect(nav).toBeVisible({ timeout: 15_000 });

    await page.evaluate(() => {
      localStorage.removeItem('barber_user');
      localStorage.removeItem('barber_remember_me');
      sessionStorage.removeItem('barber_user_session');
    });
    await page.reload();
    await expect(nav).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/app\//);
    expect(attempts).toBe(2);
  });

  test('401 pede nova autenticação com o e-mail preenchido e a senha vazia', async ({ page }) => {
    await page.route('**/api/auth/switch-account', route =>
      route.fulfill({ status: 401, json: { message: 'Conta não encontrada' } }),
    );
    await page.goto('/login');
    await page.getByRole('button', { name: /ana@example\.test/ }).click();
    await expect(page.getByRole('status').filter({ hasText: /confirmar seu acesso/i })).toBeVisible();
    await expect(page.getByPlaceholder('seu@email.com')).toHaveValue(account.email);
    const password = page.getByLabel('Senha', { exact: true });
    await expect(password).toHaveValue('');
    await expect(password).toBeFocused();
    await expect(page.getByText(/Conta não encontrada|Este acesso salvo expirou/i)).toHaveCount(0);
    await page.reload();
    await expect(page.getByPlaceholder('seu@email.com')).toBeVisible();
    await expect(page.getByText('Acessos recentes')).toHaveCount(0);
  });
});
