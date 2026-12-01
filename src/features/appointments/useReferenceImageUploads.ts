import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  referenceImagesApi,
  type ReferenceImageChannel,
  type ReferenceImagesSelection,
} from '../../infra/referenceImagesApi';
import { getErrorMessage } from '../../utils/errorMessage';
import type { ReferenceImagesConfig } from '../../types';

export type ReferenceImageDraftStatus = 'uploading' | 'ready' | 'error';

/**
 * Rascunho local de uma imagem de referência.
 *
 * O id do servidor só existe **depois** do upload — por isso o `localId`
 * (chave da fila/miniatura) vive separado de `serverId`.
 */
export interface ReferenceImageDraft {
  localId: string;
  file: File;
  previewUrl: string;
  caption: string;
  status: ReferenceImageDraftStatus;
  progress: number;
  error?: string;
  captionError?: string;
  /** Id do servidor (após o upload). */
  serverId?: string;
  uploadToken?: string;
  /** Legenda que já foi gravada no servidor. */
  sentCaption?: string | null;
}

const HEIC_EXTENSIONS = /\.(heic|heif)$/i;

/** HEIC é recusado com mensagem clara (não há conversão no pipeline). */
export function isHeicFile(file: File): boolean {
  return file.type === 'image/heic' || file.type === 'image/heif' || HEIC_EXTENSIONS.test(file.name);
}

/** Validação instantânea (o servidor valida de novo — esta é só a UX). */
export function validateReferenceImage(file: File, config: ReferenceImagesConfig): string | null {
  if (isHeicFile(file)) {
    return 'Formato não suportado. Envie a imagem em JPEG, PNG ou WebP (HEIC não é aceito).';
  }
  if (file.type && !config.allowedMimeTypes.includes(file.type)) {
    return 'Formato não suportado. Envie a imagem em JPEG, PNG ou WebP.';
  }
  if (file.size > config.maxBytes) {
    return `A imagem passa de ${Math.round(config.maxBytes / (1024 * 1024))} MB. Envie uma imagem menor.`;
  }
  return null;
}

/**
 * Filtra os arquivos escolhidos: valida o formato/tamanho e respeita o
 * limite de imagens. Devolve os rascunhos aceitos e o erro (se houver).
 */
function buildAcceptedDrafts(
  files: File[],
  config: ReferenceImagesConfig,
  remaining: number
): { accepted: ReferenceImageDraft[]; error: string | null } {
  const accepted: ReferenceImageDraft[] = [];
  let error: string | null = null;
  for (const file of files) {
    if (accepted.length >= remaining) break;
    const invalid = validateReferenceImage(file, config);
    if (invalid) {
      error = invalid;
      continue;
    }
    accepted.push({
      localId: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      caption: '',
      status: 'uploading',
      progress: 0,
    });
  }
  return { accepted, error };
}

interface UseReferenceImageCaptionsParams {
  barbershopId: string;
  /** Fonte da verdade dos rascunhos (atualizada a cada render). */
  itemsRef: React.RefObject<ReferenceImageDraft[]>;
  patchItem: (localId: string, patch: Partial<ReferenceImageDraft>) => void;
}

/**
 * Legenda por imagem (debounce + `PATCH`).
 *
 * A legenda é enviada ao backend **depois** do upload (o upload é imediato,
 * mas a imagem só pode ser editada enquanto está PENDENTE).
 */
