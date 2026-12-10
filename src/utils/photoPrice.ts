const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Centavos → "R$ 45,00". */
export function formatPhotoPrice(cents: number): string {
  return brl.format(cents / 100);
}

/** Centavos → texto do campo ("45,00"). Vazio quando não há preço. */
export function priceCentsToInput(cents?: number | null): string {
  if (cents == null) return '';
  return (cents / 100).toFixed(2).replace('.', ',');
}

/**
 * Texto digitado → centavos.
 * - vazio → `null` (sem preço);
 * - inválido → `undefined`;
 * Aceita "45", "45,5", "45.50", "R$ 1.234,56".
 */
export function parsePriceToCents(raw: string): number | null | undefined {
  const text = raw.replace(/R\$/gi, '').replace(/\s/g, '');
  if (!text) return null;
  const normalized = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return undefined;
  const cents = Math.round(Number(normalized) * 100);
  return Number.isFinite(cents) && cents <= 100_000_000 ? cents : undefined;
}