import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ehPaginaRosa, htmlRosa, paginasRosa } from './seoRosa';

describe('SEO com a logo rosa', () => {
  it('vale para as páginas de beleza e não para as demais', () => {
    expect(ehPaginaRosa('/beleza')).toBe(true);
    expect(ehPaginaRosa('/sistema-para-manicure')).toBe(true);
    expect(ehPaginaRosa('/')).toBe(false);
    expect(ehPaginaRosa('/sistema-para-barbearia')).toBe(false);
    expect(paginasRosa()).toHaveLength(8);
  });

  it('gera o HTML sem nenhum ícone verde', () => {
    const html = htmlRosa(readFileSync('index.html', 'utf8'), paginasRosa()[0], 'https://agendaja.dev.br');
    expect(html).toContain('content="https://agendaja.dev.br/og-rosa.png"');
    expect(html).toContain('href="/favicon-rosa.png"');
    expect(html).not.toContain('href="/favicon.png"');
    expect(html).not.toContain('pwa-192x192');
  });
});
