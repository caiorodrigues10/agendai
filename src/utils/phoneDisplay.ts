import { isValidPhoneBR, maskPhone, normalizePhoneBR } from './documentUtils';

/** Só sugere um contato completo. A máscara de digitação, sozinha, truncaria valores longos. */
export function registeredPhone(value: string | null | undefined): string {
  const digits = value?.replace(/\D/g, '') ?? '';
  if (!/^(?:55|0)?\d{10,11}$/.test(digits) || /^(\d)\1+$/.test(normalizePhoneBR(digits))) {
    return '';
  }
  return isValidPhoneBR(digits) ? maskPhone(digits) : '';
}

export function formatBrPhone(value: string | null | undefined, fallback = '—'): string {
  if (!value) return fallback;
  const normalized = normalizePhoneBR(value);
  return normalized ? maskPhone(normalized) : fallback;
}

export const formatWhatsapp = formatBrPhone;

export function maskedOrFallbackPhone(
  value: string | null | undefined,
  fallback = 'Não informado'
): string {
  return formatBrPhone(value, fallback);
}
