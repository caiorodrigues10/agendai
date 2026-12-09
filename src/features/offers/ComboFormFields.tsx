import React from 'react';
import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { ComboFormData } from '../../schemas.offers';
import { Service } from '../../types';
import { formatCurrencyBRL, formatDecimalPtBr, parseDecimalPtBr } from '../../utils/formatters';

/**
 * Campos do formulário de combo (dono).
 *
 * Ficam **fora** do `ComboForm` de propósito: o formulário principal carrega
 * a lógica (react-hook-form, payload, chamada da API) e esta parte é só a
 * apresentação. A separação mantém cada função dentro do limite de linhas do
 * lint do painel (`max-lines-per-function`) sem virar um arquivo gigante.
 */

const PRICE_MODES = [
  { id: 'FIXED', label: 'Preço fixo' },
  { id: 'PERCENT', label: 'Desconto %' },
] as const;

export interface ComboFormFieldsProps {
  register: UseFormRegister<ComboFormData>;
  control: Control<ComboFormData>;
  errors: FieldErrors<ComboFormData>;
  setValue: UseFormSetValue<ComboFormData>;
  services: Service[];
  priceMode: ComboFormData['priceMode'];
  selectedIds: string[];
  listPrice: number;
  estimatedPrice: number;
  discountPercent: number;
  onToggleService: (serviceId: string) => void;
  /** Valor atual do campo de nome (para saber se a sugestão difere). */
  name: string;
  /** Nome sugerido a partir dos serviços marcados. */
  suggestedName: string;
  /** Aplica o nome sugerido no campo de nome. */
  onApplySuggestedName: () => void;
  /** Notifica cada digitação no campo de nome. */
  onNameInput: (value: string) => void;
}

/** Nome e descrição do combo. */
const ComboBasicsFields: React.FC<{
  register: UseFormRegister<ComboFormData>;
  errors: FieldErrors<ComboFormData>;
  name: string;
  suggestedName: string;
  onApplySuggestedName: () => void;
  onNameInput: (value: string) => void;
}> = ({ register, errors, name, suggestedName, onApplySuggestedName, onNameInput }) => {
  const nameField = register('name');
  const showSuggestion = suggestedName !== '' && suggestedName !== name;
  return (
    <>
      <Field label="Nome do combo" error={errors.name?.message}>
        <input
          type="text"
          placeholder="Ex.: Corte + Barba"
          aria-label="Nome do combo"
          {...nameField}
          onChange={event => {
            nameField.onChange(event);
            onNameInput(event.target.value);
          }}
          className={errors.name ? FIELD_CONTROL.replace('border-input-border', 'border-danger') : FIELD_CONTROL}
        />
      </Field>

      {showSuggestion && (
        <button
          type="button"
          onClick={onApplySuggestedName}
          className="inline-flex min-h-11 w-full items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-left text-xs font-bold text-accent hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:w-auto"
        >
          Usar nome sugerido: {suggestedName}
        </button>
      )}

      {/* Leitor de tela: a sugestão acompanha a seleção de serviços. */}
      <p aria-live="polite" className="sr-only">
        {suggestedName ? `Nome sugerido: ${suggestedName}` : ''}
      </p>

      <Field label="Descrição (opcional)" error={errors.description?.message}>
        <textarea
          rows={2}
          placeholder="Explique o que o combo inclui"
          aria-label="Descrição do combo"
          {...register('description')}
          className={FIELD_CONTROL}
        />
      </Field>
    </>
  );
};

