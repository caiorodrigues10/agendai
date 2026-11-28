import { useState } from 'react';
import { postsApi } from '../../infra/postsApi';
import { clearDraft } from './draftStorage';
import { designContentPayload, designOverridesPayload, type DesignEditorState } from './designReducer';
import { getErrorMessage } from '../../utils/errorMessage';
import type { FeedPost, PostFormat, PostMode } from '../../types';
import type { PostType } from './objectives';

type SaveAction = 'draft' | 'publish';

/**
 * Persistência exclusiva do Design v3.
 *
 * O payload de create/update não contém `templateKey`, `paletteKey`,
 * `designOptions`, `priceSplit`, `title`, `ctaText` nem `secondaryMediaId`.
 * Posts antigos são migrados no servidor quando o dono salva pelo editor novo.
 */
async function persistPost(args: {
  isEditing: boolean;
  barbershopId: string;
  post: FeedPost | null;
  type: PostType;
  postMode: PostMode;
  content: string;
  format: PostFormat;
  primaryMediaId: string | null;
  designState: DesignEditorState;
}): Promise<string> {
  const {
    isEditing, barbershopId, post, type, postMode, content, format,
    primaryMediaId, designState,
  } = args;

  if (!designState.designKey || !designState.designVersion) {
    throw new Error('Selecione um estilo antes de salvar.');
  }

  const designPayload = {
    designKey: designState.designKey,
    designVersion: designState.designVersion,
    // Objetos vazios são enviados para que um update limpe o estado
    // anterior; dentro deles, campos vazios nunca aparecem.
    designOverrides: designOverridesPayload(designState) ?? {},
    designContent: designContentPayload(designState) ?? {},
  };

  if (isEditing) {
    const targetId = post?.id;
    if (!targetId) throw new Error('Post não encontrado.');
    await postsApi.update(targetId, {
      content,
      postMode,
      format,
      primaryMediaId,
      ...designPayload,
    });
    return targetId;
  }

  const created = await postsApi.create({
    barbershopId,
    type,
    postMode,
    content: content.trim() ? content : undefined,
    format,
    primaryMediaId,
    status: 'draft',
    ...designPayload,
  });
  return created.id;
}

/** Salvamento/publicação do post pelo Design v3. */
export function usePostSave(args: {
  barbershopId: string;
  post: FeedPost | null;
  isEditing: boolean;
  userId: string;
  storageKey: string;
  mediaBusy: boolean;
  designState: DesignEditorState;
  primaryMediaId: string | null;
  content: string;
  postMode: PostMode;
  format: PostFormat;
  type: PostType;
  onSaved: (status: 'draft' | 'published') => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const {
    barbershopId, post, isEditing, userId, storageKey, mediaBusy, designState,
    primaryMediaId, content, postMode, format, type, onSaved, showToast,
  } = args;

  const [submitting, setSubmitting] = useState(false);

  const handleSave = async (action: SaveAction) => {
    if (!barbershopId || submitting || mediaBusy) return;
    if (!designState.designKey || !designState.designVersion) {
      showToast('Selecione um estilo antes de salvar.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const targetId = await persistPost({
        isEditing,
        barbershopId,
        post,
        type,
        postMode,
        content,
        format,
        primaryMediaId,
        designState,
      });

      if (action === 'publish') {
        await postsApi.publish(targetId);
        clearDraft(userId, barbershopId, storageKey);
        onSaved('published');
        showToast('Post publicado no perfil.');
      } else {
        clearDraft(userId, barbershopId, storageKey);
        onSaved('draft');
        showToast('Rascunho salvo.');
      }
    } catch (err) {
      // O rascunho local NÃO é apagado em caso de erro: o usuário preserva o
      // conteúdo e pode corrigir o serviço e tentar novamente.
      showToast(getErrorMessage(err, 'Não foi possível salvar o post.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return { submitting, handleSave };
}
