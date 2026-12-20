import React from 'react';
import type { ButtonStyle, RadiusStyle } from '../../infra/pageThemeApi';
import type { PageThemeVariantColors } from '../../shared/pageThemeContrast';

interface MiniProfilePreviewProps {
  colors: PageThemeVariantColors;
  radiusStyle: RadiusStyle;
  buttonStyle: ButtonStyle;
  coverUrl?: string | null;
}

const BUTTON_RADIUS: Record<RadiusStyle, number> = { squared: 2, rounded: 5, pill: 999 };

/**
 * Miniatura do perfil do salão desenhada só com formas coloridas: muda NA HORA com
 * as cores, a capa, os cantos e o estilo de botão. É a "prévia ao vivo" que cabe no
 * topo do painel do celular, sem precisar abrir a prévia completa.
 */
export const MiniProfilePreview: React.FC<MiniProfilePreviewProps> = ({
  colors,
  radiusStyle,
  buttonStyle,
  coverUrl,
}) => {
  const radius = BUTTON_RADIUS[radiusStyle] ?? BUTTON_RADIUS.rounded;
  const button: React.CSSProperties =
    buttonStyle === 'outline'
      ? { border: `1.5px solid ${colors.accentColor}`, borderRadius: radius }
      : { backgroundColor: colors.accentColor, borderRadius: radius };
  return (
    <span
      aria-hidden="true"
      data-testid="mini-profile-preview"
      className="relative block h-24 w-[4.5rem] shrink-0 overflow-hidden rounded-xl ring-1 ring-black/20 dark:ring-white/25"
      style={{ backgroundColor: colors.backgroundColor }}
    >
      <span className="block h-8 w-full overflow-hidden" style={{ backgroundColor: colors.accentColor }}>
        {coverUrl && <img src={coverUrl} alt="" className="h-full w-full object-cover" />}
      </span>
      <span
        className="mx-1.5 -mt-2 block rounded-md p-1.5"
        style={{ backgroundColor: colors.surfaceColor }}
      >
        <span className="block h-1.5 w-9 rounded-full" style={{ backgroundColor: colors.textColor }} />
        <span
          className="mt-1 block h-1 w-6 rounded-full"
          style={{ backgroundColor: colors.textMutedColor }}
        />
        <span className="mt-2 flex gap-1">
          <span className="h-3 flex-1" style={button} />
          <span
            className="h-3 flex-1"
            style={{ border: `1.5px solid ${colors.textMutedColor}`, borderRadius: radius }}
          />
        </span>
      </span>
    </span>
  );
};
