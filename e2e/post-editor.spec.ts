import { expect, test, type Page } from '@playwright/test';

// This harness mounts the real editor without adding a public/dev route to the app.
// API fixtures contain no production tokens, customer data or network writes.
test.skip(process.env.POST_EDITOR_QA !== '1', 'Harness isolado: usar POST_EDITOR_QA=1 com E2E_BASE_URL apontando para Vite dev.');
// O módulo de Posts é uma feature flag (`VITE_POSTS_ENABLED`, desligada por
// padrão): o editor só existe com a flag ligada. O processo do teste e o dev
// server apontado por E2E_BASE_URL precisam estar com ela ligada.
test.skip(
  process.env.VITE_POSTS_ENABLED !== 'true',
  'Módulo de Posts desligado — rode com VITE_POSTS_ENABLED=true (no processo e no dev server).',
);

const svg = (width: number, height: number) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#16352a"/><circle cx="50%" cy="35%" r="25%" fill="#d8a74a" opacity="0.65"/></svg>`
  )}`;

const design = {
  key: 'barbershop-ouro-escuro',
  version: 1,
  layoutId: 'ouro-escuro',
  variant: {
    paletteId: 'dourado',
    fontPair: 'anton-barlow',
    motif: 'lines',
    photoTreatment: 'full',
    density: 'full',
  },
  slots: {},
  editable: {
    businessName: { maxChars: 120, canHide: true, canMove: true },
    headline: { maxChars: 200, canHide: false, canMove: true },
  },
  vocabulary: {},
  heroIcon: 'scissors',
  thumbnailUrl: svg(720, 900),
  commercialBlocks: ['services', 'price'],
};

/** Mesmo design, mas no segmento restrito: só nomes de serviço, sem preço. */
const lawFirmDesign = {
  ...design,
  key: 'law-firm-editorial',
  layoutId: 'editorial',
  thumbnailUrl: svg(720, 900),
  commercialBlocks: ['services'],
};

const catalog = {
  segment: 'BARBERSHOP',
  designs: [design],
  etag: '"e2e-catalog"',
  advertisingRestricted: false,
  icons: ['scissors'],
};

const lawFirmCatalog = {
  segment: 'LAW_FIRM',
  designs: [lawFirmDesign],
  etag: '"e2e-catalog-law"',
  advertisingRestricted: true,
  icons: ['gavel'],
};

/** Catálogo devolvido na próxima chamada a `GET /api/posts/designs`. */
let activeCatalog: unknown = catalog;
/** Payloads enviados para `POST /api/posts/designs/preview`. */
const previewPayloads: Array<Record<string, unknown>> = [];

test.beforeEach(async ({ page }) => {
  activeCatalog = catalog;
  previewPayloads.length = 0;
  page.on('pageerror', error => console.error('EDITOR QA:', error.stack));
  await page.route('**/qa/post-editor', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <html class="dark"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head>
    <body><button id="outside">Fora do editor</button><div id="root"></div>
    <script type="module">
      import '/src/index.css';
      import RefreshRuntime from '/@react-refresh';
      RefreshRuntime.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => type => type;
      window.__vite_plugin_react_preamble_installed__ = true;
      const React = (await import('/node_modules/.vite/deps/react.js')).default;
      const { createRoot } = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
      const { PostEditor } = await import('/src/features/posts/PostEditor.tsx');
      const root = createRoot(document.getElementById('root'));
      root.render(React.createElement(PostEditor, {
        post: null, barbershopId: '11111111-1111-4111-8111-111111111111', userId: 'qa-staff',
        mediaLibrary: [],
        onClose: () => root.unmount(), onSaved: () => {}, showToast: () => {}, onMediaUploaded: () => {}
      }));
    </script></body></html>` }));
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    let data: unknown = {};
    if (url.pathname.endsWith('/api/posts/designs')) {
      data = activeCatalog;
    } else if (url.pathname.endsWith('/api/posts/designs/preview')) {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      previewPayloads.push(payload);
      data = {
        imageUrl: svg(720, 1280),
        width: 540,
        warnings: [],
        suggestions: {},
      };
    }
    return route.fulfill({ json: { success: true, data } });
  });
});

/** Abre o harness e escolhe o objetivo "Divulgar serviço". */
async function openEditor(page: Page) {
  await page.goto('/qa/post-editor');
  await page.getByRole('button', { name: /Divulgar serviço/ }).click({ timeout: 10_000 });
  await page.getByRole('heading', { name: 'Conteúdo' }).waitFor({ timeout: 10_000 });
}

/** No mobile a prévia fica dentro de um `<details>` fechado. */
async function openPreviewDetails(page: Page, projectName: string) {
  if (projectName === 'mobile-chromium') {
    await page.getByText('Ver prévia do post', { exact: true }).click();
  }
}

