import { useEffect } from 'react';
import type { PostMedia } from '../../infra/postsApi';

/**
 * Reconciliação da biblioteca: rascunho/post podem guardar um mediaId que já
 * não existe na biblioteca (ex.: foto excluída em outra sessão). Quando a
 * lista está pronta (sem loading/erro), limpa o id órfão e avisa.
 */
export function useMediaReconcile(args: {
  mediaLibrary: PostMedia[];
  mediaLoading: boolean;
  mediaError: boolean;
  primaryMediaId: string | null;
  clearPrimaryMedia: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const {
    mediaLibrary, mediaLoading, mediaError, primaryMediaId, clearPrimaryMedia, showToast,
  } = args;

  useEffect(() => {
    if (mediaLoading || mediaError) return;
    const orphanPrimary = primaryMediaId && !mediaLibrary.some(media => media.id === primaryMediaId);
    if (!orphanPrimary) return;
    clearPrimaryMedia();
    showToast('A foto selecionada não está mais disponível.', 'error');
  }, [
    mediaLibrary, mediaLoading, mediaError, primaryMediaId, showToast, clearPrimaryMedia,
  ]);
}