function useReferenceImageCaptions({
  barbershopId,
  itemsRef,
  patchItem,
}: UseReferenceImageCaptionsParams) {
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const syncCaption = useCallback(
    async (localId: string, caption: string) => {
      const draft = itemsRef.current.find(item => item.localId === localId);
      if (!draft?.serverId || !draft.uploadToken) return;
      const normalized = caption.trim() || null;
      if ((draft.sentCaption ?? null) === normalized) return;
      patchItem(localId, { captionError: undefined });
      try {
        await referenceImagesApi.updatePendingCaption(
          barbershopId,
          draft.serverId,
          draft.uploadToken,
          normalized
        );
        patchItem(localId, { sentCaption: normalized });
      } catch (err) {
        patchItem(localId, {
          captionError: getErrorMessage(err, 'Não foi possível atualizar a legenda.'),
        });
      }
    },
    [barbershopId, itemsRef, patchItem]
  );

  const changeCaption = useCallback(
    (localId: string, caption: string) => {
      patchItem(localId, { caption });
      const timers = timersRef.current;
      if (timers[localId]) clearTimeout(timers[localId]);
      timers[localId] = setTimeout(() => {
        delete timers[localId];
        void syncCaption(localId, caption);
      }, 600);
    },
    [patchItem, syncCaption]
  );

  const blurCaption = useCallback(
    (localId: string, caption: string) => {
      const timers = timersRef.current;
      if (timers[localId]) {
        clearTimeout(timers[localId]);
        delete timers[localId];
      }
      void syncCaption(localId, caption);
    },
    [syncCaption]
  );

  useEffect(
    () => () => {
      Object.values(timersRef.current).forEach(timer => clearTimeout(timer));
    },
    []
  );

  return { changeCaption, blurCaption };
}

export interface UseReferenceImageUploadsParams {
  barbershopId: string;
  config: ReferenceImagesConfig;
  channel: ReferenceImageChannel;
  phone?: string;
  onSelectionChange?: (selection: ReferenceImagesSelection) => void;
}

export interface UseReferenceImageUploadsResult {
  items: ReferenceImageDraft[];
  readyCount: number;
  hasRoom: boolean;
  localError: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  cameraInputRef: React.RefObject<HTMLInputElement | null>;
  addFiles: (fileList: FileList | File[] | null) => void;
  removeItem: (localId: string) => void;
  retry: (localId: string) => void;
  changeCaption: (localId: string, caption: string) => void;
  blurCaption: (localId: string, caption: string) => void;
}

/**
 * Fila de upload das imagens de referência.
 *
 * Decisões:
 *  · **upload serializado** — um arquivo por vez. Isso mantém **uma única
 *    sessão de upload** (o backend valida a posse pelo `uploadSessionId`), o
 *    que é o que permite vincular as imagens ao agendamento;
 *  · **upload imediato** — a imagem sobe assim que é escolhida; o progresso é
 *    real e cada imagem tem seu próprio "tentar de novo";
 *  · **nada trava o agendamento** — se o upload falhar, o cliente continua
 *    podendo agendar sem a imagem.
 */