test('Design v3 oferece estilos, formatos e prévia Story com dimensões corretas', async ({ page }, info) => {
  await openEditor(page);
  await page.getByRole('region', { name: 'Estilos do segmento' }).waitFor();
  await page.getByRole('button', { name: /Story.*9:16/ }).click();
  if (info.project.name === 'mobile-chromium') await page.getByText('Ver prévia do post', { exact: true }).click();
  const preview = page.getByAltText('Prévia do post').filter({ visible: true }).first();
  await expect(preview).toBeVisible();
  await expect(preview).toHaveAttribute('src', /data:image\/svg\+xml/);
  await expect.poll(() => preview.evaluate((img: HTMLImageElement) => img.naturalWidth / img.naturalHeight)).toBe(9 / 16);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
  await page.screenshot({ path: info.outputPath('post-editor-story.png'), fullPage: true });
});

test('editor Design v3 não oferece agendamento nem upload de vídeo', async ({ page }, info) => {
  await openEditor(page);
  // Agendamento foi removido do editor: só Rascunho e Publicar.
  await expect(page.getByRole('button', { name: 'Agendar publicação' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Agendar', exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Data e horário da publicação')).toHaveCount(0);
  // Upload de vídeo também não existe no Design v3.
  await page.getByRole('button', { name: 'Escolher foto da biblioteca' }).click();
  await expect(page.locator('input[type="file"][accept*="video"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Rascunho' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publicar' })).toBeVisible();
  // O modal ainda prende/restaura foco e rolagem.
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
  await page.screenshot({ path: info.outputPath('post-editor-sem-agendamento.png'), fullPage: true });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Escolher foto' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
});

test('barbearia sem promoção: a prévia é pedida sem bloco de promo, combo ou preço', async ({ page }, info) => {
  await openEditor(page);
  await openPreviewDetails(page, info.project.name);

  // O design do fixture não tem bloco promocional: a aba "Promoção" não existe.
  await expect(page.getByRole('button', { name: 'Promoção' })).toHaveCount(0);

  // O dono escreve só o que existe: um título.
  await page.getByLabel(/Título principal/).fill('Hoje abrimos às 09:00.');

  await expect.poll(() => previewPayloads.length, { timeout: 15_000 }).toBeGreaterThan(0);
  const payload = previewPayloads.at(-1)!;
  const data = (payload.data ?? {}) as Record<string, unknown>;

  expect(data).not.toHaveProperty('promo');
  expect(data).not.toHaveProperty('validUntil');
  expect(data.services ?? []).toEqual([]);
  expect(JSON.stringify(payload)).not.toContain('priceSplit');
  expect(JSON.stringify(payload)).not.toContain('priceItems');

  // A prévia responde e é renderizada.
  const preview = page.getByAltText('Prévia do post').filter({ visible: true }).first();
  await expect(preview).toBeVisible();
  await expect(preview).toHaveAttribute('src', /data:image\/svg\+xml/);

  await page.screenshot({ path: info.outputPath('post-editor-sem-promo.png'), fullPage: true });
});

test('LAW_FIRM: o editor não mostra preço, promoção nem validade, e a prévia não leva preço', async ({ page }, info) => {
  activeCatalog = lawFirmCatalog;
  await openEditor(page);
  await openPreviewDetails(page, info.project.name);

  // Sem aba de promoção (o servidor não devolve blocos promocionais).
  await expect(page.getByRole('button', { name: 'Promoção' })).toHaveCount(0);

  // Serviços: só o nome, sem campo de preço.
  await page.getByRole('button', { name: 'Serviços' }).click();
  await page.getByRole('button', { name: 'Adicionar serviço' }).click({ timeout: 10_000 });
  await expect(page.getByLabel('Nome do serviço 1')).toBeVisible();
  await expect(page.getByLabel('Preço do serviço 1')).toHaveCount(0);
  await expect(page.getByLabel(/Preço/)).toHaveCount(0);
  await expect(page.getByLabel(/Validade/)).toHaveCount(0);

  await page.getByLabel('Nome do serviço 1').fill('Consulta inicial');

  await expect.poll(() => previewPayloads.length, { timeout: 15_000 }).toBeGreaterThan(0);
  const payload = previewPayloads.at(-1)!;
  const data = (payload.data ?? {}) as Record<string, unknown>;

  expect(data).not.toHaveProperty('promo');
  expect(data).not.toHaveProperty('validUntil');
  const services = (data.services ?? []) as Array<Record<string, unknown>>;
  expect(services.length).toBeGreaterThan(0);
  for (const service of services) {
    expect(service.name).toBeTruthy();
    expect(service).not.toHaveProperty('price');
  }
  expect(JSON.stringify(payload)).not.toContain('priceSplit');
  expect(JSON.stringify(payload)).not.toContain('priceItems');

  await page.screenshot({ path: info.outputPath('post-editor-law-firm-sem-preco.png'), fullPage: true });
});
