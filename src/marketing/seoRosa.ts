import { BRAND_NAME } from '../config/brand';
import { COMMERCIAL_PAGES } from './commercialPages';

/** Páginas de cabeleireiro, manicure e salão: no SEO elas usam a logo rosa. */
const COMERCIAIS_ROSA = [
  '/software-para-salao-de-beleza',
  '/sistema-para-salao-de-beleza',
  '/sistema-para-manicure',
  '/sistema-para-lash-designer',
  '/app-para-agendamento-de-salao',
  '/crm-para-salao-de-beleza',
  '/controle-financeiro-para-salao',
];

export const OG_ROSA = '/og-rosa.png';
export const ICONE_ROSA = '/favicon-rosa.png';

export const ehPaginaRosa = (path: string) => path === '/beleza' || COMERCIAIS_ROSA.includes(path);

export const paginasRosa = () => [
  {
    path: '/beleza',
    title: `${BRAND_NAME} para cabeleireiros, manicures e pedicures`,
    description: 'Agenda online, fila digital, WhatsApp e financeiro para cabeleireiros, manicures e pedicures.',
  },
  ...COMMERCIAL_PAGES.filter((p) => COMERCIAIS_ROSA.includes(p.path)).map((p) => ({
    path: p.path,
    title: p.metaTitle,
    description: p.metaDescription,
  })),
];

const escapar = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * HTML próprio da página: o WhatsApp e outros robôs não rodam JavaScript,
 * então a logo rosa precisa estar no arquivo servido.
 */
export function htmlRosa(
  base: string,
  pagina: { path: string; title: string; description: string },
  site: string,
) {
  const url = `${site}${pagina.path}`;
  const imagem = `${site}${OG_ROSA}`;
  const titulo = escapar(pagina.title);
  const descricao = escapar(pagina.description);
  const metas = [
    `<link rel="canonical" href="${url}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${titulo}" />`,
    `<meta property="og:description" content="${descricao}" />`,
    `<meta property="og:image" content="${imagem}" />`,
    '<meta name="twitter:card" content="summary" />',
    `<meta name="twitter:image" content="${imagem}" />`,
  ].join('\n    ');

  return base
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${titulo}</title>`)
    .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${descricao}" />`)
    .replace(/<link rel="(icon|apple-touch-icon)"[^>]*>/g, (_t, rel: string) =>
      `<link rel="${rel}" href="${rel === 'icon' ? ICONE_ROSA : OG_ROSA}" />`)
    .replace('</head>', () => `  ${metas}\n  </head>`);
}
