import { API_BASE, ApiError, apiClient, refreshAccessToken } from './apiClient';
import { authStorage } from './authStorage';
import type { ReferenceImagesConfig } from '../types';

/**
 * Adapter HTTP das IMAGENS DE REFERÊNCIA.
 *
 * Regras que valem para toda a API:
 *  · o upload é **multipart pelo backend** (nunca preset assinado): só assim
 *    o servidor valida magic bytes, remove EXIF/GPS e recusa arquivo grande
 *    ANTES de gravar no storage;
 *  · o asset no Cloudinary é **privado** (`type: authenticated`) e a leitura
 *    usa URL **assinada de curta duração** gerada pelo servidor;
 *  · a política (ON/OFF por segmento, limites, rótulo) é do backend — aqui
 *    só consumimos o que ele devolveu.
 *
 * Canais:
 *  · `PUBLIC` — cliente na agenda pública (sem token);
 *  · `OWNER`  — painel do dono/staff (com token).
 */

export type ReferenceImageChannel = 'PUBLIC' | 'OWNER';

export interface ReferenceImageUploadResult {
  id: string;
  /** Sessão de upload (UUID gerado pelo backend). */
  uploadSessionId: string;
  /** Token da sessão — prova de posse para apagar/editar a legenda. */
  uploadToken: string;
  caption: string | null;
  width: number;
  height: number;
  bytes: number;
  format: string;
  /** Expiração da órfã (vira vínculo quando o agendamento é criado). */
  expiresAt: string;
}

export interface ReferenceImageItem {
  id: string;
  appointmentId: string | null;
  caption: string | null;
  width: number;
  height: number;
  bytes: number;
  format: string;
  status: 'PENDING' | 'ATTACHED' | 'DELETED';
  createdAt: string;
  /** URL assinada — expira em minutos; nunca é pública nem indexável. */
  url: string;
  /** Instante de expiração da URL assinada. */
  urlExpiresAt: string;
}

/** Seleção corrente do uploader (o que vai no payload do agendamento). */
export interface ReferenceImagesSelection {
  /** Ids das imagens **já enviadas** (pendentes de vínculo). */
  ids: string[];
  /** Sessão de upload — prova de posse no momento do vínculo. */
  uploadSessionId?: string;
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in res) return (res as { data: T }).data;
  return res as T;
}

/** Constrói um `ApiError` a partir do corpo de erro do backend. */
function buildError(status: number, rawBody: string): ApiError {
  let message = `Falha na comunicação com o servidor (${status}).`;
  let code: string | undefined;
  try {
    const parsed = JSON.parse(rawBody) as { message?: string; code?: string };
    if (parsed?.message) message = parsed.message;
    if (parsed?.code) code = parsed.code;
  } catch {
    /* corpo não-JSON: fica a mensagem genérica */
  }
  return new ApiError(message, status, code);
}

/**
 * Envia um `multipart/form-data` com **progresso real** e renova a sessão em
 * caso de 401.
 *
 * `fetch` não expõe progresso de upload — por isso o `XMLHttpRequest`. O
 * refresh de token é reaproveitado do `apiClient` (`refreshAccessToken`).
 */
