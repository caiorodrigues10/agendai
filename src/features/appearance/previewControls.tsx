import React from 'react';
import type { PreviewDeviceMode } from './previewMockup';

const DEVICE_LABEL: Record<PreviewDeviceMode, string> = {
  mobile: 'Mobile',
  desktop: 'Desktop',
};

export interface VariantToggleProps {
  variant: 'light' | 'dark';
  auto?: boolean;
  onChange: (variant: 'light' | 'dark') => void;
  onAuto?: () => void;
  disabled?: boolean;
  /** Prefixo dos testids; o modal usa `preview-modal` para não duplicar. */
  testIdPrefix?: string;
  /** Exibe Auto mesmo quando o chamador não fornece `onAuto`. */
  showAuto?: boolean;
}

/**
 * Claro | Escuro no topo da prévia. Sem botão "Auto": enquanto o dono não toca,
 * a prévia segue o tema do app e marca a variante que está na tela.
 */
export function VariantToggle({
  variant,
  onChange,
  disabled = false,
  testIdPrefix = 'preview',
}: VariantToggleProps) {
  const options = [
    { key: 'light', label: 'Claro' },
    { key: 'dark', label: 'Escuro' },
  ] as const;
  return (
    <div
      className="flex shrink-0 rounded-lg border border-border bg-surface-2 p-0.5"
      role="group"
      aria-label="Tema da prévia"
      title={disabled ? 'Variante definida pelo Modo da página' : undefined}
    >
      {options.map(option => (
        <button
          key={option.key}
          type="button"
          aria-pressed={variant === option.key}
          data-testid={`${testIdPrefix}-variant-${option.key}`}
          disabled={disabled}
          onClick={() => onChange(option.key)}
          className={`min-h-11 min-w-11 rounded-md px-2.5 py-1 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-60 ${
            variant === option.key
              ? 'bg-accent text-accent-fg'
              : 'text-text-muted hover:text-text-primary'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export interface DeviceToggleProps {
  mode: PreviewDeviceMode;
  onChange: (mode: PreviewDeviceMode) => void;
  /** Prefixo dos testids; o modal usa `preview-modal` para não duplicar. */
  testIdPrefix?: string;
}

/** Toggle Mobile | Desktop no topo da prévia. */
export function DeviceToggle({ mode, onChange, testIdPrefix = 'preview' }: DeviceToggleProps) {
  return (
    <div
      className="flex shrink-0 rounded-lg border border-border bg-surface-2 p-0.5"
      role="group"
      aria-label="Dispositivo da prévia"
    >
      {(['mobile', 'desktop'] as const).map(device => (
        <button
          key={device}
          type="button"
          aria-pressed={mode === device}
          data-testid={`${testIdPrefix}-device-${device}`}
          onClick={() => onChange(device)}
          className={`min-h-11 min-w-11 rounded-md px-2.5 py-1 text-xs font-bold ${
            mode === device ? 'bg-accent text-accent-fg' : 'text-text-muted hover:text-text-primary'
          }`}
        >
          {DEVICE_LABEL[device]}
        </button>
      ))}
    </div>
  );
}
