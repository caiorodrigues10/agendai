import { useCallback, useState } from 'react';
import { OBJECTIVES, type ObjectiveId, type PostType } from './objectives';
import type { LocalDraftPayload } from './postEditorShared';
import type { FeedPost, PostFormat, PostMode } from '../../types';

/**
 * Campos vivos do Design v3.
 *
 * O formato começa em 4:5 e uma escolha manual passa a prevalecer sobre esse
 * default. `objectiveId`, `postMode`, `type`, legenda e foto principal são
 * preservados no rascunho local.
 */
export function usePostFields(args: {
  draft: LocalDraftPayload | null;
  post: FeedPost | null;
}) {
  const { draft, post } = args;

  const [objectiveId, setObjectiveId] = useState<ObjectiveId | null>(draft?.objectiveId ?? null);
  const [format, setFormat] = useState<PostFormat>(draft?.format ?? post?.format ?? 'portrait');
  const [formatTouched, setFormatTouched] = useState(
    draft?.formatTouched ?? Boolean(post?.format),
  );
  const postMode: PostMode = draft?.postMode ?? post?.postMode ?? 'both';
  const [type, setType] = useState<PostType>(draft?.type ?? post?.type ?? 'haircut');
  const [content, setContent] = useState(draft?.content ?? post?.content ?? '');
  const [primaryMediaId, setPrimaryMediaId] = useState<string | null>(
    draft?.primaryMediaId ?? post?.primaryMediaId ?? null,
  );

  const updateFormat = useCallback((nextFormat: PostFormat) => {
    setFormat(nextFormat);
    setFormatTouched(true);
  }, []);

  const clearPrimaryMedia = useCallback(() => setPrimaryMediaId(null), []);

  const pickObjective = useCallback((id: ObjectiveId) => {
    const objective = OBJECTIVES.find(item => item.id === id);
    if (!objective) return;
    setObjectiveId(id);
    setType(objective.type);
  }, []);

  return {
    objectiveId,
    format,
    formatTouched,
    postMode,
    type,
    content,
    primaryMediaId,
    updateFormat,
    clearPrimaryMedia,
    pickObjective,
    setContent,
    setPrimaryMediaId,
  };
}
