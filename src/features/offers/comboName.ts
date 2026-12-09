/**
 * Sugestão de nome do combo a partir dos serviços marcados.
 *
 * O nome do combo acompanha a seleção: "Corte + Barba". A sugestão respeita o
 * limite de 100 caracteres do `ComboFormSchema` e, quando precisa cortar, corta
 * no último separador " + " **inteiro** — nunca no meio de um serviço e sem
 * reticências (o nome continua valendo como nome de combo).
 */

/** Limite de caracteres do nome do combo (mesmo do `ComboFormSchema`). */
export const COMBO_NAME_MAX_LENGTH = 100;

/** Separador entre os serviços do nome sugerido. */
export const COMBO_NAME_SEPARATOR = ' + ';

/**
 * Monta o nome sugerido a partir dos serviços marcados, **na ordem em que
 * foram marcados**. Sem serviços, não há sugestão (`''`).
 */
export function buildSuggestedComboName(serviceNames: string[]): string {
  const names = serviceNames.map(name => name.trim()).filter(Boolean);
  if (names.length === 0) return '';

  const joined = names.join(COMBO_NAME_SEPARATOR);
  if (joined.length <= COMBO_NAME_MAX_LENGTH) return joined;

  // Estourou o limite: cabem até o último serviço inteiro que ainda cabe.
  const parts: string[] = [];
  let length = 0;
  for (const name of names) {
    const cost = parts.length === 0 ? name.length : name.length + COMBO_NAME_SEPARATOR.length;
    if (length + cost > COMBO_NAME_MAX_LENGTH) break;
    parts.push(name);
    length += cost;
  }
  if (parts.length > 0) return parts.join(COMBO_NAME_SEPARATOR);

  // Um serviço sozinho já estoura o limite: corta o texto (sem separador).
  return names[0].slice(0, COMBO_NAME_MAX_LENGTH).trimEnd();
}
