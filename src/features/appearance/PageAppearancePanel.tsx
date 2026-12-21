import React, { useCallback, useMemo, useState } from 'react';
import type {
  PageTheme,
  PageThemeInput,
  PageThemeMode,
  PageThemeVariant,
  PageThemeVariantColors,
  UploadCoverOptions,
} from '../../infra/pageThemeApi';
import { pageThemeApi } from '../../infra/pageThemeApi';
import type { ShopSettings } from '../../types';
import { PAGE_THEME_COLOR_FIELDS, PAGE_THEME_DEFAULTS } from '../../shared/pageThemeDefaults';
import {
  evaluateThemeContrast,
  failingContrastChecks,
  generateVariantColors,
  type ContrastCheck,
} from '../../shared/pageThemeContrast';
import { useThemeOptional } from '../../contexts/ThemeContext';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ColorField } from './ColorField';
import { CoverUploader } from './CoverUploader';
import { ThemeHueControl } from './HueSlider';
import { LiveProfilePreview } from './LiveProfilePreview';
import { buildPreviewSettings } from './previewData';
import { ThemePreview } from './ThemePreview';
import {
  CollapsibleStep,
  PAGE_MODE_OPTIONS,
  PanelHeader,
  PresetPicker,
  SegmentedOptions,
} from './panelSections';
import { THEME_PRESETS, type ThemePreset } from './presets';
import { usePageTheme } from './usePageTheme';
import { getErrorMessage } from '../../utils/errorMessage';
import { hasUsableAccentContrast, isAccentContrastWarning } from './accentContrast';

interface PageAppearancePanelProps {
  barbershopId: string;
  shopName?: string;
  /** Settings reais do salão → prévia usa nome/endereço/modo verdadeiros. */
  settings?: ShopSettings | null;
  onNotify?: (message: string, type?: 'success' | 'error' | 'bot') => void;
}

/**
 * Rascunho: formato legado (cores planas) + variantes. `darkColors` é sempre
 * materializado e as cores planas espelham a variante escura (formato que o
 * backend mantém para leitores antigos/og-image).
 */
type Draft = Omit<PageThemeInput, 'darkColors'> & {
  darkColors: PageThemeVariantColors;
};

const DEFAULT_DARK: PageThemeVariantColors = {
  accentColor: PAGE_THEME_DEFAULTS.accentColor,
  backgroundColor: PAGE_THEME_DEFAULTS.backgroundColor,
  surfaceColor: PAGE_THEME_DEFAULTS.surfaceColor,
  textColor: PAGE_THEME_DEFAULTS.textColor,
  textMutedColor: PAGE_THEME_DEFAULTS.textMutedColor,
};

const DEFAULT_DRAFT: Draft = {
  ...PAGE_THEME_DEFAULTS,
  coverUrl: null,
  coverPublicId: null,
  coverFocalX: 50,
  coverFocalY: 50,
  coverWidth: null,
  coverHeight: null,
  mode: 'AUTO',
  lightColors: null,
  darkColors: { ...DEFAULT_DARK },
};

const COLOR_FIELDS = [
  ['accentColor', 'Cor de destaque'],
  ['textColor', 'Cor do texto'],
  ['backgroundColor', 'Cor do fundo'],
  ['surfaceColor', 'Cor dos cartões'],
  ['textMutedColor', 'Texto secundário'],
] as const;

type ColorFieldName = (typeof COLOR_FIELDS)[number][0];

/** Onde cada cor aparece, em linguagem comum (aparece sob o nome do campo). */
const COLOR_HINTS: Record<ColorFieldName, string> = {
  accentColor: 'Botões e detalhes em destaque',
  textColor: 'Títulos e textos principais',
  backgroundColor: 'Fundo da página',
  surfaceColor: 'Cartões e caixas',
  textMutedColor: 'Textos de apoio, menores',
};

const EDIT_VARIANT_OPTIONS = [
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
] as const;

interface PartitionedContrastChecks {
  failing: ContrastCheck[];
  accentWarnings: ContrastCheck[];
}

/**
 * Separa os erros bloqueantes dos avisos não bloqueantes do destaque. Texto,
 * texto secundário e botão continuam bloqueando o salvamento; um destaque com
 * pouco contraste gera apenas aviso porque a página usa o fallback legível.
 */
