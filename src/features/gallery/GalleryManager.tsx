import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LuImagePlus as ImagePlus,
  LuImageOff as ImageOff,
  LuTrash2 as Trash2,
  LuPencil as Pencil,
  LuLoaderCircle as Loader2,
} from 'react-icons/lu';
import { postsApi, type PostMedia } from '../../infra/postsApi';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { getErrorMessage } from '../../utils/errorMessage';
import { formatCurrencyBRL } from '../../utils/formatters';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { CurrencyInput } from '../../components/ui/CurrencyInput';
import { Field } from '../../components/ui/Field';
import { ModalShell } from '../../components/patterns';
import { Toast } from '../../components/ui/Toast';
import { Skeleton } from '../../components/patterns/skeletons';
import { optimizeImageIfNeeded } from '../posts/optimizeImage';
import {
  POST_MEDIA_MAX_BYTES,
  mediaValidationErrorPT,
  upscaleToMinSide,
  validatePostMediaFile,
} from '../posts/postMediaValidation';

/** Limite de fotos na galeria pública (espelha `GALLERY_MAX_PHOTOS` do backend). */
const GALLERY_MAX_PHOTOS = 30;

/** Mesmo teto do `optionalText(120)` do backend. */
const TITLE_MAX = 120;

/** `URL.createObjectURL` não existe no jsdom: a prévia fica vazia em teste. */
function previewOf(file: File): string {
  try {
    return typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
      ? URL.createObjectURL(file)
      : '';
  } catch {
    return '';
  }
}

function revokePreview(draft: PhotoDraft) {
  if (draft.ownedPreview && draft.previewUrl && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(draft.previewUrl);
  }
}

/** Um arquivo escolhido + os dados opcionais informados pelo dono. */
interface PhotoDraft {
  key: string;
  /** `null` quando é edição de uma foto já enviada (só PATCH). */
  file: File | null;
  previewUrl: string;
  ownedPreview: boolean;
  /** Campo "Nome do serviço" (vazio = não informado). */
  title: string;
  /** Valor do `CurrencyInput`, em REAIS (0 = não informado). */
  priceReais: number;
}

function photoHasDetails(photo: Pick<PostMedia, 'title' | 'priceCents'>): boolean {
  return Boolean(photo.title || (photo.priceCents != null && photo.priceCents > 0));
}

interface GalleryPhotoGridProps {
  photos: PostMedia[];
  disabled?: boolean;
  onDelete: (photo: PostMedia) => void;
  onEdit: (photo: PostMedia) => void;
}

/**
 * Grade da galeria (mais recentes primeiro). Nome e preço ficam numa faixa
 * própria ABAIXO da imagem — assim ela não cobre o botão de lixeira.
 */
const GalleryPhotoGrid: React.FC<GalleryPhotoGridProps> = ({
  photos,
  disabled,
  onDelete,
  onEdit,
}) => (
  <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
    {photos.map(photo => (
      <li
        key={photo.id}
        className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-bg"
      >
        <div className="relative">
          <img
            src={photo.url}
            alt="Foto da galeria do perfil"
            loading="lazy"
            className="aspect-square w-full object-cover"
          />
          <button
            type="button"
            onClick={() => onEdit(photo)}
            disabled={disabled}
            className="absolute left-1 top-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-media-overlay/80 text-on-media transition hover:bg-media-overlay focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-40 motion-reduce:transition-none"
            aria-label={`Editar detalhes da foto${photo.title ? ` ${photo.title}` : ''}`}
          >
            <Pencil size={12} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => onDelete(photo)}
            disabled={disabled}
            className="absolute bottom-1 right-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-media-overlay/80 text-on-media transition hover:bg-media-overlay focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-40 motion-reduce:transition-none"
            aria-label="Remover foto da galeria"
          >
            <Trash2 size={12} aria-hidden />
          </button>
        </div>
        {photoHasDetails(photo) && (
          <div
            className="flex flex-col gap-0.5 border-t border-border px-2 py-1.5"
            data-testid="photo-details-strip"
          >
            {photo.title && (
              <p className="truncate text-xs font-bold text-text-primary" title={photo.title}>
                {photo.title}
              </p>
            )}
            {photo.priceCents != null && photo.priceCents > 0 && (
              <p className="text-2xs font-semibold text-text-secondary">
                {formatCurrencyBRL(photo.priceCents / 100)}
              </p>
            )}
          </div>
        )}
      </li>
    ))}
  </ul>
);

