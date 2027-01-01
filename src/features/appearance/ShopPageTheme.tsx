import React, { useEffect, useState } from 'react';
import { LuSun as Sun, LuMoon as Moon } from 'react-icons/lu';
import type { PageThemeVariant } from '../../infra/pageThemeApi';
import { pageThemeToCssVars, radiusCssVars } from './themeVars';
import { buildCoverSrcSet, buildCoverUrl, coverObjectPosition } from '../../shared/coverImage';
import { resolveVariantColors } from './pageThemeVariants';
import { usePageTheme } from './usePageTheme';

interface ShopPageThemeProps {
  barbershopId: string | null | undefined;
  children: React.ReactNode;
}

/** Preferência do sistema (modo AUTO da página do salão), com listener vivo. */
function usePrefersLightScheme(): boolean {
  const [prefersLight, setPrefersLight] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-color-scheme: light)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = (event: MediaQueryListEvent) => setPrefersLight(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return prefersLight;
}

const VARIANT_STORAGE_KEY = 'ag-shop-variant';

function readStoredVariant(): PageThemeVariant | null {
  try {
    const value = window.localStorage.getItem(VARIANT_STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

/**
 * Escolha do visitante (botão claro/escuro). Sobrepõe o `mode` do dono só neste
 * aparelho e fica salva no navegador; `null` = segue o que o dono definiu.
 */
function useViewerVariant(): [PageThemeVariant | null, (next: PageThemeVariant) => void] {
  const [variant, setVariant] = useState<PageThemeVariant | null>(() =>
    typeof window === 'undefined' ? null : readStoredVariant()
  );

  const choose = (next: PageThemeVariant) => {
    setVariant(next);
    try {
      window.localStorage.setItem(VARIANT_STORAGE_KEY, next);
    } catch {
      /* storage indisponível (modo privado): vale só nesta sessão */
    }
  };

  return [variant, choose];
}

/**
 * Wrapper da página pública (`/queue/:id`). Aplica o tema salvo pelo dono via
 * CSS variables escopadas; sem tema salvo renderiza filhos intactos (zero
 * regressão visual). Enquanto o tema está carregando, `loading` fica true para
 * a página manter o skeleton (evita FOUC do tema padrão).
 *
 * Variante de cor: `mode` do dono — `LIGHT`/`DARK` força; `AUTO` segue o
 * sistema (`prefers-color-scheme`). Sem tema salvo a página mantém a
 * aparência atual do app (classe `.dark` do documento).
 *
 * O visitante pode trocar claro/escuro pelo botão no canto superior direito;
 * a escolha vale só no aparelho dele e vence o `mode` do dono.
 */
export const ShopPageTheme: React.FC<ShopPageThemeProps> = ({ barbershopId, children }) => {
  const { theme } = usePageTheme(barbershopId);
  const prefersLight = usePrefersLightScheme();
  const [viewerVariant, chooseVariant] = useViewerVariant();
  // Capa morta no CDN (404/apagada): esconde o <img> e mostra o gradiente do
  // tema — nunca ícone de imagem quebrada na página pública.
  const [coverFailed, setCoverFailed] = useState(false);
  useEffect(() => {
    setCoverFailed(false);
  }, [theme?.coverUrl]);

  if (!theme) {
    return (
      <div className="min-h-dvh pb-[calc(5rem+env(safe-area-inset-bottom))] bg-bg text-text-primary">
        {children}
      </div>
    );
  }

  const ownerVariant: PageThemeVariant =
    theme.mode === 'LIGHT'
      ? 'light'
      : theme.mode === 'DARK'
        ? 'dark'
        : prefersLight
          ? 'light'
          : 'dark';
  const variant: PageThemeVariant = viewerVariant ?? ownerVariant;
  const nextVariant: PageThemeVariant = variant === 'dark' ? 'light' : 'dark';
  const colors = resolveVariantColors(theme, variant);
  const overlayAlpha = Math.min(Math.max(theme.coverOverlay, 0), 80) / 100;

  return (
    <div
      data-ag-shop-theme
      data-fem={theme.presetKey?.startsWith('fem-') ? theme.presetKey : undefined}
      data-testid="shop-page-theme"
      data-radius={theme.radiusStyle}
      data-button-style={theme.buttonStyle}
      data-variant={variant}
      className="min-h-dvh pb-[calc(5rem+env(safe-area-inset-bottom))] bg-bg text-text-primary"
      style={{ ...pageThemeToCssVars(colors, variant), ...radiusCssVars(theme.radiusStyle) }}
    >
      {theme.coverUrl && (
        <div
          // Proporção espelhada de COVER_ASPECT (themeVars.ts): 16/6 mobile,
          // 16/4 desktop (Tailwind precisa de classes estáticas).
          className="relative w-full aspect-[16/6] sm:aspect-[16/4] overflow-hidden"
          data-testid="shop-page-cover"
        >
          {coverFailed ? (
            <div
              data-testid="shop-page-cover-fallback"
              aria-hidden="true"
              className="absolute inset-0 bg-linear-to-br from-[var(--ag-accent)] to-[var(--ag-surface)]"
            />
          ) : (
            <img
              src={buildCoverUrl(theme.coverUrl, {
                width: 1600,
                focalX: theme.coverFocalX,
                focalY: theme.coverFocalY,
                originalWidth: theme.coverWidth,
                originalHeight: theme.coverHeight,
              })}
              srcSet={buildCoverSrcSet(theme.coverUrl, {
                focalX: theme.coverFocalX,
                focalY: theme.coverFocalY,
                originalWidth: theme.coverWidth,
                originalHeight: theme.coverHeight,
              })}
              sizes="100vw"
              alt=""
              loading="eager"
              decoding="async"
              onError={() => setCoverFailed(true)}
              style={{ objectPosition: coverObjectPosition(theme.coverFocalX, theme.coverFocalY) }}
              className="ag-shop-cover-img absolute inset-0 h-full w-full"
              // React 18 não reconhece `fetchPriority` camelCase (warning no
              // console); o atributo nativo é lowercase.
              {...({ fetchpriority: 'high' } as React.ImgHTMLAttributes<HTMLImageElement>)}
            />
          )}
          <div
            className="absolute inset-0 bg-black"
            style={{ opacity: overlayAlpha }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-bg to-transparent"
            aria-hidden="true"
          />
        </div>
      )}
      <div
        className="fixed right-3 z-50"
        style={{ top: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <button
          type="button"
          data-testid="shop-variant-toggle"
          onClick={() => chooseVariant(nextVariant)}
          aria-label={nextVariant === 'light' ? 'Mudar para o modo claro' : 'Mudar para o modo escuro'}
          title={nextVariant === 'light' ? 'Modo claro' : 'Modo escuro'}
          className="inline-flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white backdrop-blur-md transition-[background-color,transform] duration-200 hover:bg-black/60 active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus motion-reduce:transition-none"
        >
          {nextVariant === 'light' ? (
            <Sun size={20} aria-hidden="true" />
          ) : (
            <Moon size={20} aria-hidden="true" />
          )}
        </button>
      </div>
      {children}
    </div>
  );
};

export default ShopPageTheme;
