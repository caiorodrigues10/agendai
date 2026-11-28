import { useCallback, useEffect, useState } from 'react';
import { clearDraft, readDraft, writeDraft } from './draftStorage';
import { DRAFT_VERSION, type LocalDraftPayload } from './postEditorShared';
import type { DesignContent, DesignOverrides } from '../../infra/postsApi';
import type { PostFormat, PostMode } from '../../types';
import type { ObjectiveId, PostType } from './objectives';

/** Campos vivos do post gravados no rascunho local. */
export interface PostDraftFields {
  objectiveId: ObjectiveId | null;
  format: PostFormat;
  formatTouched: boolean;
  postMode: PostMode;
  type: PostType;
  content: string;
  primaryMediaId: string | null;
}

/** Estado do gerador de designs preservado no rascunho local. */
export interface PostDraftDesign {
  designKey?: string;
  designVersion?: number;
  designContent?: DesignContent;
  designOverrides?: DesignOverrides;
}

/**
 * Restaura o rascunho local ANTES do primeiro render dos estados, para que o
 * efeito de persistência nunca sobrescreva o rascunho salvo com valores vazios.
 * A gravação só vale para post novo (chave 'new'): abrir edição limpa qualquer
 * órfão histórico do mesmo id.
 */
export function useRestoredDraft(args: {
  userId: string;
  barbershopId: string;
  isEditing: boolean;
}) {
  const { userId, barbershopId, isEditing } = args;

  const [initialDraft] = useState<LocalDraftPayload | null>(() =>
    isEditing ? null : readDraft<LocalDraftPayload>(userId, barbershopId, 'new', DRAFT_VERSION),
  );

  return isEditing ? null : initialDraft;
}

/** Persiste o rascunho local sempre que um campo muda. */
export function usePersistDraft(args: {
  userId: string;
  barbershopId: string;
  storageKey: string;
  isEditing: boolean;
  fields: PostDraftFields;
  design: PostDraftDesign;
}) {
  const { userId, barbershopId, storageKey, isEditing, fields, design } = args;
  const {
    objectiveId, format, formatTouched, postMode, type, content, primaryMediaId,
  } = fields;
  const { designKey, designVersion, designContent, designOverrides } = design;

  const persistDraft = useCallback(() => {
    // Só post novo: a restauração usa exclusivamente a chave 'new', então
    // gravar rascunho local sob o id de um post existente criaria entradas órfãs
    // — nunca lidas hoje, mas capazes de sobrescrever dados do servidor se alguém
    // passasse a ler. Ao abrir edição, limpa qualquer órfão histórico do mesmo id.
    if (isEditing) {
      clearDraft(userId, barbershopId, storageKey);
      return;
    }
    writeDraft<LocalDraftPayload>(userId, barbershopId, storageKey, DRAFT_VERSION, {
      objectiveId,
      format,
      formatTouched,
      postMode,
      type,
      content,
      primaryMediaId,
      designKey,
      designVersion,
      designContent,
      designOverrides,
    });
  }, [
    isEditing, userId, barbershopId, storageKey, objectiveId, format, formatTouched,
    postMode, type, content, primaryMediaId, designKey, designVersion,
    designContent, designOverrides,
  ]);

  useEffect(() => { persistDraft(); }, [persistDraft]);
}