export function useReferenceImageUploads({
  barbershopId,
  config,
  channel,
  phone,
  onSelectionChange,
}: UseReferenceImageUploadsParams): UseReferenceImageUploadsResult {
  const [items, setItems] = useState<ReferenceImageDraft[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);

  const itemsRef = useRef<ReferenceImageDraft[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const sessionRef = useRef<{ uploadSessionId: string; uploadToken: string } | null>(null);
  const queueRef = useRef<{ localId: string; file: File; caption: string }[]>([]);
  const processingRef = useRef(false);
  const notifyRef = useRef(onSelectionChange);

  // A ref é a fonte da verdade para os callbacks assíncronos (fila, legenda).
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    notifyRef.current = onSelectionChange;
  }, [onSelectionChange]);

  const patchItem = useCallback((localId: string, patch: Partial<ReferenceImageDraft>) => {
    setItems(prev => prev.map(item => (item.localId === localId ? { ...item, ...patch } : item)));
  }, []);

  const uploadOne = useCallback(
    async (localId: string, file: File, caption: string) => {
      patchItem(localId, { status: 'uploading', progress: 0, error: undefined });
      try {
        const session = sessionRef.current;
        const result = await referenceImagesApi.upload({
          barbershopId,
          file,
          caption,
          uploadSessionId: session?.uploadSessionId ?? null,
          uploadToken: session?.uploadToken ?? null,
          phone: channel === 'PUBLIC' ? phone ?? null : null,
          channel,
          onProgress: percent => patchItem(localId, { progress: percent }),
        });
        sessionRef.current = {
          uploadSessionId: result.uploadSessionId,
          uploadToken: result.uploadToken,
        };
        patchItem(localId, {
          status: 'ready',
          progress: 100,
          serverId: result.id,
          uploadToken: result.uploadToken,
          sentCaption: result.caption ?? null,
        });
      } catch (err) {
        patchItem(localId, {
          status: 'error',
          error: getErrorMessage(err, 'Não foi possível enviar a imagem. Tente novamente.'),
        });
      }
    },
    [barbershopId, channel, phone, patchItem]
  );

  /** Processa a fila **um arquivo por vez** (sessão única de upload). */
  const pumpQueue = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    try {
      while (queueRef.current.length > 0) {
        const job = queueRef.current.shift();
        if (job) await uploadOne(job.localId, job.file, job.caption);
      }
    } finally {
      processingRef.current = false;
    }
  }, [uploadOne]);

  const enqueue = useCallback(
    (jobs: { localId: string; file: File; caption: string }[]) => {
      if (jobs.length === 0) return;
      queueRef.current = [...queueRef.current, ...jobs];
      void pumpQueue();
    },
    [pumpQueue]
  );

  const retry = useCallback(
    (localId: string) => {
      const draft = itemsRef.current.find(item => item.localId === localId);
      if (!draft) return;
      patchItem(localId, { status: 'uploading', progress: 0, error: undefined });
      enqueue([{ localId, file: draft.file, caption: draft.caption }]);
    },
    [enqueue, patchItem]
  );

  const addFiles = useCallback(
    (fileList: FileList | File[] | null) => {
      if (!fileList) return;
      const files = Array.from(fileList);
      if (files.length === 0) return;
      setLocalError(null);

      const current = itemsRef.current;
      const remaining = Math.max(0, config.maxImages - current.length);
      if (remaining === 0) {
        setLocalError(`Você pode enviar no máximo ${config.maxImages} imagens.`);
        return;
      }

      const { accepted, error } = buildAcceptedDrafts(files, config, remaining);
      if (error) setLocalError(error);
      if (accepted.length === 0) return;

      itemsRef.current = [...current, ...accepted];
      setItems(prev => [...prev, ...accepted]);
      enqueue(
        accepted.map(item => ({
          localId: item.localId,
          file: item.file,
          caption: item.caption,
        }))
      );
    },
    [config, enqueue]
  );

  const removeItem = useCallback(
    async (localId: string) => {
      const draft = itemsRef.current.find(item => item.localId === localId);
      if (!draft) return;
      queueRef.current = queueRef.current.filter(job => job.localId !== localId);
      // Remove no servidor (a imagem é PENDENTE): se falhar, o cron limpa a
      // órfã depois — o agendamento não depende disso.
      if (draft.serverId && draft.uploadToken) {
        void referenceImagesApi
          .deletePending(barbershopId, draft.serverId, draft.uploadToken)
          .catch(() => undefined);
      }
      URL.revokeObjectURL(draft.previewUrl);
      itemsRef.current = itemsRef.current.filter(item => item.localId !== localId);
      setItems(prev => prev.filter(item => item.localId !== localId));
    },
    [barbershopId]
  );

  const { changeCaption, blurCaption } = useReferenceImageCaptions({
    barbershopId,
    itemsRef,
    patchItem,
  });

  // Seleção (o que vai no payload do agendamento).
  useEffect(() => {
    const ids = items
      .filter(item => item.status === 'ready' && item.serverId)
      .map(item => item.serverId as string);
    const session = ids.length > 0 ? sessionRef.current : null;
    notifyRef.current?.({
      ids,
      uploadSessionId: session?.uploadSessionId,
    });
  }, [items]);

  // Libera as prévias ao desmontar.
  useEffect(
    () => () => {
      itemsRef.current.forEach(item => URL.revokeObjectURL(item.previewUrl));
    },
    []
  );

  const readyCount = useMemo(
    () => items.filter(item => item.status === 'ready').length,
    [items]
  );

  return {
    items,
    readyCount,
    hasRoom: items.length < config.maxImages,
    localError,
    fileInputRef,
    cameraInputRef,
    addFiles,
    removeItem,
    retry,
    changeCaption,
    blurCaption,
  };
}
