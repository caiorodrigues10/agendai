import type { FeedPost, PostFormat, PostMode } from '../../types';
import type { DesignContent, DesignOverrides } from '../../infra/postsApi';
import type { BarbershopContextValue } from '../../contexts/BarbershopContext';
import type { ObjectiveId, PostType } from './objectives';

// ─── Derivações de arranque do PostEditor ──────────────────────

/** Chave do rascunho local: post novo usa a chave especial 'new'. */
export function draftStorageKey(post: FeedPost | null): string {
  return post?.id ?? 'new';
}

/** Design salvo: o post prevalece sobre o rascunho local. */
export function pickSavedDesign(post: FeedPost | null, draft: LocalDraftPayload | null) {
  return {
    designKey: post?.designKey ?? draft?.designKey,
    designVersion: post?.designVersion ?? draft?.designVersion,
  };
}

/** Título do cabeçalho do diálogo do editor. */
export function editorTitle(isEditing: boolean): string {
  return isEditing ? 'Editar post' : 'Criar post';
}

/** Sem objetivo escolhido (e sem post em edição) → seletor de objetivo. */
export function needsObjectivePick(objectiveId: ObjectiveId | null, isEditing: boolean): boolean {
  return !objectiveId && !isEditing;
}

/** Contexto do salão ausente (testes/Storybook) → lista vazia. */
export function readShopContext(ctx: BarbershopContextValue | undefined) {
  return {
    services: ctx?.services ?? [],
  };
}

/**
 * Versão 2 do rascunho local.
 *
 * A versão continua a mesma para preservar rascunhos já gravados. Campos do
 * editor legado que ainda podem existir no JSON são ignorados na leitura e
 * deixam de ser gravados; o envelope Design v3 abaixo é o conteúdo atual.
 */
export const DRAFT_VERSION = 2;

export interface LocalDraftPayload {
  version: number;
  savedAt: number;
  objectiveId: ObjectiveId | null;
  format: PostFormat;
  postMode: PostMode;
  type: PostType;
  content: string;
  primaryMediaId: string | null;
  designKey?: string;
  designVersion?: number;
  designContent?: DesignContent;
  designOverrides?: DesignOverrides;
  /** Indica que o formato foi escolhido manualmente (não apenas o default). */
  formatTouched?: boolean;
}
