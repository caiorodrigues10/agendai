import { POST_MEDIA_MAX_BYTES } from '../../shared/imageSpecs';
import { isSupportedImage } from '../../shared/isSupportedImage';

export { POST_MEDIA_MAX_BYTES };
export const POST_MEDIA_MIN_SIDE = 600;
export const POST_MEDIA_FORMAT_HINT = 'JPG, PNG ou WebP';

export type PostMediaValidationError = 'format' | 'size' | 'dimensions' | null;

export async function readImageDimensions(
  file: File
): Promise<{ width: number; height: number } | null> {
  if (typeof createImageBitmap !== 'function') return null;
  try {
    const bitmap = await createImageBitmap(file);
    const dims = { width: bitmap.width, height: bitmap.height };
    bitmap.close?.();
    return dims;
  } catch {
    return null;
  }
}

export type PostMediaValidation =
  | { error: null; width: number | null; height: number | null }
  | { error: Exclude<PostMediaValidationError, null>; width?: number; height?: number };

/** Trava para fotos muito compridas não virarem um canvas gigante. */
const MAX_UPSCALED_SIDE = 4096;

/**
 * Amplia, mantendo a proporção, a foto cujo menor lado está abaixo do mínimo.
 * Se não der para ampliar, devolve o original e a validação explica o motivo.
 */
export async function upscaleToMinSide(file: File): Promise<File> {
  if (!(await isSupportedImage(file)) || typeof createImageBitmap !== 'function') return file;
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const minSide = Math.min(bitmap.width, bitmap.height);
    if (!minSide || minSide >= POST_MEDIA_MIN_SIDE) return file;
    const scale = POST_MEDIA_MIN_SIDE / minSide;
    const width = Math.ceil(bitmap.width * scale);
    const height = Math.ceil(bitmap.height * scale);
    if (Math.max(width, height) > MAX_UPSCALED_SIDE) return file;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, width, height);
    const encode = (type: string) =>
      new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, 0.92));
    let blob = await encode(file.type || 'image/jpeg');
    // PNG ampliado pode passar do limite de envio: JPEG resolve.
    if (blob && blob.size > POST_MEDIA_MAX_BYTES) blob = await encode('image/jpeg');
    if (!blob) return file;
    const extension = blob.type === 'image/jpeg' ? 'jpg' : blob.type.split('/')[1];
    const name = `${file.name.replace(/\.[^.]+$/, '')}.${extension}`;
    return new File([blob], name, { type: blob.type });
  } catch {
    return file;
  } finally {
    bitmap?.close?.();
  }
}

export async function validatePostMediaFile(file: File): Promise<PostMediaValidation> {
  if (!(await isSupportedImage(file))) return { error: 'format' };
  if (file.size > POST_MEDIA_MAX_BYTES) return { error: 'size' };
  const dims = await readImageDimensions(file);
  if (dims && Math.min(dims.width, dims.height) < POST_MEDIA_MIN_SIDE) {
    return { error: 'dimensions', ...dims };
  }
  return { error: null, ...dims };
}

export function mediaValidationErrorPT(
  error: Exclude<PostMediaValidationError, null>,
  dims?: { width?: number; height?: number } | null
): string {
  switch (error) {
    case 'format':
      return `Formato inválido. Envie uma imagem ${POST_MEDIA_FORMAT_HINT}.`;
    case 'size':
      return `A imagem excede o limite de ${Math.round(POST_MEDIA_MAX_BYTES / (1024 * 1024))} MB. Comprima ou reduza o arquivo.`;
    case 'dimensions':
      return `A imagem tem ${dims?.width ?? '?'}×${dims?.height ?? '?'}px. Envie uma foto com pelo menos ${POST_MEDIA_MIN_SIDE}px em cada lado.`;
  }
}
