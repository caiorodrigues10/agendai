import React, { useContext, useEffect, useReducer, useState } from 'react';
import { LuLoaderCircle as Loader2 } from 'react-icons/lu';
import { type PostMedia } from '../../infra/postsApi';
import type { FeedPost } from '../../types';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { BarbershopContext } from '../../contexts/BarbershopContext';
import { DesignEditor } from './design/DesignEditor';
import { createDesignState, designReducer } from './designReducer';
import { EditorDialog } from './EditorDialog';
import { EditorFooter, EditorHeader } from './editor/EditorShell';
import { MediaPickerOverlay } from './MediaPickerOverlay';
import { ObjectivePickerDialog } from './ObjectivePickerDialog';
import { useRestoredDraft, usePersistDraft } from './usePostDraft';
import { usePostFields } from './usePostFields';
import { useMediaUpload } from './useMediaUpload';
import { useMediaDelete } from './useMediaDelete';
import { useMediaReconcile } from './useMediaReconcile';
import { useDesignCatalog } from './useDesignCatalog';
import { usePostSave } from './usePostSave';
import {
  draftStorageKey,
  editorTitle,
  needsObjectivePick,
  pickSavedDesign,
  readShopContext,
} from './postEditorShared';

// ─── Props ────────────────────────────────────────────────────

export interface PostEditorProps {
  post: FeedPost | null;
  barbershopId: string;
  userId: string;
  mediaLibrary: PostMedia[];
  onClose: () => void;
  onSaved: (status: 'draft' | 'published') => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
  onMediaUploaded: (m: PostMedia) => void;
  mediaLoading?: boolean;
  mediaError?: boolean;
  onRetryMedia?: () => void;
  onMediaRemoved?: (id: string) => void;
}

// ─── Componente ────────────────────────────────────────────────

/**
 * Editor de publicação exclusivo do Design v3.
 *
 * O catálogo e a prévia usam exclusivamente os contratos Design v3. Post
 * antigo é semeado pelo `designContent` normalizado devolvido pelo backend e
 * pode trocar de estilo sem perder conteúdo. Falhas de rede, 5xx e 404 são
 * recuperáveis por retry e preservam o rascunho.
 */
