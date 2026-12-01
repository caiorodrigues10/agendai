import React, { useState } from 'react';
import {
  LuCamera as Camera,
  LuCloudUpload as CloudUpload,
  LuImage as ImageIcon,
  LuRefreshCw as RefreshCw,
  LuTrash2 as Trash2,
} from 'react-icons/lu';
import {
  type ReferenceImageChannel,
  type ReferenceImagesSelection,
} from '../../infra/referenceImagesApi';
import type { ReferenceImagesConfig } from '../../types';
import {
  useReferenceImageUploads,
  type ReferenceImageDraft,
} from './useReferenceImageUploads';

export interface ReferenceImageUploaderProps {
  /** Salão dono das imagens (o `public_id` também é gerado a partir dele). */
  barbershopId: string;
  /** Config resolvida pelo BACKEND (rótulo, limites, aviso de privacidade). */
  config: ReferenceImagesConfig;
  /** `PUBLIC` = cliente na agenda; `OWNER` = painel do dono/staff. */
  channel: ReferenceImageChannel;
  /** Telefone do cliente — prova alternativa de posse no vínculo. */
  phone?: string;
  /** Notifica a seleção corrente (ids já enviados + sessão de upload). */
  onSelectionChange?: (selection: ReferenceImagesSelection) => void;
}

/** Miniatura de uma imagem (upload, progresso, legenda e erro individual). */
const ReferenceImageItemView: React.FC<{
  item: ReferenceImageDraft;
  maxCaptionLength: number;
  onRemove: (localId: string) => void;
  onRetry: (localId: string) => void;
  onCaptionChange: (localId: string, caption: string) => void;
  onCaptionBlur: (localId: string, caption: string) => void;
}> = ({ item, maxCaptionLength, onRemove, onRetry, onCaptionChange, onCaptionBlur }) => (
  <li className="rounded-xl border border-border bg-surface p-3" data-testid="reference-images-item">
    <div className="flex gap-3">
      <img
        src={item.previewUrl}
        alt="Pré-visualização da imagem de referência"
        className="h-16 w-16 shrink-0 rounded-lg border border-border object-cover"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate text-xs font-bold text-text-primary">
            {item.file.name || 'Imagem'}
          </p>
          <button
            type="button"
            onClick={() => onRemove(item.localId)}
            aria-label={`Remover ${item.file.name || 'imagem'}`}
            className="shrink-0 rounded-lg border border-border p-1.5 text-text-muted transition-colors hover:border-danger/40 hover:text-danger"
            data-testid="reference-images-remove"
          >
            <Trash2 size={14} />
          </button>
        </div>

        <label className="mt-1 block">
          <span className="sr-only">Legenda da imagem</span>
          <input
            type="text"
            value={item.caption}
            maxLength={maxCaptionLength}
            placeholder="Legenda (opcional)"
            onChange={event => onCaptionChange(item.localId, event.target.value)}
            onBlur={event => onCaptionBlur(item.localId, event.target.value)}
            className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs text-text-primary outline-none focus:border-accent/50"
            data-testid="reference-images-caption"
          />
        </label>

        {item.status === 'uploading' && (
          <div
            role="progressbar"
            aria-label="Progresso do envio da imagem"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={item.progress}
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
            data-testid="reference-images-progress"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200"
              style={{ width: `${item.progress}%` }}
            />
          </div>
        )}

        {item.status === 'ready' && (
          <p className="mt-1 text-[11px] font-medium text-success">Enviada ✓</p>
        )}

        {item.status === 'error' && (
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <p
              role="alert"
              className="text-[11px] font-medium text-danger"
              data-testid="reference-images-error"
            >
              {item.error}
            </p>
            <button
              type="button"
              onClick={() => onRetry(item.localId)}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px] font-bold text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary"
              data-testid="reference-images-retry"
            >
              <RefreshCw size={12} /> Tentar de novo
            </button>
          </div>
        )}

        {item.captionError && (
          <p role="alert" className="mt-1 text-[11px] font-medium text-danger">
            {item.captionError}
          </p>
        )}
      </div>
    </div>
  </li>
);

