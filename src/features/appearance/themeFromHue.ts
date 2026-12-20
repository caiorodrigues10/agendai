import {
  evaluateThemeContrast,
  failingContrastChecks,
  hexToRgb,
  type PageThemeColorsInput,
  type PageThemeVariant,
} from '../../shared/pageThemeContrast';

/**
 * Gera um tema completo (destaque, fundo, cartões, texto e texto secundário) a partir de
 * UM matiz (0–359°), nas duas variantes. Alimenta o slider de cor da aparência da página.
 * O destaque e o texto secundário são ajustados em luminosidade até passar no mesmo
 * contraste exigido pelo painel (`evaluateThemeContrast`), então qualquer posição do
 * slider gera um tema que pode ser salvo.
 */

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const normalizeHue = (hue: number) => ((Math.round(hue) % 360) + 360) % 360;

export function hslToHex(h: number, s: number, l: number): string {
  const sat = clamp(s, 0, 100) / 100;
  const lig = clamp(l, 0, 100) / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return (
    '#' +
    [f(0), f(8), f(4)]
      .map(v => Math.round(v * 255).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/** Matiz (0–359) de uma cor hex. Cinzas puros devolvem `fallback`. */
export function hueOfHex(hex: string, fallback = 160): number {
  const [r8, g8, b8] = hexToRgb(hex);
  const [r, g, b] = [r8 / 255, g8 / 255, b8 / 255] as const;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d < 0.02) return fallback;
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return normalizeHue(h * 60);
}

interface VariantRecipe {
  bg: [number, number];
  surface: [number, number];
  text: [number, number];
  muted: [number, number];
  accentSat: number;
  accentStartL: number;
  /** Sentido em que a luminosidade anda quando falta contraste. */
  direction: 1 | -1;
}

const RECIPES: Record<PageThemeVariant, VariantRecipe> = {
  dark: {
    bg: [22, 6],
    surface: [18, 11],
    text: [25, 95],
    muted: [14, 68],
    accentSat: 70,
    accentStartL: 55,
    direction: 1,
  },
  light: {
    bg: [30, 96],
    surface: [40, 100],
    text: [30, 8],
    muted: [14, 34],
    accentSat: 68,
    accentStartL: 38,
    direction: -1,
  },
};

export function themeFromHue(hueInput: number, variant: PageThemeVariant): PageThemeColorsInput {
  const hue = normalizeHue(hueInput);
  const r = RECIPES[variant];
  const backgroundColor = hslToHex(hue, r.bg[0], r.bg[1]);
  const surfaceColor = hslToHex(hue, r.surface[0], r.surface[1]);
  const textColor = hslToHex(hue, r.text[0], r.text[1]);

  let textMutedColor = hslToHex(hue, r.muted[0], r.muted[1]);
  let accentColor = hslToHex(hue, r.accentSat, r.accentStartL);

  const base = { backgroundColor, surfaceColor, textColor };
  const failsKeys = (colors: PageThemeColorsInput, prefix: string[]) =>
    failingContrastChecks(evaluateThemeContrast(colors)).some(c =>
      prefix.some(p => c.key.startsWith(p))
    );

  // Texto secundário: aproxima do texto principal até passar (≥4.5:1 nos dois fundos).
  let mutedL = r.muted[1];
  for (let i = 0; i < 40; i++) {
    const colors = { ...base, textMutedColor, accentColor };
    if (!failsKeys(colors, ['muted'])) break;
    mutedL = clamp(mutedL + r.direction * 2, 0, 100);
    textMutedColor = hslToHex(hue, r.muted[0], mutedL);
  }

  // Destaque: anda em luminosidade até ≥3:1 contra fundo/cartão e ≥4.5:1 com o texto do botão.
  let accentL = r.accentStartL;
  for (let i = 0; i < 60; i++) {
    const colors = { ...base, textMutedColor, accentColor };
    if (!failsKeys(colors, ['accent', 'button'])) break;
    accentL = clamp(accentL + r.direction * 2, 4, 96);
    accentColor = hslToHex(hue, r.accentSat, accentL);
  }

  return { accentColor, backgroundColor, surfaceColor, textColor, textMutedColor };
}