function uploadMultipart<T>(options: {
  url: string;
  formData: FormData;
  auth: boolean;
  onProgress?: (percent: number) => void;
}): Promise<T> {
  const { url, formData, auth, onProgress } = options;

  const send = (token: string | null): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}${url}`);
      if (auth && token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.withCredentials = true;

      xhr.upload.onprogress = event => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
        }
      };

      xhr.onload = () => {
        const bodyText = typeof xhr.responseText === 'string' ? xhr.responseText : '';
        if (xhr.status >= 200 && xhr.status < 300) {
          if (!bodyText) {
            resolve(undefined as unknown as T);
            return;
          }
          try {
            const parsed = JSON.parse(bodyText) as { data?: T };
            onProgress?.(100);
            resolve((parsed?.data ?? parsed) as T);
          } catch {
            reject(
              new ApiError(
                'O servidor enviou uma resposta inválida. Tente novamente.',
                xhr.status,
                'INVALID_RESPONSE'
              )
            );
          }
          return;
        }
        if (xhr.status === 401 && auth) {
          reject(new ApiError('Sessão expirada.', 401, 'SESSION_EXPIRED'));
          return;
        }
        reject(buildError(xhr.status, bodyText));
      };

      xhr.onerror = () => {
        reject(
          new ApiError(
            'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.',
            0,
            'NETWORK_ERROR'
          )
        );
      };
      xhr.onabort = () => {
        reject(new DOMException('Aborted', 'AbortError'));
      };

      xhr.send(formData);
    });

  if (!auth) return send(null);

  return send(authStorage.getAccessToken() || null).catch(async error => {
    // 401 → renova a sessão e tenta uma vez.
    if (error instanceof ApiError && error.statusCode === 401) {
      const nextToken = await refreshAccessToken();
      if (nextToken) return send(nextToken);
    }
    throw error;
  });
}

export const referenceImagesApi = {
  /** Configuração do recurso (decide se o bloco aparece). */
  getConfig: async (barbershopId: string): Promise<ReferenceImagesConfig> => {
    const res = await apiClient<{ success: boolean; data: ReferenceImagesConfig }>(
      `/api/barbershops/${encodeURIComponent(barbershopId)}/reference-images/config`
    );
    return unwrap<ReferenceImagesConfig>(res);
  },

  /** Chave do dono (ligar/desligar; `null` volta a herdar o segmento). */
  updateSettings: async (
    barbershopId: string,
    enabled: boolean | null
  ): Promise<ReferenceImagesConfig> => {
    const token = authStorage.getAccessToken() || '';
    const res = await apiClient<{ success: boolean; data: ReferenceImagesConfig }>(
      `/api/barbershops/${encodeURIComponent(barbershopId)}/reference-images/settings`,
      'PATCH',
      { enabled },
      token
    );
    return unwrap<ReferenceImagesConfig>(res);
  },

  /**
   * Upload de uma imagem.
   *
   * `uploadSessionId`/`uploadToken` continuam a sessão já aberta: o backend
   * valida o token (comparação em tempo constante) e devolve 403 se não
   * bater — nunca cria outra sessão em silêncio.
   */
  upload: async (input: {
    barbershopId: string;
    file: File;
    caption?: string | null;
    uploadSessionId?: string | null;
    uploadToken?: string | null;
    phone?: string | null;
    channel: ReferenceImageChannel;
    onProgress?: (percent: number) => void;
  }): Promise<ReferenceImageUploadResult> => {
    const formData = new FormData();
    formData.append('file', input.file, input.file.name || 'referencia');
    if (input.caption) formData.append('caption', input.caption);
    if (input.uploadSessionId) formData.append('uploadSessionId', input.uploadSessionId);
    if (input.uploadToken) formData.append('uploadToken', input.uploadToken);
    if (input.phone) formData.append('phone', input.phone);
    if (input.channel === 'OWNER') formData.append('barbershopId', input.barbershopId);

    const url =
      input.channel === 'PUBLIC'
        ? `/api/barbershops/${encodeURIComponent(input.barbershopId)}/reference-images/upload`
        : '/api/appointments/reference-images/upload';

    return uploadMultipart<ReferenceImageUploadResult>({
      url,
      formData,
      auth: input.channel === 'OWNER',
      onProgress: input.onProgress,
    });
  },

  /** Remove uma imagem que ainda NÃO foi anexada (o cliente desistiu). */
  deletePending: async (
    barbershopId: string,
    id: string,
    uploadToken: string
  ): Promise<void> => {
    await apiClient<void>(
      `/api/barbershops/${encodeURIComponent(barbershopId)}/reference-images/${encodeURIComponent(id)}`,
      'DELETE',
      { uploadToken }
    );
  },

  /** Atualiza a legenda de uma imagem que ainda NÃO foi anexada. */
  updatePendingCaption: async (
    barbershopId: string,
    id: string,
    uploadToken: string,
    caption: string | null
  ): Promise<void> => {
    await apiClient<void>(
      `/api/barbershops/${encodeURIComponent(barbershopId)}/reference-images/${encodeURIComponent(id)}`,
      'PATCH',
      { uploadToken, caption },
      authStorage.getAccessToken() || ''
    );
  },

  /** Galeria do agendamento (URLs assinadas de curta duração). */
  list: async (appointmentId: string): Promise<ReferenceImageItem[]> => {
    const token = authStorage.getAccessToken() || '';
    const res = await apiClient<{ success: boolean; data: ReferenceImageItem[] }>(
      `/api/appointments/${encodeURIComponent(appointmentId)}/reference-images`,
      'GET',
      undefined,
      token
    );
    const data = unwrap<ReferenceImageItem[]>(res);
    return Array.isArray(data) ? data : [];
  },

  /** Remoção pelo dono (LGPD). */
  remove: async (appointmentId: string, imageId: string): Promise<void> => {
    const token = authStorage.getAccessToken() || '';
    await apiClient<void>(
      `/api/appointments/${encodeURIComponent(appointmentId)}/reference-images/${encodeURIComponent(imageId)}`,
      'DELETE',
      undefined,
      token
    );
  },
};
