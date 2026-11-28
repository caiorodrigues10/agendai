import type { FeedPost } from '../../types';

/**
 * Texto público do post.
 *
 * Espelho **somente leitura** da regra do backend
 * (`backend/src/modules/feed/publicPostText.ts`): as colunas legadas
 * (`title`/`ctaText`) guardam o que o dono digitou; quando estão vazias — posts
 * novos salvos pelo editor Design v3, que grava o texto em `designContent` —
 * a leitura pública usa o conteúdo canônico (`designContent.headline` /
 * `designContent.cta`).
 *
 * Nenhum texto é inventado: quando não existe título real, o chamador decide
 * o que fazer (o perfil não mostra um título sintético).
 */

export interface PublicPostText {
  title?: string;
  ctaText?: string;
}

type PublicPostTextSource = Pick<FeedPost, 'title' | 'ctaText' | 'designContent'>;

function firstNonEmpty(...values: (string | null | undefined)[]): string | undefined {
  for (const value of values) {
    if (typeof value !== 'string') continue;
    const normalized = value.trim();
    if (normalized) return normalized;
  }
  return undefined;
}

function designText(
  designContent: FeedPost['designContent'],
  field: 'headline' | 'cta',
): string | undefined {
  if (typeof designContent !== 'object' || designContent === null) return undefined;
  const value = (designContent as Record<string, unknown>)[field];
  return typeof value === 'string' ? value : undefined;
}

/** Título e CTA públicos, com o fallback do Design v3 quando a coluna está vazia. */
export function resolvePublicPostText(post: PublicPostTextSource): PublicPostText {
  return {
    title: firstNonEmpty(post.title, designText(post.designContent, 'headline')),
    ctaText: firstNonEmpty(post.ctaText, designText(post.designContent, 'cta')),
  };
}

/** Título público do post (o que o feed e o perfil devem mostrar). */
export function publicPostTitle(post: PublicPostTextSource): string | undefined {
  return resolvePublicPostText(post).title;
}

/** CTA público do post (o rótulo do botão de ação). */
export function publicPostCta(post: PublicPostTextSource): string | undefined {
  return resolvePublicPostText(post).ctaText;
}