function partitionContrastChecks(checks: ContrastCheck[]): PartitionedContrastChecks {
  const failed = failingContrastChecks(checks);
  return {
    failing: failed.filter(check => !isAccentContrastWarning(check)),
    accentWarnings: failed.filter(check => isAccentContrastWarning(check)),
  };
}

const RADIUS_OPTIONS = [
  { value: 'squared', label: 'Reto' },
  { value: 'rounded', label: 'Arredondado' },
  { value: 'pill', label: 'Pill' },
] as const;

const BUTTON_OPTIONS = [
  { value: 'filled', label: 'Preenchido' },
  { value: 'outline', label: 'Contorno' },
] as const;

function toDraft(theme: PageTheme | null): Draft {
  if (!theme) return { ...DEFAULT_DRAFT };
  const darkColors: PageThemeVariantColors = theme.darkColors ?? {
    accentColor: theme.accentColor,
    backgroundColor: theme.backgroundColor,
    surfaceColor: theme.surfaceColor,
    textColor: theme.textColor,
    textMutedColor: theme.textMutedColor,
  };
  return {
    presetKey: theme.presetKey,
    // Cores planas = espelho da variante escura (formato legado).
    ...darkColors,
    radiusStyle: theme.radiusStyle,
    buttonStyle: theme.buttonStyle,
    coverOverlay: theme.coverOverlay,
    coverUrl: theme.coverUrl ?? null,
    coverPublicId: theme.coverPublicId ?? null,
    coverFocalX: theme.coverFocalX ?? 50,
    coverFocalY: theme.coverFocalY ?? 50,
    coverWidth: theme.coverWidth ?? null,
    coverHeight: theme.coverHeight ?? null,
    mode: theme.mode ?? 'AUTO',
    lightColors: theme.lightColors ?? null,
    darkColors,
  };
}

/** Chave só com campos visuais (presetKey é metadado e não conta como dirty). */
function draftKey(draft: Draft): string {
  return JSON.stringify([
    draft.accentColor,
    draft.backgroundColor,
    draft.surfaceColor,
    draft.textColor,
    draft.textMutedColor,
    draft.radiusStyle,
    draft.buttonStyle,
    draft.coverOverlay,
    draft.coverUrl,
    draft.coverPublicId,
    draft.coverFocalX,
    draft.coverFocalY,
    draft.mode,
    draft.darkColors,
    draft.lightColors,
  ]);
}

/** Modo da página persistido → variante forçada da prévia (null = Automático). */
function forcedVariantOf(mode: PageThemeMode | undefined): PageThemeVariant | null {
  if (mode === 'LIGHT') return 'light';
  if (mode === 'DARK') return 'dark';
  return null;
}

/** Aviso ao lado do seletor da prévia quando o Modo da página força o modo. */
function modeForcedNotice(mode: PageThemeMode | undefined): string | null {
  if (mode === 'LIGHT') return 'Esta página sempre aparece no modo claro.';
  if (mode === 'DARK') return 'Esta página sempre aparece no modo escuro.';
  return null;
}

