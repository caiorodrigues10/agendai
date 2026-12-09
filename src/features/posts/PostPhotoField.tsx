import { useRef, useState, type ChangeEvent } from 'react';
import { LuTrash2 } from 'react-icons/lu';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { postsApi, type PostMedia } from '../../infra/postsApi';
import { getErrorMessage } from '../../utils/errorMessage';
import type { ManualPostEditorProps } from './ManualPostEditor';
import { optimizeImageIfNeeded } from './optimizeImage';
import { mediaValidationErrorPT, POST_MEDIA_FORMAT_HINT, POST_MEDIA_MIN_SIDE, validatePostMediaFile } from './postMediaValidation';

interface PhotoProps extends Pick<ManualPostEditorProps, 'barbershopId' | 'mediaLibrary' | 'mediaLoading' | 'mediaError' | 'onMediaUploaded' | 'onMediaRemoved' | 'onRetryMedia'> {
  photoUrl?: string;
  selectedId: string | null;
  disabled: boolean;
  onChange: (id: string | null) => void;
  onBusy: (busy: boolean) => void;
}

export function PostPhotoField({
  barbershopId, photoUrl, selectedId, mediaLibrary, mediaLoading, mediaError, disabled,
  onChange, onBusy, onMediaUploaded, onMediaRemoved, onRetryMedia,
}: PhotoProps) {
  const input = useRef<HTMLInputElement>(null);
  const [showLibrary, setShowLibrary] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PostMedia | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || disabled) return;
    setError('');
    setUploading(true);
    onBusy(true);
    try {
      const candidate = await optimizeImageIfNeeded(file);
      const result = await validatePostMediaFile(candidate);
      if (result.error) {
        setError(mediaValidationErrorPT(result.error, result));
        return;
      }
      const media = await postsApi.uploadMedia(barbershopId, candidate);
      onMediaUploaded(media);
      onChange(media.id);
      setShowLibrary(false);
    } catch (cause) {
      setError(getErrorMessage(cause, 'Não foi possível enviar a foto.'));
    } finally {
      setUploading(false);
      onBusy(false);
    }
  };

  const deletePhoto = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    onBusy(true);
    setError('');
    try {
      await postsApi.deleteMedia(deleteTarget.id);
      if (deleteTarget.id === selectedId) onChange(null);
      onMediaRemoved?.(deleteTarget.id);
    } catch (cause) {
      setError(getErrorMessage(cause, 'Não foi possível excluir a foto.'));
    } finally {
      setDeleteTarget(null);
      setDeleting(false);
      onBusy(false);
    }
  };

  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="mb-1 text-sm font-medium text-text-secondary">Foto (opcional)</legend>
      {photoUrl && <img src={photoUrl} alt="Foto do post" className="max-h-48 max-w-full rounded-lg object-contain" />}
      {selectedId && !photoUrl && !mediaLoading && !mediaError && <p role="status" className="text-sm text-text-secondary">
        A foto selecionada saiu da biblioteca. Escolha outra foto ou remova-a do post.
      </p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => input.current?.click()} disabled={disabled} loading={uploading}>
          {uploading ? 'Enviando foto…' : 'Enviar foto'}
        </Button>
        <Button size="sm" variant="secondary" aria-expanded={showLibrary} disabled={disabled}
          onClick={() => setShowLibrary(!showLibrary)}>Biblioteca de fotos</Button>
        {(selectedId || photoUrl) && <Button size="sm" variant="ghost" disabled={disabled}
          onClick={() => onChange(null)}>Remover do post</Button>}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Arquivo de foto" hidden onChange={upload} />
      </div>
      <p className="text-xs text-text-secondary">{POST_MEDIA_FORMAT_HINT}, com pelo menos {POST_MEDIA_MIN_SIDE} px em cada lado.</p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {showLibrary && <div className="rounded-xl border border-border p-3">
        {mediaLoading ? <p role="status" className="text-sm text-text-secondary">Carregando fotos…</p>
          : mediaError ? <div role="alert" className="space-y-2 text-sm text-danger">
            <p>Não foi possível carregar a biblioteca.</p>
            {onRetryMedia && <Button size="sm" variant="secondary" onClick={onRetryMedia}>Tentar novamente</Button>}
          </div>
          : mediaLibrary.length === 0 ? <p className="text-sm text-text-secondary">Nenhuma foto na biblioteca.</p>
          : <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {mediaLibrary.map((media, index) => (
              <li key={media.id} className="space-y-1">
                <button type="button" aria-label={`Selecionar foto ${index + 1}`} aria-pressed={media.id === selectedId}
                  disabled={disabled} onClick={() => { onChange(media.id); setError(''); setShowLibrary(false); }}
                  className="block w-full overflow-hidden rounded-lg border border-border aria-pressed:ring-2 aria-pressed:ring-accent focus-visible:ring-2 focus-visible:ring-focus">
                  <img src={media.url} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                </button>
                {onMediaRemoved && <Button variant="ghost" size="sm" aria-label={`Excluir foto ${index + 1} da biblioteca`}
                  disabled={disabled} onClick={() => setDeleteTarget(media)}><LuTrash2 size={16} aria-hidden /> Excluir</Button>}
              </li>
            ))}
          </ul>}
      </div>}
      <ConfirmDialog open={!!deleteTarget} title="Excluir foto da biblioteca?" message="A foto será excluída permanentemente."
        variant="danger" confirmLabel="Excluir" loading={deleting} onCancel={() => setDeleteTarget(null)} onConfirm={deletePhoto} />
    </fieldset>
  );
}
