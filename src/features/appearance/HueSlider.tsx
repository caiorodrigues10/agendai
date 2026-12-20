import React, { useState } from 'react';
import { LuRotateCcw } from 'react-icons/lu';
import type { PageThemeVariantColors } from '../../shared/pageThemeContrast';
import { hueOfHex, themeFromHue } from './themeFromHue';
import './HueSlider.css';

interface HueSliderProps {
  value: number;
  onChange: (hue: number) => void;
  label: string;
  disabled?: boolean;
}

/** Barra de cores (0–359°) — o polegar mostra o matiz escolhido. */
export const HueSlider: React.FC<HueSliderProps> = ({ value, onChange, label, disabled }) => (
  <input
    type="range"
    min={0}
    max={359}
    step={1}
    value={value}
    disabled={disabled}
    onChange={e => onChange(Number(e.target.value))}
    aria-label={label}
    aria-valuetext={`${value} graus`}
    className="ag-hue-slider"
    style={{ '--hue': value } as React.CSSProperties}
    data-testid="theme-hue-slider"
  />
);

interface ThemeHueControlProps {
  /** Cor de destaque da variante em edição (posiciona o slider ao abrir/trocar de tema). */
  activeAccent: string;
  /** Recebe o tema gerado nas duas variantes. */
  onApply: (dark: PageThemeVariantColors, light: PageThemeVariantColors) => void;
  /** Volta as cores ao padrão do Agenda Já (só as cores; cantos, botões e capa ficam). */
  onReset: () => void;
  /** As cores já são as padrão: o botão de restaurar fica desabilitado. */
  isDefault: boolean;
  disabled?: boolean;
}

/**
 * "Cor do tema": arrastar gera o tema inteiro (destaque, fundo, cartões e textos) a partir
 * de um matiz, nas variantes clara e escura, sempre com contraste válido para salvar.
 */
export const ThemeHueControl: React.FC<ThemeHueControlProps> = ({
  activeAccent,
  onApply,
  onReset,
  isDefault,
  disabled,
}) => {
  const [hue, setHue] = useState(() => hueOfHex(activeAccent));
  // Destaques que o próprio slider gerou: qualquer outro valor (preset, seletor, restaurar)
  // reposiciona o slider em vez de ser tratado como arraste.
  const [emitted, setEmitted] = useState<string[]>([]);
  if (!emitted.includes(activeAccent)) {
    setEmitted([activeAccent]);
    setHue(hueOfHex(activeAccent, hue));
  }

  const handleChange = (next: number) => {
    const dark = themeFromHue(next, 'dark');
    const light = themeFromHue(next, 'light');
    setHue(next);
    setEmitted([dark.accentColor, light.accentColor]);
    onApply(dark, light);
  };

  return (
    <div data-testid="theme-hue-control">
      <div className="mb-1 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-4 w-4 shrink-0 rounded-full ring-1 ring-black/15 dark:ring-white/20"
            style={{ backgroundColor: activeAccent }}
            aria-hidden="true"
          />
          <h3 className="text-sm font-bold text-text-primary">Cor do tema</h3>
        </div>
        <button
          type="button"
          onClick={onReset}
          disabled={disabled || isDefault}
          aria-label="Restaurar cor padrão do tema"
          data-testid="theme-hue-reset"
          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-border-strong px-3 text-xs font-semibold text-text-secondary transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
        >
          <LuRotateCcw size={14} aria-hidden="true" />
          {isDefault ? 'Cor padrão' : 'Restaurar'}
        </button>
      </div>
      <p className="mb-1 text-xs text-text-muted">
        Arraste a bolinha e veja seu perfil mudar de cor. Vale para o modo claro e o escuro.
      </p>
      <HueSlider value={hue} onChange={handleChange} label="Cor do tema" disabled={disabled} />
    </div>
  );
};
