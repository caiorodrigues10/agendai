import React, { useCallback, useEffect, useState } from 'react';
import {
  LuDownload as Download,
  LuImage as ImageIcon,
  LuLoaderCircle as LoaderCircle,
  LuTrash2 as Trash2,
  LuX as Close,
} from 'react-icons/lu';
import { referenceImagesApi, type ReferenceImageItem } from '../../infra/referenceImagesApi';
import { getErrorMessage } from '../../utils/errorMessage';

export interface AppointmentReferenceGalleryProps {
  /** Agendamento cujas imagens serão listadas. */
  appointmentId: string;
  /** Só o DONO pode remover (LGPD). */
  canDelete?: boolean;
  /** Rótulo do bloco (derivado do segmento). */
  label?: string;
  /** Avisa o pai que a lista mudou (para atualizar o contador do card). */
  onChanged?: (remaining: number) => void;
}

/**
 * Galeria de imagens de referência de um agendamento (painel do dono).
 *
 * Só é montada quando o dono abre o agendamento — assim **não há nenhuma
 * chamada de rede** para quem não abriu. Cada item traz uma URL **assinada de
 * curta duração** gerada pelo servidor (nunca uma URL pública).
 */
export const AppointmentReferenceGallery: React.FC<AppointmentReferenceGalleryProps> = ({
  appointmentId,
  canDelete = false,
  label = 'Imagens de referência',
  onChanged,
}) => {
  const [images, setImages] = useState<ReferenceImageItem[]>([]);
  // `loadedId` marca para qual agendamento a lista atual vale: enquanto não
  // bater com `appointmentId`, a galeria está carregando (evita `setState`
  // síncrono dentro do efeito).
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loading = loadedId !== appointmentId;

  useEffect(() => {
    let active = true;
    referenceImagesApi
      .list(appointmentId)
      .then(list => {
        if (!active) return;
        setImages(list);
        setError(null);
        setLoadedId(appointmentId);
        onChanged?.(list.length);
      })
      .catch(err => {
        if (!active) return;
        setError(getErrorMessage(err, 'Não foi possível carregar as imagens.'));
        setLoadedId(appointmentId);
      });
    return () => {
      active = false;
    };
    // `onChanged` não entra na dependência: a lista é recarregada só quando o
    // agendamento muda (evita refetch em cada render do pai).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointmentId]);

  const remove = useCallback(
    async (imageId: string) => {
      setDeletingId(imageId);
      setError(null);
      try {
        await referenceImagesApi.remove(appointmentId, imageId);
        setImages(prev => {
          const next = prev.filter(item => item.id !== imageId);
          onChanged?.(next.length);
          return next;
        });
        setLightboxId(current => (current === imageId ? null : current));
      } catch (err) {
        setError(getErrorMessage(err, 'Não foi possível remover a imagem.'));
      } finally {
        setDeletingId(null);
      }
    },
    [appointmentId, onChanged]
  );

  if (loading) {
    return (
      <div
        className="flex items-center gap-2 rounded-xl border border-border bg-bg p-3 text-xs text-text-muted"
        data-testid="reference-gallery-loading"
      >
        <LoaderCircle size={14} className="animate-spin motion-reduce:animate-none" />
        Carregando imagens…
      </div>
    );
  }

  if (error && images.length === 0) {
    return (
      <p
        role="alert"
        className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-medium text-danger"
        data-testid="reference-gallery-error"
      >
        {error}
      </p>
    );
  }

  if (images.length === 0) return null;

  const lightbox = images.find(item => item.id === lightboxId) ?? null;

  return (
    <div className="space-y-2" data-testid="reference-gallery">
      <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1">
        <ImageIcon size={11} /> {label} ({images.length})
      </p>

      <div className="flex flex-wrap gap-2">
        {images.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => setLightboxId(item.id)}
            aria-label={`Abrir imagem de referência${item.caption ? `: ${item.caption}` : ''}`}
            className="relative h-16 w-16 overflow-hidden rounded-lg border border-border bg-bg transition-colors hover:border-accent/60"
            data-testid="reference-gallery-thumb"
          >
            <img
              src={item.url}
              alt={item.caption || 'Imagem de referência'}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-[11px] font-medium text-danger">
          {error}
        </p>
      )}

      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Imagem de referência"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          data-testid="reference-gallery-lightbox"
        >
          {/* Botão de fundo: fecha o lightbox ao clicar fora da imagem. */}
          <button
            type="button"
            aria-label="Fechar visualização da imagem"
            onClick={() => setLightboxId(null)}
            className="absolute inset-0 cursor-default"
          />
          <div className="relative z-10 max-h-full w-full max-w-2xl overflow-auto rounded-xl border border-border bg-surface p-4">
            <button
              type="button"
              aria-label="Fechar"
              onClick={() => setLightboxId(null)}
              className="absolute right-3 top-3 rounded-lg border border-border bg-bg p-2 text-text-secondary transition-colors hover:text-text-primary"
            >
              <Close size={16} />
            </button>

            <img
              src={lightbox.url}
              alt={lightbox.caption || 'Imagem de referência'}
              className="mx-auto max-h-[70vh] w-auto rounded-lg object-contain"
            />

            {lightbox.caption && (
              <p className="mt-3 text-center text-sm text-text-secondary">{lightbox.caption}</p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <a
                href={lightbox.url}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-bg px-4 text-xs font-bold text-text-secondary transition-colors hover:text-text-primary"
                data-testid="reference-gallery-download"
              >
                <Download size={14} /> Baixar
              </a>
              {canDelete && (
                <button
                  type="button"
                  disabled={deletingId === lightbox.id}
                  onClick={() => void remove(lightbox.id)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-danger/40 bg-danger/10 px-4 text-xs font-bold text-danger transition-colors hover:bg-danger/20 disabled:opacity-50"
                  data-testid="reference-gallery-delete"
                >
                  <Trash2 size={14} />
                  {deletingId === lightbox.id ? 'Removendo…' : 'Remover'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
