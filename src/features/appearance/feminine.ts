import { useEffect } from 'react';
import { useThemeOptional } from '../../contexts/ThemeContext';
import { pageThemeToCssVars, radiusCssVars } from './themeVars';
import { usePageTheme } from './usePageTheme';

/** Cabeleireiro e manicure/pedicure ganham o visual feminino. */
export const isFeminineSegment = (segment?: string | null) => segment === 'HAIR_SALON' || segment === 'NAIL_STUDIO';

/** Espelhado no back-end (shared/theme/femininePresets.ts). */
export const FEMININE_PALETTES = [
  { key: 'fem-rose', label: 'Rosé',
    light: { accentColor: '#B03060', backgroundColor: '#FFF5F8', surfaceColor: '#FFFFFF', textColor: '#3A1F2B', textMutedColor: '#7A5563' },
    dark: { accentColor: '#F48FB1', backgroundColor: '#1C1116', surfaceColor: '#291A21', textColor: '#FDEEF3', textMutedColor: '#C9A3B1' } },
  { key: 'fem-lavanda', label: 'Lavanda',
    light: { accentColor: '#6D4AA8', backgroundColor: '#F8F5FD', surfaceColor: '#FFFFFF', textColor: '#2A2140', textMutedColor: '#655A7C' },
    dark: { accentColor: '#C3A6F0', backgroundColor: '#141019', surfaceColor: '#201929', textColor: '#F3EEFC', textMutedColor: '#B4A8C9' } },
  { key: 'fem-pessego', label: 'Pêssego',
    light: { accentColor: '#A8481F', backgroundColor: '#FFF7F2', surfaceColor: '#FFFFFF', textColor: '#3D241A', textMutedColor: '#7C5A4C' },
    dark: { accentColor: '#FFAB88', backgroundColor: '#1B120E', surfaceColor: '#281B15', textColor: '#FDF0EA', textMutedColor: '#C9AB9E' } },
  { key: 'fem-vinho', label: 'Vinho',
    light: { accentColor: '#8E2345', backgroundColor: '#FBF4F5', surfaceColor: '#FFFFFF', textColor: '#35151F', textMutedColor: '#74515B' },
    dark: { accentColor: '#E88BA4', backgroundColor: '#190D11', surfaceColor: '#26151B', textColor: '#FBECEF', textMutedColor: '#C39BA5' } },
] as const;

export const DEFAULT_FEMININE = 'fem-rose';
export const findPalette = (key?: string | null) => FEMININE_PALETTES.find((p) => p.key === key);

/** Aplica a paleta no <html>, para valer também em janelas e modais. */
export function usePaletteOnRoot(key: string | null | undefined, variant: 'light' | 'dark') {
  useEffect(() => {
    const palette = findPalette(key);
    if (!palette) return;
    const root = document.documentElement;
    const vars = { ...pageThemeToCssVars(palette[variant], variant), ...radiusCssVars('pill') } as Record<string, string>;
    const wasDark = root.classList.contains('dark');
    Object.entries(vars).forEach(([name, value]) => root.style.setProperty(name, value));
    root.classList.toggle('dark', variant === 'dark');
    root.dataset.fem = palette.key;
    return () => {
      Object.keys(vars).forEach((name) => root.style.removeProperty(name));
      root.classList.toggle('dark', wasDark);
      delete root.dataset.fem;
    };
  }, [key, variant]);
}

const LIGHT_ONCE = 'agendai:fem-claro';

export function useFeminineTheme(barbershopId?: string | null, segment?: string | null) {
  const enabled = isFeminineSegment(segment);
  const { theme, loading } = usePageTheme(enabled ? barbershopId : null);
  const context = useThemeOptional();
  // Sem tema salvo usa o Rosé; tema próprio ou "padrão" fica como está.
  const key = !enabled || loading ? null : theme ? findPalette(theme.presetKey)?.key : DEFAULT_FEMININE;
  const setTheme = context?.setTheme;

  // Começa no claro uma única vez; depois vale o botão de claro/escuro.
  useEffect(() => {
    if (!key || !setTheme || localStorage.getItem(LIGHT_ONCE)) return;
    localStorage.setItem(LIGHT_ONCE, '1');
    setTheme('light');
  }, [key, setTheme]);

  usePaletteOnRoot(key, context?.resolvedTheme ?? 'light');
}