/** Estado vazio da galeria (o botão "Enviar fotos" fica no topo da tela). */
const GalleryEmptyState: React.FC = () => (
  <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border p-10 text-center">
    <ImageOff size={28} className="text-text-muted" aria-hidden />
    <p className="text-sm font-bold text-text-primary">Envie a primeira foto do seu salão</p>
    <p className="text-xs text-text-muted">
      As fotos enviadas aqui aparecem em Publicações no seu perfil.
    </p>
  </div>
);

/**
 * Área exclusiva do dono para subir as fotos da galeria do perfil. As fotos
 * marcadas com `inGallery: true` aparecem na área "Publicações" do perfil
 * público; o editor de posts pode reutilizar a mesma biblioteca de mídia.
 *
 * O envio passa por um modal: cada foto pode receber, opcionalmente, nome do
 * serviço e preço — os dois independentes (pode ter só um ou nenhum).
 */
export const GalleryManager: React.FC = () => {
  const { barbershopId } = useBarbershopFilters();
  const [photos, setPhotos] = useState<PostMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PostMedia | null>(null);
  const [deleting, setDeleting] = useState(false);
  /** Modal de envio (lista de arquivos) ou de edição (uma foto). */
  const [drafts, setDrafts] = useState<PhotoDraft[] | null>(null);
  const [editing, setEditing] = useState<PostMedia | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  /** Espelho do estado para revogar as prévias sem depender do closure. */
  const draftsRef = useRef<PhotoDraft[] | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  }, []);

  const load = useCallback(() => {
    if (!barbershopId) return Promise.resolve();
    // Só a galeria do perfil (inGallery=true), mais recentes primeiro.
    return postsApi.listMedia(barbershopId, { inGallery: true }).then(
      data => {
        setPhotos(data);
        setLoadError(false);
        setLoading(false);
      },
      () => {
        setLoadError(true);
        setLoading(false);
      }
    );
  }, [barbershopId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRetry = () => {
    setLoading(true);
    void load();
  };

  // ── Modal de envio/edição ──────────────────────────────────────────────

  const openDrafts = useCallback((next: PhotoDraft[], target: PostMedia | null) => {
    draftsRef.current = next;
    setDrafts(next);
    setEditing(target);
  }, []);

  const closeDrafts = useCallback(() => {
    if (uploading) return;
    draftsRef.current?.forEach(revokePreview);
    draftsRef.current = null;
    setDrafts(null);
    setEditing(null);
  }, [uploading]);

  const updateDraft = useCallback((key: string, patch: Partial<PhotoDraft>) => {
    const next = (draftsRef.current ?? []).map(draft =>
      draft.key === key ? { ...draft, ...patch } : draft
    );
    draftsRef.current = next;
    setDrafts(next);
  }, []);

  /** Escolha de arquivos: abre o modal com um rascunho por foto. */
  const handleFilesChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length || uploading) return;
    openDrafts(
      files.map((file, index) => ({
        key: `${Date.now()}-${index}`,
        file,
        previewUrl: previewOf(file),
        ownedPreview: true,
        title: '',
        priceReais: 0,
      })),
      null
    );
  };

  /** Edição de uma foto já enviada (mesmo modal, um item só, PATCH). */
  const handleEdit = (photo: PostMedia) => {
    if (uploading) return;
    openDrafts(
      [
        {
          key: `edit-${photo.id}`,
          file: null,
          previewUrl: photo.url,
          ownedPreview: false,
          title: photo.title ?? '',
          priceReais: photo.priceCents != null && photo.priceCents > 0 ? photo.priceCents / 100 : 0,
        },
      ],
      photo
    );
  };

  const remainingSlots = GALLERY_MAX_PHOTOS - photos.length;
  const exceedsGalleryLimit =
    !editing && Boolean(drafts?.length) && (drafts?.length ?? 0) > remainingSlots;

  const handleSubmit = async () => {
    const current = draftsRef.current;
    if (!current?.length || uploading) return;
    // Limite de 30 fotos: a seleção que não cabe é recusada ANTES de qualquer
    // requisição (o aviso já está no modal).
    if (!editing && current.length > GALLERY_MAX_PHOTOS - photos.length) return;

    if (editing) {
      const draft = current[0];
      setUploading(true);
      try {
        const updated = await postsApi.updateMedia(editing.id, {
          title: draft.title.trim() || null,
          priceCents: draft.priceReais > 0 ? Math.round(draft.priceReais * 100) : null,
        });
        setPhotos(prev => prev.map(photo => (photo.id === updated.id ? { ...photo, ...updated } : photo)));
        showToast('Detalhes da foto salvos.');
        closeDrafts();
      } catch (err) {
        showToast(getErrorMessage(err, 'Não foi possível salvar os detalhes.'), 'error');
      } finally {
        setUploading(false);
      }
      return;
    }

    if (!barbershopId) return;
    setUploading(true);
    const uploaded: PostMedia[] = [];
    const errors: string[] = [];
    try {
      for (const [index, draft] of current.entries()) {
        const file = draft.file;
        if (!file) continue;
        const label = current.length > 1 ? `${index + 1} de ${current.length}` : null;
        let candidate = file;
        if (file.size > POST_MEDIA_MAX_BYTES) {
          setProgress(label ? `Otimizando foto ${label}…` : 'Otimizando foto…');
          candidate = await optimizeImageIfNeeded(file);
        }
        setProgress(label ? `Enviando ${label}…` : 'Enviando foto…');
        candidate = await upscaleToMinSide(candidate);
        const validation = await validatePostMediaFile(candidate);
        if (validation.error) {
          const reason = mediaValidationErrorPT(validation.error, validation);
          errors.push(current.length > 1 ? `${file.name}: ${reason}` : reason);
          continue;
        }
        // Só anexa o que foi preenchido: vazio/nulo = não informado.
        const opts: { inGallery: boolean; title?: string; priceCents?: number } = {
          inGallery: true,
        };
        const title = draft.title.trim();
        if (title) opts.title = title;
        if (draft.priceReais > 0) opts.priceCents = Math.round(draft.priceReais * 100);
        try {
          const media = await postsApi.uploadMedia(barbershopId, candidate, opts);
          uploaded.push(media);
          setPhotos(prev => [media, ...prev]);
        } catch (err) {
          // Galeria cheia: o back responde 400 com a mensagem do limite.
          const reason = getErrorMessage(err, 'Não foi possível enviar a foto.');
          errors.push(current.length > 1 ? `${file.name}: ${reason}` : reason);
        }
      }
    } finally {
      setUploading(false);
      setProgress(null);
    }
    closeDrafts();
    if (uploaded.length > 0) {
      showToast(
        uploaded.length === 1
          ? 'Foto enviada para a galeria do perfil.'
          : `${uploaded.length} fotos enviadas para a galeria do perfil.`
      );
    }
    // Mensagens repetidas (ex.: galeria cheia em vários arquivos) aparecem uma vez.
    const uniqueErrors = Array.from(new Set(errors));
    if (uniqueErrors.length === 1) {
      showToast(uniqueErrors[0], 'error');
    } else if (uniqueErrors.length > 1) {
      showToast(
        uniqueErrors
          .slice(0, 3)
          .map((msg, i) => `${i + 1}) ${msg}`)
          .join(' '),
        'error'
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await postsApi.deleteMedia(deleteTarget.id);
      setPhotos(prev => prev.filter(p => p.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast('Foto removida da galeria do perfil.');
    } catch (err) {
      showToast(getErrorMessage(err, 'Não foi possível remover a foto.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="space-y-4">
      <header className="space-y-1">
        <h2 className="text-lg font-bold text-text-primary">Suas fotos</h2>
        <p className="text-xs text-text-muted">
          As fotos enviadas aqui aparecem em Publicações no seu perfil.
        </p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold text-text-secondary">
          {photos.length} de {GALLERY_MAX_PHOTOS} fotos
        </p>
        <Button
          variant="primary"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="gap-2 text-xs"
        >
          {uploading ? (
            <>
              <Loader2 size={14} className="animate-spin motion-reduce:animate-none" aria-hidden />{' '}
              {progress ?? 'Enviando…'}
            </>
          ) : (
            <>
              <ImagePlus size={14} aria-hidden /> Enviar fotos
            </>
          )}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={handleFilesChosen}
        />
      </div>

      {uploading && !drafts && (
        <p role="status" aria-live="polite" className="text-center text-xs text-text-muted">
          {progress ?? 'Enviando foto…'}
        </p>
      )}

      {loading ? (
        <div
          className="grid grid-cols-3 gap-3 sm:grid-cols-4"
          role="status"
          aria-busy="true"
          aria-label="Carregando fotos"
        >
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} variant="rounded" width="100%" height="8rem" />
          ))}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-xl border border-danger/40 bg-danger/10 p-6 text-center"
        >
          <p className="text-sm font-semibold text-danger">
            Não foi possível carregar a galeria do perfil.
          </p>
          <Button variant="secondary" size="sm" onClick={handleRetry}>
            Tentar novamente
          </Button>
        </div>
      ) : photos.length === 0 ? (
        <GalleryEmptyState />
      ) : (
        <GalleryPhotoGrid
          photos={photos}
          disabled={deleting || uploading}
          onDelete={setDeleteTarget}
          onEdit={handleEdit}
        />
      )}

      <ModalShell
        open={Boolean(drafts)}
        title={editing ? 'Editar detalhes da foto' : 'Enviar fotos'}
        titleId="gallery-photo-details-title"
        loading={uploading}
        onClose={closeDrafts}
        initialFocus="first-control"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={closeDrafts}
              disabled={uploading}
              className="flex-1"
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleSubmit()}
              disabled={uploading || exceedsGalleryLimit}
              className="flex-1 gap-2"
            >
              {uploading ? (
                <>
                  <Loader2 size={14} className="animate-spin motion-reduce:animate-none" aria-hidden />{' '}
                  Enviando…
                </>
              ) : editing ? (
                'Salvar'
              ) : (
                'Enviar'
              )}
            </Button>
          </>
        }
      >
        {exceedsGalleryLimit && (
          <p role="alert" className="mb-3 rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">
            A galeria já tem {photos.length} de {GALLERY_MAX_PHOTOS} fotos: só cabem mais{' '}
            {Math.max(remainingSlots, 0)}. As demais serão recusadas pelo servidor.
          </p>
        )}

        {uploading && (
          <p role="status" aria-live="polite" className="mb-3 text-xs text-text-secondary">
            {progress ?? 'Enviando…'}
          </p>
        )}

        <ul className="space-y-4">
          {drafts?.map(draft => (
            <li
              key={draft.key}
              className="rounded-xl border border-border bg-bg p-3"
              data-testid="photo-draft"
            >
              <div className="flex items-center gap-3">
                {draft.previewUrl ? (
                  <img
                    src={draft.previewUrl}
                    alt={`Prévia de ${draft.file?.name ?? 'foto da galeria'}`}
                    className="h-16 w-16 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <div
                    className="h-16 w-16 shrink-0 rounded-lg bg-surface-2"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-text-primary">
                    {draft.file?.name ?? 'Foto da galeria'}
                  </p>
                  <p className="text-2xs text-text-muted">
                    {editing ? 'Ajuste os dados exibidos no seu perfil.' : 'Nome e preço são opcionais.'}
                  </p>
                </div>
              </div>

              <div className="mt-3 space-y-3">
                <Field label="Nome do serviço (opcional)">
                  <input
                    type="text"
                    value={draft.title}
                    maxLength={TITLE_MAX}
                    data-autofocus={draft.key === drafts?.[0]?.key ? '' : undefined}
                    onChange={e => updateDraft(draft.key, { title: e.target.value })}
                    placeholder="Ex.: Corte + barba"
                    disabled={uploading}
                    className="w-full rounded-lg border border-input-border bg-input-bg px-4 py-3 text-sm text-text-primary placeholder:text-text-muted outline-none focus:ring-2 focus:ring-focus disabled:opacity-70 min-h-11"
                  />
                </Field>
                <Field label="Preço (opcional)">
                  <CurrencyInput
                    value={draft.priceReais}
                    onChangeValue={reais => updateDraft(draft.key, { priceReais: reais })}
                    disabled={uploading}
                    id={`photo-price-${draft.key}`}
                    className="min-h-11"
                  />
                </Field>
              </div>
            </li>
          ))}
        </ul>
      </ModalShell>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Remover foto"
        message="A foto será removida da galeria do perfil público. Continuar?"
        confirmLabel="Remover"
        variant="danger"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </section>
  );
};
