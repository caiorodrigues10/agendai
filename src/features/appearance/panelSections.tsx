import React from 'react';
import {
  LuCheck,
  LuChevronDown,
  LuCircleCheck,
  LuLoaderCircle,
  LuMaximize2,
  LuRotateCcw,
  LuSave,
  LuTriangleAlert,
} from 'react-icons/lu';
import type { ContrastCheck } from '../../shared/pageThemeContrast';
import { THEME_PRESETS, type ThemePreset } from './presets';

/**
 * Cabeçalho do painel: título + Restaurar padrão + Ver prévia + Salvar.
 *
 * Celular: o título fica no topo e a barra de ações vai para o FIM da seção
 * (`order-last`) com `sticky bottom`, grudando logo acima da navegação inferior
 * do app. Não usa `fixed`: a animação de página (`animate-page-in`) deixa um
 * transform no container e prenderia o `fixed` a ele. Exige o pai `flex flex-col`. A partir de `sm` volta a ser a barra sticky no topo (`sm:bottom-auto`
 * para o `bottom` do celular não segurar a barra flutuando). É um único
 * elemento (um só `save-theme` / `restore-defaults` no DOM).
 */
export const PanelHeader: React.FC<{
  saving: boolean;
  canSave: boolean;
  /** Há alterações não salvas (mostra o aviso na barra do celular). */
  dirty?: boolean;
  /** Motivo exibido no `title` quando o Salvar está desabilitado. */
  disabledReason?: string;
  /** Abre a prévia em tela cheia — ação exibida só abaixo de `lg`. */
  onPreview?: () => void;
  onRestore: () => void;
  onSave: () => void;
}> = ({ saving, canSave, dirty = false, disabledReason, onPreview, onRestore, onSave }) => (
  <>
    <div className="order-first mb-4 sm:hidden">
      <h2 id="appearance-title" className="text-lg font-bold text-text-primary">
        Aparência da página
      </h2>
      <p className="mt-1 text-sm text-text-muted">Toque em cada passo para personalizar.</p>
    </div>
    <div
      data-testid="appearance-action-bar"
      className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 order-last -mx-3 -mb-3 mt-4 rounded-b-2xl border-t border-border bg-surface px-3 py-2 shadow-[0_-8px_24px_rgba(0,0,0,0.18)] sm:order-first sm:bottom-auto sm:top-[var(--app-header-h,67px)] sm:z-30 sm:-mx-6 sm:mb-4 sm:mt-0 sm:flex sm:items-start sm:justify-between sm:gap-3 sm:rounded-none sm:border-b sm:border-t-0 sm:px-6 sm:py-3 sm:shadow-none sm:sticky"
    >
      <div className="hidden sm:block">
        <h2 className="text-lg font-bold text-text-primary">Aparência da página</h2>
        <p className="text-sm text-text-muted">
          Personalize cores, capa e cantos do link público do salão.
        </p>
      </div>
      {dirty && (
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-warning sm:hidden">
          <LuTriangleAlert size={13} className="shrink-0" aria-hidden="true" />
          Você tem alterações não salvas.
        </p>
      )}
      <div
        className={`grid gap-2 sm:flex ${
          onPreview
            ? 'grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)]'
            : 'grid-cols-[auto_minmax(0,1fr)]'
        }`}
      >
        <button
          type="button"
          onClick={onRestore}
          aria-label="Restaurar padrão"
          className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border border-border px-3 text-sm font-bold text-text-secondary hover:bg-surface-2"
          data-testid="restore-defaults"
        >
          <LuRotateCcw size={16} aria-hidden="true" />
          <span className="hidden min-[400px]:inline">Restaurar</span>
          <span className="hidden sm:inline"> padrão</span>
        </button>
        {onPreview && (
          <button
            type="button"
            onClick={onPreview}
            className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border border-border px-3 text-sm font-bold text-text-secondary hover:bg-surface-2 lg:hidden"
            data-testid="open-preview"
          >
            <LuMaximize2 size={16} aria-hidden="true" />
            Ver prévia
          </button>
        )}
        <button
          type="button"
          onClick={onSave}
          disabled={!canSave}
          title={disabledReason}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          data-testid="save-theme"
        >
          {saving ? (
            <LuLoaderCircle size={16} className="animate-spin" aria-hidden="true" />
          ) : (
            <LuSave size={16} aria-hidden="true" />
          )}
          {saving ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
      {!canSave && disabledReason && !saving && (
        <p className="mt-1.5 text-center text-2xs text-text-muted sm:hidden">{disabledReason}</p>
      )}
    </div>
  </>
);

/** Paletas prontas (swatch + rótulo). As bolinhas refletem a variante em edição (Auto segue o tema do app). */
export const PresetPicker: React.FC<{
  onPick: (preset: ThemePreset) => void;
  selectedKey?: string | null;
  /** Variante da prévia/modo em edição — chip mostra `preset[variant]`. */
  variant: 'light' | 'dark';
}> = ({ onPick, selectedKey, variant }) => (
  <div>
    <h3 className="mb-2 hidden text-sm font-bold text-text-primary sm:block">Paletas prontas</h3>
    <div
      className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
      role="group"
      aria-label="Paletas prontas"
    >
      {THEME_PRESETS.map(preset => {
        const selected = preset.key === selectedKey;
        const colors = preset[variant];
        const dot = 'h-4 w-4 rounded-full ring-1 ring-black/15 dark:ring-white/20';
        return (
          <button
            key={preset.key}
            type="button"
            onClick={() => onPick(preset)}
            aria-pressed={selected}
            className={`flex min-h-11 min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold transition-colors sm:text-xs ${
              selected
                ? 'border-accent bg-accent/10 text-accent ring-1 ring-accent'
                : 'border-border text-text-secondary hover:border-border-strong hover:bg-surface-2'
            }`}
            data-testid={`preset-${preset.key}`}
          >
            <span className="flex" aria-hidden="true">
              <span className={dot} style={{ backgroundColor: colors.backgroundColor }} />
              <span className={`${dot} -ml-1.5`} style={{ backgroundColor: colors.surfaceColor }} />
              <span className={`${dot} -ml-1.5`} style={{ backgroundColor: colors.accentColor }} />
            </span>
            <span className="min-w-0 flex-1 truncate text-left">{preset.label}</span>
            {selected && <LuCheck size={13} className="shrink-0" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  </div>
);

/** Modo da página (semântica igual ao backend: AUTO segue o sistema). */
export const PAGE_MODE_OPTIONS = [
  { value: 'AUTO', label: 'Automático' },
  { value: 'LIGHT', label: 'Sempre claro' },
  { value: 'DARK', label: 'Sempre escuro' },
] as const;

/**
 * Controle segmentado (modo / cantos / estilo de botão) em `role="radiogroup"`:
 * grid de colunas iguais com largura total, altura única `h-11`, texto de uma
 * linha (`whitespace-nowrap`, sem `truncate` — nunca corta "Sempre escuro").
 * Sempre em COLUNAS (nunca empilha): 3 opções numa linha só e 2 opções em 2
 * colunas. Texto `text-xs` no celular e `text-sm` a partir de 448px do
 * container (`@md`) — com padding menor em telas estreitas para "Sempre
 * escuro" caber em 393px. Navegação por setas move foco e seleção.
 */
export const SegmentedOptions: React.FC<{
  legend: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  testIdPrefix: string;
}> = ({ legend, options, value, onChange, testIdPrefix }) => {
  const move = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const deltas: Record<string, number> = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    };
    const delta = deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    const current = Math.max(
      0,
      options.findIndex(opt => opt.value === value)
    );
    const nextIndex = (current + delta + options.length) % options.length;
    onChange(options[nextIndex].value);
    const group = event.currentTarget;
    group.querySelectorAll<HTMLButtonElement>('[role="radio"]')[nextIndex]?.focus();
  };
  return (
    <fieldset className="@container min-w-0">
      <legend className="mb-1.5 text-sm font-medium text-text-secondary">{legend}</legend>
      <div
        role="radiogroup"
        aria-label={legend}
        tabIndex={-1}
        onKeyDown={move}
        className={`grid w-full gap-2 ${options.length <= 2 ? 'grid-cols-2' : 'grid-cols-3'}`}
      >
        {options.map(opt => (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={value === opt.value}
            tabIndex={value === opt.value ? 0 : -1}
            onClick={() => onChange(opt.value)}
            className={`h-11 min-w-0 whitespace-nowrap rounded-xl border px-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:z-10 @md:px-2 @md:text-sm ${
              value === opt.value
                ? 'border-accent bg-accent/10 text-accent'
                : 'border-border bg-surface text-text-secondary hover:border-border-strong hover:bg-surface-2'
            }`}
            data-testid={`${testIdPrefix}-${opt.value}`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
};

/** Status de contraste WCAG AA (aria-live) + sugestões em 1 clique. Fica ABAIXO da moldura da prévia. */
export const ContrastStatusPanel: React.FC<{
  failing: ContrastCheck[];
  warnings?: ContrastCheck[];
  dirty: boolean;
  onApplySuggestion: (check: ContrastCheck) => void;
}> = ({ failing, warnings = [], dirty, onApplySuggestion }) => (
  <div aria-live="polite" data-testid="contrast-status" className="space-y-2">
    {failing.length > 0 && (
      <div className="rounded-xl border border-danger/40 bg-danger/10 p-3">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-danger">
          <LuTriangleAlert size={14} className="shrink-0" aria-hidden="true" />
          Contraste insuficiente (WCAG AA) — corrija para salvar:
        </p>
        <ul className="space-y-2">
          {failing.map(check => (
            <li key={check.key} className="text-xs text-text-secondary">
              <span className="font-bold">
                {check.leftLabel} × {check.rightLabel}:{' '}
              </span>
              {check.ratio}:1 (mínimo {check.minRatio}:1)
              {check.suggestion && (
                <button
                  type="button"
                  onClick={() => onApplySuggestion(check)}
                  className="ml-1.5 rounded-lg border border-border px-1.5 py-0.5 font-bold text-accent hover:bg-accent/10"
                  data-testid={`suggestion-${check.key}`}
                >
                  Usar {check.suggestion.value}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    )}
    {warnings.length > 0 && (
      <div className="rounded-xl border border-warning/40 bg-warning/10 p-3">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-warning">
          <LuTriangleAlert size={14} className="shrink-0" aria-hidden="true" />
          Aviso de contraste — o salvamento permanece disponível:
        </p>
        <ul className="space-y-2">
          {warnings.map(check => (
            <li key={check.key} className="text-xs text-text-secondary">
              <span className="font-bold">
                {check.leftLabel} × {check.rightLabel}:{' '}
              </span>
              {check.ratio}:1 (mínimo {check.minRatio}:1)
              {check.suggestion && (
                <button
                  type="button"
                  onClick={() => onApplySuggestion(check)}
                  className="ml-1.5 rounded-lg border border-border px-1.5 py-0.5 font-bold text-accent hover:bg-accent/10"
                  data-testid={`suggestion-${check.key}`}
                >
                  Usar {check.suggestion.value}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    )}
    {failing.length === 0 && warnings.length === 0 && (
      <p className="flex items-center gap-1.5 rounded-xl border border-success/40 bg-success/10 p-3 text-xs font-bold text-success">
        <LuCircleCheck size={14} className="shrink-0" aria-hidden="true" />
        Contraste aprovado (WCAG AA).
      </p>
    )}
    {dirty && (
      <p
        className="flex items-center gap-1.5 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs font-bold text-warning"
        data-testid="dirty-warning"
      >
        <LuTriangleAlert size={13} className="shrink-0" aria-hidden="true" />
        Alterações não salvas.
      </p>
    )}
  </div>
);

/**
 * Passo recolhível do formulário. No celular mostra título + resumo do que está
 * escolhido e abre/fecha com um toque; a partir de `lg` fica sempre aberto.
 * O conteúdo continua montado (só escondido por CSS), então nada perde estado.
 */
export const CollapsibleStep: React.FC<{
  id: string;
  step: number;
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ id, step, title, summary, open, onToggle, children }) => (
  <section className="rounded-2xl border border-border lg:rounded-none lg:border-0">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={`step-${id}`}
      id={`step-btn-${id}`}
      data-testid={`step-toggle-${id}`}
      className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left lg:pointer-events-none lg:hidden"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-bold text-accent">
        {step}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-text-primary">{title}</span>
        <span className="block truncate text-xs text-text-muted">{summary}</span>
      </span>
      <LuChevronDown
        size={18}
        aria-hidden="true"
        className={`shrink-0 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`}
      />
    </button>
    <div
      id={`step-${id}`}
      role="region"
      aria-labelledby={`step-btn-${id}`}
      className={`${open ? 'block' : 'hidden'} border-t border-border p-3 lg:block lg:border-0 lg:p-0`}
    >
      {children}
    </div>
  </section>
);