/** Como definir o preço: fixo ou desconto percentual sobre a tabela. */
const ComboPriceModePicker: React.FC<{
  priceMode: ComboFormData['priceMode'];
  onChange: (mode: ComboFormData['priceMode']) => void;
}> = ({ priceMode, onChange }) => (
  <fieldset className="space-y-2">
    <legend className="mb-1.5 text-sm font-medium text-text-secondary">
      Como definir o preço
    </legend>
    <div className="grid grid-cols-2 gap-2">
      {PRICE_MODES.map(option => (
        <label
          key={option.id}
          className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${priceMode === option.id
              ? 'border-accent bg-accent/15 text-text-primary'
              : 'border-border text-text-secondary hover:bg-surface-2'
            }`}
        >
          <input
            type="radio"
            value={option.id}
            checked={priceMode === option.id}
            onChange={() => onChange(option.id)}
            className="h-4 w-4 accent-[var(--color-accent)]"
          />
          {option.label}
        </label>
      ))}
    </div>
  </fieldset>
);

/**
 * Preço fixo **ou** desconto percentual — conforme o modo escolhido.
 *
 * Os dois valores são independentes: trocar de modo só re-renderiza o campo
 * do modo ativo (nada é zerado nem convertido). O preço fixo é texto para
 * aceitar vírgula e ponto, formatando 2 casas no `onBlur` ("52,5" → "52,50").
 *
 * Cada `Field` tem `key` própria para o React não reaproveitar o mesmo
 * `<input>` entre os modos (isso fazia o valor digitado vazar de um para o outro).
 */
const ComboPriceField: React.FC<{
  priceMode: ComboFormData['priceMode'];
  register: UseFormRegister<ComboFormData>;
  errors: FieldErrors<ComboFormData>;
  setValue: UseFormSetValue<ComboFormData>;
}> = ({ priceMode, register, errors, setValue }) => {
  if (priceMode !== 'FIXED') {
    return (
      <Field
        key="discountPercent"
        label="Desconto (%)"
        hint="Aplicado sobre a soma dos preços de tabela dos serviços."
        error={errors.discountPercent?.message}
      >
        <input
          type="number"
          step="0.01"
          min="0"
          max="100"
          inputMode="decimal"
          placeholder="10"
          aria-label="Desconto percentual do combo"
          {...register('discountPercent')}
          className={
            errors.discountPercent
              ? FIELD_CONTROL.replace('border-input-border', 'border-danger')
              : FIELD_CONTROL
          }
        />
      </Field>
    );
  }

  const priceField = register('comboPrice');
  return (
    <Field
      key="comboPrice"
      label="Preço do combo (R$)"
      hint="O valor final dos serviços rateados é calculado pelo servidor."
      error={errors.comboPrice?.message}
    >
      <input
        type="text"
        inputMode="decimal"
        placeholder="0,00"
        aria-label="Preço do combo em reais"
        {...priceField}
        onBlur={event => {
          priceField.onBlur(event);
          // "52,5" → "52,50": 2 casas no padrão pt-BR ao sair do campo.
          const parsed = parseDecimalPtBr(event.target.value);
          if (!Number.isNaN(parsed) && parsed >= 0) {
            setValue('comboPrice', formatDecimalPtBr(parsed), {
              shouldDirty: true,
              shouldValidate: true,
            });
          }
        }}
        className={
          errors.comboPrice
            ? FIELD_CONTROL.replace('border-input-border', 'border-danger')
            : FIELD_CONTROL
        }
      />
    </Field>
  );
};

/** Serviços do combo (ids apenas — o preço é do servidor). */
const ComboServicesPicker: React.FC<{
  control: Control<ComboFormData>;
  errors: FieldErrors<ComboFormData>;
  services: Service[];
  selectedIds: string[];
  onToggleService: (serviceId: string) => void;
}> = ({ control, errors, services, selectedIds, onToggleService }) => (
  <Controller
    control={control}
    name="serviceIds"
    /* O valor vem do `watch` (lista escolhida) e muda por `setValue`. */
    render={() => (
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-text-secondary">
          Serviços do combo <span className="text-text-muted">(mínimo 2)</span>
        </legend>
        {errors.serviceIds?.message && (
          <p role="alert" className="mb-1.5 text-xs text-danger">
            {errors.serviceIds.message}
          </p>
        )}
        {/* Sem scroller próprio: a lista cresce e quem rola é o corpo do sheet
            (a lista interna roubava a roda do mouse e travava o modal). */}
        <div className="space-y-1 rounded-xl border border-border p-2">
          {services.length === 0 && (
            <p className="px-2 py-3 text-xs text-text-muted">
              Cadastre serviços antes de criar um combo.
            </p>
          )}
          {services.map(service => {
            const checked = selectedIds.includes(service.id);
            return (
              <label
                key={service.id}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors ${checked ? 'bg-accent/10 text-text-primary' : 'text-text-secondary hover:bg-surface-2'
                  }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleService(service.id)}
                    className="h-4 w-4 shrink-0 accent-[var(--color-accent)]"
                  />
                  <span className="truncate">{service.name}</span>
                </span>
                <span className="shrink-0 text-xs text-text-muted">
                  {formatCurrencyBRL(service.price)}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    )}
  />
);

/** Janela de validade e ativação do combo. */
const ComboValidityFields: React.FC<{
  register: UseFormRegister<ComboFormData>;
  errors: FieldErrors<ComboFormData>;
}> = ({ register, errors }) => (
  <>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Válido de (opcional)" error={errors.validFrom?.message}>
        <input
          type="datetime-local"
          aria-label="Início da validade do combo"
          {...register('validFrom')}
          className={FIELD_CONTROL}
        />
      </Field>
      <Field label="Válido até (opcional)" error={errors.validUntil?.message}>
        <input
          type="datetime-local"
          aria-label="Fim da validade do combo"
          {...register('validUntil')}
          className={errors.validUntil ? FIELD_CONTROL.replace('border-input-border', 'border-danger') : FIELD_CONTROL}
        />
      </Field>
    </div>

    <label className="flex cursor-pointer items-center gap-2 text-sm text-text-secondary">
      <input
        type="checkbox"
        {...register('isActive')}
        className="h-4 w-4 accent-[var(--color-accent)]"
      />
      Combo ativo (visível na agenda pública)
    </label>
  </>
);

/**
 * Prévia do preço — "Total de tabela → Preço final (economia)", com base nos
 * serviços marcados. Apenas informativa: o servidor decide o valor final.
 */
const ComboPricePreview: React.FC<{
  listPrice: number;
  estimatedPrice: number;
  discountPercent: number;
  priceMode: ComboFormData['priceMode'];
}> = ({ listPrice, estimatedPrice, discountPercent, priceMode }) => {
  const savings = listPrice - estimatedPrice;
  return (
    <div className="rounded-xl border border-border bg-surface p-3 text-xs text-text-secondary">
      <p>
        Total de tabela <strong>{formatCurrencyBRL(listPrice)}</strong> → Preço final{' '}
        <strong>{formatCurrencyBRL(estimatedPrice)}</strong>
        {priceMode === 'PERCENT' && ` (${discountPercent || 0}% de desconto)`}
        {savings > 0 && <> (economia {formatCurrencyBRL(savings)})</>}
      </p>
      <p className="mt-1 text-text-muted">
        O servidor recalcula tudo no agendamento e registra o snapshot de preço.
      </p>
    </div>
  );
};

/** Conteúdo do formulário de combo (sem o `ModalShell`). */
export const ComboFormFields: React.FC<ComboFormFieldsProps> = ({
  register,
  control,
  errors,
  setValue,
  services,
  priceMode,
  selectedIds,
  listPrice,
  estimatedPrice,
  discountPercent,
  onToggleService,
  name,
  suggestedName,
  onApplySuggestedName,
  onNameInput,
}) => (
  <div className="space-y-4">
    <ComboBasicsFields
      register={register}
      errors={errors}
      name={name}
      suggestedName={suggestedName}
      onApplySuggestedName={onApplySuggestedName}
      onNameInput={onNameInput}
    />

    <ComboPriceModePicker
      priceMode={priceMode}
      onChange={mode => {
        if (mode === priceMode) return;
        // Só troca o modo. Os dois valores (comboPrice e discountPercent) ficam
        // guardados no formulário; o envio manda apenas o do modo ativo.
        setValue('priceMode', mode);
      }}
    />
    <ComboPriceField
      priceMode={priceMode}
      register={register}
      errors={errors}
      setValue={setValue}
    />

    <ComboServicesPicker
      control={control}
      errors={errors}
      services={services}
      selectedIds={selectedIds}
      onToggleService={onToggleService}
    />

    <ComboValidityFields register={register} errors={errors} />

    {selectedIds.length > 0 && (
      <ComboPricePreview
        listPrice={listPrice}
        estimatedPrice={estimatedPrice}
        discountPercent={discountPercent}
        priceMode={priceMode}
      />
    )}
  </div>
);