/** Salvar tema + ações de capa (fora do componente para manter o corpo enxuto). */
function usePageThemeActions(options: {
  barbershopId: string;
  draft: Draft;
  canSave: boolean;
  applyTheme: (theme: PageTheme) => void;
  onNotify?: PageAppearancePanelProps['onNotify'];
}) {
  const { barbershopId, draft, canSave, applyTheme, onNotify } = options;
  const [saving, setSaving] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);

  const save = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const darkColors = draft.darkColors;
      const lightColors =
        draft.lightColors ?? generateVariantColors(darkColors.accentColor, 'light');
      const matchedPreset = THEME_PRESETS.find(
        p =>
          PAGE_THEME_COLOR_FIELDS.every(field => p.dark[field] === darkColors[field]) &&
          PAGE_THEME_COLOR_FIELDS.every(field => p.light[field] === lightColors[field])
      );
      const payload: PageThemeInput = {
        presetKey: matchedPreset?.key ?? null,
        // Cores planas: espelho legado do darkColors.
        ...darkColors,
        radiusStyle: draft.radiusStyle,
        buttonStyle: draft.buttonStyle,
        coverOverlay: draft.coverOverlay,
        coverFocalX: draft.coverFocalX ?? 50,
        coverFocalY: draft.coverFocalY ?? 50,
        mode: draft.mode ?? 'AUTO',
        darkColors,
        lightColors,
      };
      const saved = await pageThemeApi.update(barbershopId, payload);
      applyTheme(saved);
      onNotify?.('Aparência salva');
    } catch (err) {
      onNotify?.(getErrorMessage(err, 'Não foi possível salvar a aparência.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const uploadCover = async (file: File, options?: UploadCoverOptions) => {
    setCoverBusy(true);
    try {
      const updated = await pageThemeApi.uploadCover(barbershopId, file, options);
      applyTheme(updated);
      onNotify?.('Capa enviada com sucesso!');
    } catch (err) {
      onNotify?.(getErrorMessage(err, 'Não foi possível enviar a capa.'), 'error');
      throw err;
    } finally {
      setCoverBusy(false);
    }
  };

  const deleteCover = async () => {
    setCoverBusy(true);
    try {
      const updated = await pageThemeApi.deleteCover(barbershopId);
      applyTheme(updated);
      onNotify?.('Capa removida.');
    } catch (err) {
      onNotify?.(getErrorMessage(err, 'Não foi possível remover a capa.'), 'error');
      throw err;
    } finally {
      setCoverBusy(false);
    }
  };

  return { saving, coverBusy, save, uploadCover, deleteCover };
}

type StepId = 'mode' | 'palette' | 'colors' | 'shape' | 'cover';

/** Coluna esquerda: passos (modo, paleta, cores, cantos/botões, capa) — acordeão no celular. */
const AppearanceSettingsColumn: React.FC<{
  draft: Draft;
  activeColors: PageThemeVariantColors;
  variant: PageThemeVariant;
  onPatch: (partial: Partial<Draft>) => void;
  onColorChange: (field: ColorFieldName, value: string) => void;
  /** Escolhe qual modo (claro/escuro) está sendo ajustado nas cores. */
  onVariantChange: (variant: PageThemeVariant) => void;
  /** O Modo da página fixa claro/escuro: só esse modo é ajustável. */
  variantLocked: boolean;
  coverBusy: boolean;
  onCoverUpload: (file: File, options?: UploadCoverOptions) => Promise<void>;
  onCoverDelete: () => Promise<void>;
}> = ({
  draft,
  activeColors,
  variant,
  onPatch,
  onColorChange,
  onVariantChange,
  variantLocked,
  coverBusy,
  onCoverUpload,
  onCoverDelete,
}) => {
  // Celular: um passo aberto por vez (os demais mostram só o resumo).
  const [openStep, setOpenStep] = useState<StepId | null>('palette');
  // Celular: amostra de cor selecionada → só o editor dela fica visível
  // (`hidden sm:block` nos demais; todos continuam montados no DOM).
  const [activeColorField, setActiveColorField] = useState<ColorFieldName>('accentColor');
  const toggle = (id: StepId) => setOpenStep(prev => (prev === id ? null : id));
  const label = (opts: readonly { value: string; label: string }[], value: string) =>
    opts.find(o => o.value === value)?.label ?? '';
  const presetLabel = THEME_PRESETS.find(p => p.key === draft.presetKey)?.label ?? 'Personalizada';
  const modeSummary =
    draft.mode === 'LIGHT'
      ? 'Sempre claro'
      : draft.mode === 'DARK'
        ? 'Sempre escuro'
        : 'Automático · segue o celular do cliente';
  // Padrão = escuro padrão + claro gerado (null) ou o claro da paleta Esmeralda (mesmo visual).
  const sameColors = (a: PageThemeVariantColors, b: PageThemeVariantColors) =>
    PAGE_THEME_COLOR_FIELDS.every(field => a[field] === b[field]);
  const esmeraldaLight = THEME_PRESETS.find(p => p.key === 'esmeralda')?.light;
  const isDefaultColors =
    sameColors(draft.darkColors, DEFAULT_DARK) &&
    (draft.lightColors === null ||
      draft.lightColors === undefined ||
      (esmeraldaLight !== undefined && sameColors(draft.lightColors, esmeraldaLight)));

  return (
    <div className="min-w-0 space-y-3 lg:space-y-6">
      <CollapsibleStep
        id="palette"
        step={1}
        title="Escolha o estilo"
        summary={presetLabel}
        help="É a primeira coisa a mudar: arraste a barra de cores ou toque num estilo pronto."
        open={openStep === 'palette'}
        onToggle={() => toggle('palette')}
      >
        <div className="space-y-5">
          <ThemeHueControl
            activeAccent={activeColors.accentColor}
            isDefault={isDefaultColors}
            onReset={() =>
              onPatch({
                ...DEFAULT_DARK,
                darkColors: { ...DEFAULT_DARK },
                lightColors: null,
                presetKey: PAGE_THEME_DEFAULTS.presetKey,
              })
            }
            onApply={(dark, light) =>
              onPatch({
                // Cores planas espelham a variante escura (formato legado).
                ...dark,
                darkColors: dark,
                lightColors: light,
                presetKey: null,
              })
            }
          />
          <PresetPicker
            selectedKey={draft.presetKey}
            variant={variant}
            onPick={(preset: ThemePreset) =>
              onPatch({
                // Cores planas espelham a variante escura (formato legado).
                ...preset.dark,
                darkColors: preset.dark,
                lightColors: preset.light,
                presetKey: preset.key,
                radiusStyle: preset.radiusStyle,
                buttonStyle: preset.buttonStyle,
              })
            }
          />
        </div>
      </CollapsibleStep>

      <CollapsibleStep
        id="cover"
        step={2}
        title="Foto de capa"
        summary={draft.coverUrl ? 'Capa enviada' : 'Sem capa · toque para adicionar'}
        help="É a foto grande no topo do seu perfil. Uma foto do seu salão deixa tudo mais bonito."
        open={openStep === 'cover'}
        onToggle={() => toggle('cover')}
      >
        <CoverUploader
          coverUrl={draft.coverUrl ?? null}
          overlay={draft.coverOverlay}
          onOverlayChange={value => onPatch({ coverOverlay: value })}
          onUpload={onCoverUpload}
          onDelete={onCoverDelete}
          focalX={draft.coverFocalX ?? 50}
          focalY={draft.coverFocalY ?? 50}
          onFocalChange={(x, y) => onPatch({ coverFocalX: x, coverFocalY: y })}
          coverWidth={draft.coverWidth ?? null}
          coverHeight={draft.coverHeight ?? null}
          disabled={coverBusy}
        />
      </CollapsibleStep>

      <CollapsibleStep
        id="mode"
        step={3}
        title="Claro ou escuro"
        summary={modeSummary}
        help="Escolha se o perfil aparece com fundo claro ou escuro. No Automático, cada cliente vê conforme o modo do próprio celular."
        open={openStep === 'mode'}
        onToggle={() => toggle('mode')}
      >
        <SegmentedOptions
          legend="Modo da página"
          options={PAGE_MODE_OPTIONS}
          value={draft.mode ?? 'AUTO'}
          onChange={value => onPatch({ mode: value as PageThemeMode })}
          testIdPrefix="mode"
        />
      </CollapsibleStep>

      <CollapsibleStep
        id="shape"
        step={4}
        title="Formato dos botões"
        summary={`${label(RADIUS_OPTIONS, draft.radiusStyle)} · ${label(BUTTON_OPTIONS, draft.buttonStyle)}`}
        help="Deixe os cantos mais retos ou mais arredondados e escolha botões cheios ou só com contorno."
        open={openStep === 'shape'}
        onToggle={() => toggle('shape')}
      >
        <div className="flex min-w-0 flex-col gap-5">
          <SegmentedOptions
            legend="Cantos"
            options={RADIUS_OPTIONS}
            value={draft.radiusStyle}
            onChange={value => onPatch({ radiusStyle: value as Draft['radiusStyle'] })}
            testIdPrefix="radius"
          />
          <SegmentedOptions
            legend="Botões"
            options={BUTTON_OPTIONS}
            value={draft.buttonStyle}
            onChange={value => onPatch({ buttonStyle: value as Draft['buttonStyle'] })}
            testIdPrefix="button"
          />
        </div>
      </CollapsibleStep>

      <CollapsibleStep
        id="colors"
        step={5}
        title="Ajustar cada cor (opcional)"
        summary="Para quem quer controle total"
        help="Só mexa aqui se quiser escolher cada cor do seu jeito. Se não, os passos acima já resolvem."
        open={openStep === 'colors'}
        onToggle={() => toggle('colors')}
      >
        {variantLocked ? (
          <p className="mb-3 text-xs text-text-muted" data-testid="editing-variant">
            Seu perfil fica sempre no modo {variant === 'light' ? 'claro' : 'escuro'}, então é esse
            modo que você ajusta.
          </p>
        ) : (
          <div className="mb-4" data-testid="editing-variant">
            <SegmentedOptions
              legend="Qual modo você quer ajustar?"
              options={EDIT_VARIANT_OPTIONS}
              value={variant}
              onChange={value => onVariantChange(value === 'light' ? 'light' : 'dark')}
              testIdPrefix="edit-variant"
            />
            {variant === 'light' && !draft.lightColors && (
              <p className="mt-2 text-xs text-text-muted">
                O modo claro foi criado a partir da sua cor principal.
              </p>
            )}
          </div>
        )}
        {/* Celular: grade de amostras (bolinha + nome + hex). Tocar numa amostra
            abre SÓ o editor daquela cor; do `sm` em diante todos os campos
            aparecem e as amostras somem. */}
        <div
          role="group"
          aria-label="Escolha a cor para editar"
          className="mb-3 grid grid-cols-2 gap-2 sm:hidden"
        >
          {COLOR_FIELDS.map(([field, fieldLabel]) => {
            const selected = activeColorField === field;
            return (
              <button
                key={field}
                type="button"
                aria-pressed={selected}
                onClick={() => setActiveColorField(field)}
                data-testid={`color-sample-${field}`}
                className={`flex min-h-14 min-w-0 flex-col items-start gap-1 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                  selected
                    ? 'border-accent bg-accent/10 ring-1 ring-accent'
                    : 'border-border bg-surface text-text-secondary hover:border-border-strong hover:bg-surface-2'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-4 w-4 shrink-0 rounded-full ring-1 ring-black/15 dark:ring-white/20"
                    style={{ backgroundColor: activeColors[field] }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 text-xs font-bold leading-tight text-text-primary">
                    {fieldLabel}
                  </span>
                </span>
                <span className="font-mono text-xs uppercase text-text-muted">
                  {activeColors[field]}
                </span>
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6">
          {COLOR_FIELDS.map(([field, fieldLabel]) => (
            <div
              key={field}
              className={activeColorField === field ? undefined : 'hidden sm:block'}
              data-testid={`color-editor-${field}`}
            >
              <ColorField
                label={fieldLabel}
                hint={COLOR_HINTS[field]}
                value={activeColors[field]}
                onChange={value => onColorChange(field, value)}
                warning={
                  field === 'accentColor' && !hasUsableAccentContrast(activeColors)
                    ? 'Essa cor tem pouco contraste com o fundo'
                    : undefined
                }
              />
            </div>
          ))}
        </div>
      </CollapsibleStep>
    </div>
  );
};


/**
 * Painel "Aparência da página" (aba Link Público). Formulário + preview ao vivo.
 * A variante em edição (activeMode) segue AUTOMATICAMENTE o tema do app; o
 * seletor da prévia é um override opcional ("Auto" = seguindo o app) e o Modo
 * da página (AUTO/LIGHT/DARK) continua sendo a única configuração persistida.
 * Salvar fica BLOQUEADO enquanto qualquer variante tiver texto/texto do botão
 * reprovado no contraste WCAG AA (mesma validação do back). Destaque com
 * pouco contraste é apenas aviso; sugestões em 1 clique corrigem a variante
 * ativa.
 */
export const PageAppearancePanel: React.FC<PageAppearancePanelProps> = ({
  barbershopId,
  shopName = 'Seu salão',
  settings,
  onNotify,
}) => {
  const { theme: savedTheme, loading, applyTheme } = usePageTheme(barbershopId);
  const themeContext = useThemeOptional();
  const [draft, setDraft] = useState<Draft>(() => toDraft(savedTheme));
  const [prevSaved, setPrevSaved] = useState(savedTheme);
  const [confirmRestore, setConfirmRestore] = useState(false);
  // Prévia em tela cheia: estado controlado aqui para o botão "Ver prévia"
  // (barra de ações, só abaixo de lg) abrir o MESMO modal do botão da coluna.
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  // Tema do app (ThemeContext, já resolvido) — fonte única do modo automático.
  // Sem ThemeProvider (testes/isolamento) cai em 'dark' — igual ao visual
  // atual da página pública.
  const appTheme: PageThemeVariant = themeContext?.resolvedTheme ?? 'dark';
  // Override manual do editor (só conferência, NUNCA persistido): null =
  // seguir o tema do app. Zerado quando o tema do app ou o Modo muda (ver
  // ajuste de render logo abaixo).
  const [previewOverride, setPreviewOverride] = useState<PageThemeVariant | null>(null);

  // Tema salvo mudou (carga inicial, salvar, upload de capa): reseta o rascunho.
  if (prevSaved !== savedTheme) {
    setPrevSaved(savedTheme);
    setDraft(toDraft(savedTheme));
  }

  // Modo da página (config persistida) força a variante da prévia.
  const pageModeForced = forcedVariantOf(draft.mode);

  // Ajuste durante o render (padrão React de estado derivado, sem effect):
  // trocar o tema do app (lua/sol) ou o Modo da página zera o override
  // manual para TUDO seguir o automático — valores digitados no rascunho
  // de cores não são tocados.
  const [prevFollow, setPrevFollow] = useState<
    readonly [PageThemeVariant, PageThemeVariant | null]
  >([appTheme, pageModeForced]);
  if (prevFollow[0] !== appTheme || prevFollow[1] !== pageModeForced) {
    setPrevFollow([appTheme, pageModeForced]);
    setPreviewOverride(null);
  }

  // ÚNICA variante usada por prévia, chips, campos de cor, rótulo e validações.
  const activeMode: PageThemeVariant = previewOverride ?? pageModeForced ?? appTheme;

  const activeColors: PageThemeVariantColors = useMemo(() => {
    if (activeMode === 'dark') return draft.darkColors;
    return draft.lightColors ?? generateVariantColors(draft.darkColors.accentColor, 'light');
  }, [activeMode, draft]);

  const otherColors: PageThemeVariantColors = useMemo(() => {
    if (activeMode === 'dark') {
      return draft.lightColors ?? generateVariantColors(draft.darkColors.accentColor, 'light');
    }
    return draft.darkColors;
  }, [activeMode, draft]);

  const activeContrast = useMemo(
    () => partitionContrastChecks(evaluateThemeContrast(activeColors)),
    [activeColors]
  );
  const otherContrast = useMemo(
    () => partitionContrastChecks(evaluateThemeContrast(otherColors)),
    [otherColors]
  );
  const { failing, accentWarnings } = activeContrast;
  const { failing: failingOther, accentWarnings: otherAccentWarnings } = otherContrast;
  const hasContrastIssues = failing.length > 0 || failingOther.length > 0;
  const dirty = draftKey(draft) !== draftKey(toDraft(savedTheme));

  const { saving, coverBusy, save, uploadCover, deleteCover } = usePageThemeActions({
    barbershopId,
    draft,
    canSave: !hasContrastIssues && dirty,
    applyTheme,
    onNotify,
  });

  const disabledReason = saving
    ? 'Salvando as alterações…'
    : failing.length > 0
      ? 'Corrija o contraste insuficiente (WCAG AA) para salvar.'
      : failingOther.length > 0
        ? `A variante ${activeMode === 'dark' ? 'clara' : 'escura'} tem contraste insuficiente (WCAG AA).`
        : !dirty
          ? 'Nenhuma alteração para salvar.'
          : undefined;

  const patch = useCallback((partial: Partial<Draft>) => {
    setDraft(prev => ({ ...prev, ...partial }));
  }, []);

  /** Edição de cor: aplicada na variante ativa; a plana espelha o escuro. */
  const patchActiveColor = useCallback(
    (field: ColorFieldName, value: string) => {
      setDraft(prev => {
        if (activeMode === 'dark') {
          const darkColors = { ...prev.darkColors, [field]: value };
          return { ...prev, darkColors, [field]: value };
        }
        const lightColors = {
          ...(prev.lightColors ?? generateVariantColors(prev.darkColors.accentColor, 'light')),
          [field]: value,
        };
        return { ...prev, lightColors };
      });
    },
    [activeMode]
  );

  const applySuggestion = (check: ContrastCheck) => {
    if (check.suggestion) patchActiveColor(check.suggestion.field, check.suggestion.value);
  };

  if (loading) {
    return (
      <section
        aria-busy="true"
        className="animate-pulse rounded-2xl border border-border bg-surface p-6"
      >
        <div className="h-4 w-48 rounded bg-surface-2" />
        <div className="mt-4 h-64 rounded-xl bg-surface-2" />
      </section>
    );
  }

  const previewTheme = {
    ...activeColors,
    radiusStyle: draft.radiusStyle,
    buttonStyle: draft.buttonStyle,
    coverOverlay: draft.coverOverlay,
    coverUrl: draft.coverUrl,
    coverFocalX: draft.coverFocalX,
    coverFocalY: draft.coverFocalY,
    coverWidth: draft.coverWidth,
    coverHeight: draft.coverHeight,
  };

  return (
    <section
      aria-labelledby="appearance-title"
      className="flex flex-col rounded-2xl border border-border bg-surface p-3 sm:p-6"
    >
      <PanelHeader
        saving={saving}
        dirty={dirty}
        canSave={!hasContrastIssues && dirty && !saving}
        disabledReason={disabledReason}
        onPreview={() => setPreviewFullscreen(true)}
        livePreview={
          <LiveProfilePreview
            theme={previewTheme}
            variant={activeMode}
            settings={buildPreviewSettings(settings, shopName)}
            salonId={barbershopId}
            coverBusy={coverBusy}
          />
        }
        onRestore={() => setConfirmRestore(true)}
        onSave={() => void save()}
      />

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(400px,460px)] xl:grid-cols-[minmax(0,1fr)_minmax(460px,520px)]">
        <AppearanceSettingsColumn
          draft={draft}
          activeColors={activeColors}
          variant={activeMode}
          onPatch={patch}
          onColorChange={patchActiveColor}
          onVariantChange={next => setPreviewOverride(next)}
          variantLocked={pageModeForced !== null}
          coverBusy={coverBusy}
          onCoverUpload={uploadCover}
          onCoverDelete={deleteCover}
        />

        <ThemePreview
          theme={previewTheme}
          shopName={shopName}
          settings={settings}
          slug={barbershopId}
          coverBusy={coverBusy}
          variant={activeMode}
          onVariantChange={next => setPreviewOverride(next)}
          variantLocked={pageModeForced !== null}
          autoActive={previewOverride === null && pageModeForced === null}
          onAuto={() => setPreviewOverride(null)}
          modeNotice={modeForcedNotice(draft.mode)}
          failing={failing}
          warnings={accentWarnings}
          otherFailing={failingOther}
          otherWarnings={otherAccentWarnings}
          dirty={dirty}
          onApplySuggestion={applySuggestion}
          fullscreenOpen={previewFullscreen}
          onFullscreenOpenChange={setPreviewFullscreen}
        />
      </div>

      <ConfirmDialog
        open={confirmRestore}
        title="Restaurar aparência padrão?"
        message="Cores, cantos e botões voltam ao visual padrão do Agenda Já. A capa enviada é mantida."
        confirmLabel="Restaurar"
        onConfirm={() => {
          setDraft(prev => ({
            ...DEFAULT_DRAFT,
            coverUrl: prev.coverUrl,
            coverPublicId: prev.coverPublicId,
            // Restaurar padrão zera o enquadramento junto com as cores.
            coverFocalX: 50,
            coverFocalY: 50,
            coverWidth: prev.coverWidth ?? null,
            coverHeight: prev.coverHeight ?? null,
          }));
          setConfirmRestore(false);
        }}
        onCancel={() => setConfirmRestore(false)}
      />
    </section>
  );
};

export default PageAppearancePanel;
