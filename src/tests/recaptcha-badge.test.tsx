/// <reference types="vitest/globals" />
/**
 * Selo do reCAPTCHA v3 — comportamento estável em TODAS as telas.
 *
 * O selo "pulava" (aparecia no canto inferior direito, expandia no hover e
 * sumia/reabria) porque `body.recaptcha-visible` reabria o `.grecaptcha-badge`
 * só na página de login, enquanto o Google injeta/removia o container.
 *
 * Contrato agora:
 * - `.grecaptcha-badge` fica escondido incondicionalmente (CSS com `!important`,
 *   vencendo o style inline do Google) — sem `pointer-events`, sem hover;
 * - nenhuma classe liga/desliga o selo (varredura por `src/`);
 * - a atribuição exigida pelos termos do Google fica no `RecaptchaNotice`
 *   abaixo dos botões que geram o token.
 *
 * O script e a geração do token NÃO mudam (cobertos por recaptcha-safari.test.ts
 * e LoginPage.lcp.test.tsx).
 */
import fs from 'node:fs';
import path from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { RecaptchaNotice } from '../components/patterns/RecaptchaNotice';

const SRC = path.resolve(process.cwd(), 'src');
const read = (rel: string) => fs.readFileSync(path.join(SRC, rel), 'utf8');

/** Montado dinâmico para não casar com este próprio arquivo de teste. */
const STALE_CLASS = ['recaptcha', 'visible'].join('-');

/** Remove comentários para varrer só o que é código de verdade. */
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

const isTestFile = (file: string) => /\.(test|spec)\.tsx?$/.test(file) || /\.stories\.tsx?$/.test(file);

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx|css)$/.test(entry.name) ? [full] : [];
  });
}

describe('selo do reCAPTCHA — escondido em todas as telas', () => {
  it('vendors.css esconde .grecaptcha-badge incondicionalmente (sem exceção por página)', () => {
    const css = read('styles/vendors.css');
    const regras = [...css.matchAll(/\.grecaptcha-badge[^{]*\{[^}]*\}/g)].map(m => m[0]);
    expect(regras).toHaveLength(1); // só a regra base — nenhuma a reabre
    expect(regras[0]).toContain('visibility: hidden !important');
    expect(regras[0]).toContain('opacity: 0 !important');
    expect(regras[0]).toContain('pointer-events: none !important');
    expect(stripComments(css)).not.toContain(`.${STALE_CLASS}`);
  });

  it('nenhum código de produção em src/ reativa a classe antiga nem reabre o selo', () => {
    const offenders = sourceFiles(SRC)
      .filter(file => !isTestFile(file))
      .filter(file => stripComments(fs.readFileSync(file, 'utf8')).includes(STALE_CLASS))
      .map(file => path.relative(SRC, file));
    expect(offenders).toEqual([]);
  });
});

describe('RecaptchaNotice — atribuição exigida pelos termos do Google', () => {
  it('mostra o texto com os links oficiais abrindo em nova aba', () => {
    render(<RecaptchaNotice />);

    const notice = screen.getByText(/este site é protegido pelo reCAPTCHA/i);
    expect(notice).toHaveTextContent(/se aplicam a/i);
    expect(notice).toHaveTextContent(/do Google\./);

    const privacy = within(notice).getByRole('link', { name: /política de privacidade/i });
    expect(privacy).toHaveAttribute('href', 'https://policies.google.com/privacy');
    expect(privacy).toHaveAttribute('target', '_blank');
    expect(privacy).toHaveAttribute('rel', 'noopener');

    const terms = within(notice).getByRole('link', { name: /termos de serviço/i });
    expect(terms).toHaveAttribute('href', 'https://policies.google.com/terms');
    expect(terms).toHaveAttribute('target', '_blank');
    expect(terms).toHaveAttribute('rel', 'noopener');
  });

  it('aceita className extra sem perder as classes base', () => {
    render(<RecaptchaNotice className="mt-4" />);
    const notice = screen.getByText(/este site é protegido pelo reCAPTCHA/i);
    expect(notice.className).toContain('mt-4');
    expect(notice.className).toContain('text-text-muted');
  });
});
