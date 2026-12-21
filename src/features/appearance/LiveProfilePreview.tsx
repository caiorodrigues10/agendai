import React, { useRef } from 'react';
import { PreviewScreen, type PreviewTheme } from './previewMockup';
import { useFitScale } from './useFitScale';
import type { ShopSettings } from '../../types';

/** Recorte do topo da tela lógica do celular (390px): capa, nome e primeiras ações. */
const CROP = { w: 390, h: 540 } as const;

const setInert = (el: HTMLDivElement | null) => el?.setAttribute('inert', '');

/**
 * A página pública de verdade (mesmo `PreviewScreen` da prévia completa) em
 * tamanho reduzido. Só visual: quem recebe o toque é o cartão em volta.
 */
export const LiveProfilePreview: React.FC<{
  theme: PreviewTheme;
  variant: 'light' | 'dark';
  settings: ShopSettings;
  salonId?: string | null;
  coverBusy?: boolean;
}> = ({ theme, variant, settings, salonId, coverBusy }) => {
  const measureRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  useFitScale(frameRef, CROP, { layerRef, measureRef, strategy: 'responsive' });

  return (
    <div ref={setInert} aria-hidden="true" data-testid="live-profile-preview">
      <div
        ref={measureRef}
        className="pointer-events-none mx-auto w-full max-w-[17rem] select-none"
      >
        <div
          ref={frameRef}
          className="relative mx-auto overflow-hidden rounded-t-[26px] border-x-4 border-t-4 border-border-strong"
          style={{ aspectRatio: `${CROP.w} / ${CROP.h}` }}
        >
          <div ref={layerRef} className="absolute left-0 top-0" style={{ transformOrigin: 'top left' }}>
            <PreviewScreen
              mode="mobile"
              variant={variant}
              theme={theme}
              settings={settings}
              salonId={salonId}
              coverBusy={coverBusy}
              testIdPrefix="card-preview"
              coverTestId="card-preview-cover"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