export const PostEditor: React.FC<PostEditorProps> = ({
  post,
  barbershopId,
  userId,
  mediaLibrary,
  onClose,
  onSaved,
  showToast,
  onMediaUploaded,
  mediaLoading = false,
  mediaError = false,
  onRetryMedia,
  onMediaRemoved,
}) => {
  const isEditing = !!post;
  const storageKey = draftStorageKey(post);

  // Restaura o rascunho local ANTES do primeiro render dos estados, para que o
  // efeito de persistência nunca sobrescreva o rascunho salvo com valores vazios.
  const draft = useRestoredDraft({ userId, barbershopId, isEditing });

  const [designState, dispatchDesign] = useReducer(designReducer, post, currentPost =>
    createDesignState({
      designKey: currentPost?.designKey ?? draft?.designKey,
      designVersion: currentPost?.designVersion ?? draft?.designVersion,
      designContent: currentPost?.designContent ?? draft?.designContent,
      designOverrides: currentPost?.designOverrides ?? draft?.designOverrides,
    }),
  );
  const { designKey: savedDesignKey, designVersion: savedDesignVersion } =
    pickSavedDesign(post, draft);

  const [showMediaPicker, setShowMediaPicker] = useState(false);

  // Contexto cru (não o useBarbershop): o editor sobe fora do provider nos
  // testes/Storybook — aqui falta de serviços só esconde o botão de importar.
  const shopContext = useContext(BarbershopContext);
  const { services: shopServices } = readShopContext(shopContext);

  const fields = usePostFields({ draft, post });
  const {
    objectiveId, format, formatTouched, postMode, type, content, primaryMediaId,
    updateFormat, clearPrimaryMedia, pickObjective, setContent, setPrimaryMediaId,
  } = fields;

  const {
    designCatalog, designCatalogError, designCatalogLoading, retryDesignCatalog,
  } = useDesignCatalog({
    barbershopId,
    savedDesignKey,
    savedDesignVersion,
    dispatchDesign,
  });

  useMediaReconcile({
    mediaLibrary,
    mediaLoading,
    mediaError,
    primaryMediaId,
    clearPrimaryMedia,
    showToast,
  });

  const { deleteTarget, setDeleteTarget, deletingMedia, handleDeleteMedia } = useMediaDelete({
    primaryMediaId,
    designState,
    clearBackground: () => dispatchDesign({ type: 'set-background', background: undefined }),
    setPrimaryMediaId,
    onMediaRemoved,
    showToast,
  });

  const { uploadingPhoto, uploadProgress, handleUpload } = useMediaUpload({
    barbershopId,
    target: showMediaPicker ? 'primary' : null,
    onUploaded: onMediaUploaded,
    onSelectPrimary: setPrimaryMediaId,
    onClosePicker: () => setShowMediaPicker(false),
    showToast,
  });
  const mediaBusy = uploadingPhoto;

  const { submitting, handleSave } = usePostSave({
    barbershopId,
    post,
    isEditing,
    userId,
    storageKey,
    mediaBusy,
    designState,
    primaryMediaId,
    content,
    postMode,
    format,
    type,
    onSaved,
    showToast,
  });

  usePersistDraft({
    userId,
    barbershopId,
    storageKey,
    isEditing,
    fields: {
      objectiveId,
      format,
      formatTouched,
      postMode,
      type,
      content,
      primaryMediaId,
    },
    design: {
      designKey: designState.designKey,
      designVersion: designState.designVersion,
      designContent: designState.designContent,
      designOverrides: designState.designOverrides,
    },
  });

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || submitting || mediaBusy) return;
      event.preventDefault();
      if (showMediaPicker) setShowMediaPicker(false);
      else onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose, showMediaPicker, submitting, mediaBusy]);

  if (needsObjectivePick(objectiveId, isEditing)) {
    return <ObjectivePickerDialog onClose={onClose} onPick={pickObjective} />;
  }

  const editorReady = Boolean(
    designCatalog && designState.designKey && designState.designVersion,
  );

  return (
    <EditorDialog>
      <div className="flex h-full w-full max-w-5xl flex-col overflow-hidden bg-surface sm:h-auto sm:max-h-[92dvh] sm:rounded-2xl sm:border sm:border-border">
        <EditorHeader
          title={editorTitle(isEditing)}
          onClose={onClose}
          disabled={submitting || mediaBusy}
        />

        <div className="flex-1 overflow-y-auto">
          {designCatalog ? (
            <DesignEditor
              barbershopId={barbershopId}
              catalog={designCatalog}
              state={designState}
              dispatch={dispatchDesign}
              format={format}
              onFormatChange={updateFormat}
              shopServices={shopServices}
              mediaLibrary={mediaLibrary}
              primaryMediaId={primaryMediaId}
              onPrimaryMediaChange={setPrimaryMediaId}
              onPrimaryMediaPick={() => setShowMediaPicker(true)}
              caption={content}
              onCaptionChange={setContent}
            />
          ) : designCatalogError ? (
            <div role="alert" className="flex flex-col items-center justify-center gap-3 p-10 text-center">
              <p className="text-sm font-semibold text-text-secondary">{designCatalogError}</p>
              <Button variant="secondary" size="sm" onClick={retryDesignCatalog}>
                Tentar novamente
              </Button>
            </div>
          ) : designCatalogLoading ? (
            <div role="status" className="flex flex-col items-center justify-center gap-3 p-10 text-center">
              <span className="flex items-center justify-center gap-2 text-sm text-text-muted">
                <Loader2 size={16} className="animate-spin" aria-hidden /> Carregando estilos…
              </span>
            </div>
          ) : null}
        </div>

        <EditorFooter
          submitting={submitting}
          mediaBusy={mediaBusy}
          ready={editorReady}
          onCancel={onClose}
          onSave={action => void handleSave(action)}
        />
      </div>

      {showMediaPicker && (
        <MediaPickerOverlay
          mediaLibrary={mediaLibrary}
          primaryMediaId={primaryMediaId}
          mediaLoading={mediaLoading}
          mediaError={mediaError}
          uploadingPhoto={uploadingPhoto}
          uploadProgress={uploadProgress}
          deletingMedia={deletingMedia}
          onClose={() => setShowMediaPicker(false)}
          onSelect={id => {
            setPrimaryMediaId(id);
            setShowMediaPicker(false);
          }}
          onUpload={event => void handleUpload(event)}
          onRequestDelete={setDeleteTarget}
          onRetryMedia={onRetryMedia}
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Remover foto"
        message={
          deleteTarget && deleteTarget.id === primaryMediaId
            ? 'Esta foto está no post. Ao removê-la, a foto principal ficará vazia. A foto sai da biblioteca permanentemente. Continuar?'
            : 'A foto será removida da biblioteca permanentemente. Publicações já publicadas mantêm a imagem gerada. Continuar?'
        }
        confirmLabel="Remover"
        variant="danger"
        loading={deletingMedia}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteMedia()}
      />
    </EditorDialog>
  );
};