/**
 * Bloco "Referências" do agendamento.
 *
 * Decisões:
 *  · **upload serializado** — um arquivo por vez. Isso mantém **uma única
 *    sessão de upload** (o backend valida a posse pelo `uploadSessionId`), o
 *    que é o que permite vincular as imagens ao agendamento;
 *  · **upload imediato** — a imagem sobe assim que é escolhida; o progresso é
 *    real e cada imagem tem seu próprio "tentar de novo";
 *  · **legenda editável** — depois do upload a legenda é atualizada por
 *    `PATCH` (o servidor só aceita enquanto a imagem está PENDENTE);
 *  · **nada trava o agendamento** — se o upload falhar, o cliente continua
 *    podendo agendar sem a imagem.
 */
export const ReferenceImageUploader: React.FC<ReferenceImageUploaderProps> = ({
  barbershopId,
  config,
  channel,
  phone,
  onSelectionChange,
}) => {
  const [dragging, setDragging] = useState(false);
  const {
    items,
    readyCount,
    hasRoom,
    localError,
    fileInputRef,
    cameraInputRef,
    addFiles,
    removeItem,
    retry,
    changeCaption,
    blurCaption,
  } = useReferenceImageUploads({
    barbershopId,
    config,
    channel,
    phone,
    onSelectionChange,
  });

  const acceptAttr = config.allowedMimeTypes.join(',');

  return (
    <section
      aria-labelledby="reference-images-title"
      className="space-y-3"
      data-testid="reference-images-uploader"
    >
      <div>
        <h3
          id="reference-images-title"
          className="text-lg font-bold text-text-primary flex items-center gap-2"
        >
          <ImageIcon size={18} className="text-accent" /> {config.label}
        </h3>
        <p className="text-xs text-text-muted mt-0.5">
          Opcional. Envie até {config.maxImages} imagens para o salão entender o que você quer.
        </p>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-disabled={!hasRoom}
        aria-label={
          hasRoom
            ? 'Adicionar imagens de referência (arraste ou pressione Enter)'
            : `Limite de ${config.maxImages} imagens atingido`
        }
        onClick={() => {
          if (hasRoom) fileInputRef.current?.click();
        }}
        onKeyDown={event => {
          if (!hasRoom) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={event => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          addFiles(event.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors ${
          hasRoom
            ? `cursor-pointer ${dragging ? 'border-accent bg-accent/10' : 'border-border hover:border-accent/50'}`
            : 'border-border bg-surface/50'
        }`}
        data-testid="reference-images-dropzone"
      >
        {hasRoom ? (
          <>
            <CloudUpload className="text-text-muted" size={24} />
            <p className="text-sm font-medium text-text-secondary">
              Arraste as imagens aqui ou clique para escolher
            </p>
            <p className="text-[11px] text-text-muted">
              JPEG, PNG ou WebP · até {Math.round(config.maxBytes / (1024 * 1024))} MB por imagem
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept={acceptAttr}
              multiple
              className="hidden"
              data-testid="reference-images-file-input"
              onChange={event => {
                addFiles(event.target.files);
                event.target.value = '';
              }}
            />
          </>
        ) : (
          <p className="text-xs text-text-muted" data-testid="reference-images-limit">
            Você já enviou o máximo de {config.maxImages} imagens.
          </p>
        )}
      </div>

      {hasRoom && (
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-xs font-bold text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary"
          data-testid="reference-images-camera"
        >
          <Camera size={16} /> Tirar foto
        </button>
      )}
      <input
        ref={cameraInputRef}
        type="file"
        accept={acceptAttr}
        capture="environment"
        className="hidden"
        data-testid="reference-images-camera-input"
        onChange={event => {
          addFiles(event.target.files);
          event.target.value = '';
        }}
      />

      {localError && (
        <p
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-medium text-danger"
          data-testid="reference-images-local-error"
        >
          {localError}
        </p>
      )}

      {items.length > 0 && (
        <>
          <p className="text-xs text-text-muted" data-testid="reference-images-counter">
            {readyCount} de {config.maxImages} imagens enviadas
          </p>

          <ul className="space-y-3">
            {items.map(item => (
              <ReferenceImageItemView
                key={item.localId}
                item={item}
                maxCaptionLength={config.maxCaptionLength}
                onRemove={localId => void removeItem(localId)}
                onRetry={retry}
                onCaptionChange={changeCaption}
                onCaptionBlur={blurCaption}
              />
            ))}
          </ul>
        </>
      )}

      <p className="text-[11px] text-text-muted" data-testid="reference-images-privacy">
        {config.privacyNotice}
      </p>
    </section>
  );
};
