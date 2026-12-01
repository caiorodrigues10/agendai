import React from 'react';
import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { PromotionFormData } from '../../schemas.offers';
import { PromotionChannel, PromotionScope, PromotionType } from '../../infra/offersApi';

/**
 * Campos do formulário de promoção (dono).
 *
 * Separados do `PromotionForm` (que carrega a lógica) para manter cada
 * função dentro do limite de linhas do lint do painel.
 */

export const SCOPES: { id: PromotionScope; label: string; hint: string }[] = [
  { id: 'ALL', label: 'Tudo', hint: 'Aplica em serviços e combos' },
  { id: 'SERVICES', label: 'Serviços', hint: 'Só nos serviços escolhidos' },
  { id: 'CATEGORIES', label: 'Categorias', hint: 'Só nas categorias escolhidas' },
  { id: 'COMBOS', label: 'Combos', hint: 'Só nos combos escolhidos' },
];

export const WEEKDAYS: { value: number; label: string }[] = [
  { value: 0, label: 'Dom' },
  { value: 1, label: 'Seg' },
  { value: 2, label: 'Ter' },
  { value: 3, label: 'Qua' },
  { value: 4, label: 'Qui' },
  { value: 5, label: 'Sex' },
  { value: 6, label: 'Sáb' },
];

const DISCOUNT_TYPES: { id: PromotionType; label: string }[] = [
  { id: 'PERCENT', label: 'Percentual (%)' },
  { id: 'FIXED', label: 'Valor fixo (R$)' },
];

const CHANNEL_OPTIONS: { id: PromotionChannel; label: string }[] = [
  { id: 'PUBLIC', label: 'Agenda pública' },
  { id: 'OWNER', label: 'Painel do dono' },
];

export interface TargetOption {
  id: string;
  label: string;
}

/** Identificação da promoção: nome, descrição e código do cupom. */
const PromotionIdentityFields: React.FC<{
  register: UseFormRegister<PromotionFormData>;
  errors: FieldErrors<PromotionFormData>;
}> = ({ register, errors }) => (
  <>
    <Field label="Nome da promoção" error={errors.name?.message}>
      <input
        type="text"
        placeholder="Ex.: 20% na primeira visita"
        aria-label="Nome da promoção"
        {...register('name')}
        className={errors.name ? FIELD_CONTROL.replace('border-input-border', 'border-danger') : FIELD_CONTROL}
      />
    </Field>

    <Field label="Descrição (opcional)" error={errors.description?.message}>
      <textarea
        rows={2}
        placeholder="Explique as condições"
        aria-label="Descrição da promoção"
        {...register('description')}
        className={FIELD_CONTROL}
      />
    </Field>

    <Field
      label="Cupom (opcional)"
      hint="Sem código, a promoção é aplicada automaticamente."
      error={errors.code?.message}
    >
      <input
        type="text"
        placeholder="Ex.: PRIMEIRACOMPRA"
        autoCapitalize="characters"
        aria-label="Código do cupom"
        {...register('code')}
        className={errors.code ? FIELD_CONTROL.replace('border-input-border', 'border-danger') : FIELD_CONTROL}
      />
    </Field>
  </>
);

/** Tipo do desconto (percentual ou valor fixo) e o valor. */
const PromotionDiscountFields: React.FC<{
  type: PromotionType;
  register: UseFormRegister<PromotionFormData>;
  errors: FieldErrors<PromotionFormData>;
  onTypeChange: (type: PromotionType) => void;
}> = ({ type, register, errors, onTypeChange }) => (
  <>
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium text-text-secondary">
        Tipo de desconto
      </legend>
      <div className="grid grid-cols-2 gap-2">
        {DISCOUNT_TYPES.map(option => (
          <label
            key={option.id}
            className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
              type === option.id
                ? 'border-accent bg-accent/15 text-text-primary'
                : 'border-border text-text-secondary hover:bg-surface-2'
            }`}
          >
            <input
              type="radio"
              value={option.id}
              checked={type === option.id}
              onChange={() => onTypeChange(option.id)}
              className="h-4 w-4 accent-[var(--color-accent)]"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>

    <Field
      label={type === 'PERCENT' ? 'Desconto (%)' : 'Desconto (R$)'}
      error={errors.value?.message}
    >
      <input
        type="number"
        step="0.01"
        min="0"
        max={type === 'PERCENT' ? 100 : undefined}
        inputMode="decimal"
        placeholder={type === 'PERCENT' ? '10' : '20,00'}
        aria-label="Valor do desconto"
        {...register('value')}
        className={errors.value ? FIELD_CONTROL.replace('border-input-border', 'border-danger') : FIELD_CONTROL}
      />
    </Field>
  </>
);

/** Onde a promoção se aplica (escopo + alvos). */
const PromotionScopeFields: React.FC<{
  scope: PromotionScope;
  control: Control<PromotionFormData>;
  errors: FieldErrors<PromotionFormData>;
  targetOptions: TargetOption[];
  targetIds: string[];
  onScopeChange: (scope: PromotionScope) => void;
  onToggleTarget: (id: string) => void;
}> = ({ scope, control, errors, targetOptions, targetIds, onScopeChange, onToggleTarget }) => (
  <>
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium text-text-secondary">
        Onde a promoção se aplica
      </legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {SCOPES.map(option => (
          <button
            key={option.id}
            type="button"
            onClick={() => onScopeChange(option.id)}
            aria-pressed={scope === option.id}
            title={option.hint}
            className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
              scope === option.id
                ? 'border-accent bg-accent/15 text-text-primary'
                : 'border-border text-text-secondary hover:bg-surface-2'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-text-muted">
        {SCOPES.find(option => option.id === scope)?.hint}
      </p>
    </fieldset>

    {scope !== 'ALL' && (
      <Controller
        control={control}
        name="targetIds"
        /* O valor vem do `watch` e muda por `setValue`. */
        render={() => (
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-text-secondary">
              Alvos da promoção
            </legend>
            {errors.targetIds?.message && (
              <p role="alert" className="mb-1.5 text-xs text-danger">
                {errors.targetIds.message}
              </p>
            )}
            <div className="max-h-48 space-y-1 overflow-y-auto ag-scroll rounded-xl border border-border p-2">
              {targetOptions.length === 0 && (
                <p className="px-2 py-3 text-xs text-text-muted">
                  Nenhum item disponível para este escopo.
                </p>
              )}
              {targetOptions.map(option => (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                    targetIds.includes(option.id)
                      ? 'bg-accent/10 text-text-primary'
                      : 'text-text-secondary hover:bg-surface-2'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={targetIds.includes(option.id)}
                    onChange={() => onToggleTarget(option.id)}
                    className="h-4 w-4 shrink-0 accent-[var(--color-accent)]"
                  />
                  <span className="truncate">{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      />
    )}
  </>
);

/** Janela de vigência: datas, dias da semana e horário. */
const PromotionScheduleFields: React.FC<{
  register: UseFormRegister<PromotionFormData>;
  errors: FieldErrors<PromotionFormData>;
  weekdays: number[];
  onToggleWeekday: (day: number) => void;
}> = ({ register, errors, weekdays, onToggleWeekday }) => (
  <>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Válida de" error={errors.startAt?.message}>
        <input
          type="datetime-local"
          aria-label="Início da validade da promoção"
          {...register('startAt')}
          className={FIELD_CONTROL}
        />
      </Field>
      <Field label="Válida até" error={errors.endAt?.message}>
        <input
          type="datetime-local"
          aria-label="Fim da validade da promoção"
          {...register('endAt')}
          className={errors.endAt ? FIELD_CONTROL.replace('border-input-border', 'border-danger') : FIELD_CONTROL}
        />
      </Field>
    </div>

    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-text-secondary">
        Dias da semana <span className="text-text-muted">(vazio = todos)</span>
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {WEEKDAYS.map(day => (
          <button
            key={day.value}
            type="button"
            onClick={() => onToggleWeekday(day.value)}
            aria-pressed={weekdays.includes(day.value)}
            className={`min-w-[44px] rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors ${
              weekdays.includes(day.value)
                ? 'border-accent bg-accent/15 text-text-primary'
                : 'border-border text-text-secondary hover:bg-surface-2'
            }`}
          >
            {day.label}
          </button>
        ))}
      </div>
    </fieldset>

    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Horário inicial (opcional)" error={errors.startMinutes?.message}>
        <input
          type="time"
          aria-label="Horário inicial da promoção"
          {...register('startMinutes')}
          className={FIELD_CONTROL}
        />
      </Field>
      <Field label="Horário final (opcional)" error={errors.endMinutes?.message}>
        <input
          type="time"
          aria-label="Horário final da promoção"
          {...register('endMinutes')}
          className={FIELD_CONTROL}
        />
      </Field>
    </div>
  </>
);

/** Canais + limites de uso (opcionais). */
const PromotionLimitsFields: React.FC<{
  register: UseFormRegister<PromotionFormData>;
  errors: FieldErrors<PromotionFormData>;
  channels: PromotionChannel[];
  onToggleChannel: (channel: PromotionChannel) => void;
}> = ({ register, errors, channels, onToggleChannel }) => (
  <>
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium text-text-secondary">Canais</legend>
      <div className="flex flex-wrap gap-2">
        {CHANNEL_OPTIONS.map(option => (
          <label
            key={option.id}
            className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
              channels.includes(option.id)
                ? 'border-accent bg-accent/15 text-text-primary'
                : 'border-border text-text-secondary hover:bg-surface-2'
            }`}
          >
            <input
              type="checkbox"
              checked={channels.includes(option.id)}
              onChange={() => onToggleChannel(option.id)}
              className="h-4 w-4 accent-[var(--color-accent)]"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>

    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="Limite de usos (opcional)" error={errors.maxUses?.message}>
        <input
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          placeholder="∞"
          aria-label="Limite de usos da promoção"
          {...register('maxUses')}
          className={FIELD_CONTROL}
        />
      </Field>
      <Field label="Por cliente (opcional)" error={errors.perClientLimit?.message}>
        <input
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          placeholder="1"
          aria-label="Limite por cliente"
          {...register('perClientLimit')}
          className={FIELD_CONTROL}
        />
      </Field>
      <Field label="Compra mínima (R$, opcional)" error={errors.minPurchase?.message}>
        <input
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          placeholder="0,00"
          aria-label="Compra mínima"
          {...register('minPurchase')}
          className={FIELD_CONTROL}
        />
      </Field>
    </div>
  </>
);

export interface PromotionFormFieldsProps {
  register: UseFormRegister<PromotionFormData>;
  control: Control<PromotionFormData>;
  errors: FieldErrors<PromotionFormData>;
  type: PromotionType;
  scope: PromotionScope;
  targetIds: string[];
  targetOptions: TargetOption[];
  weekdays: number[];
  channels: PromotionChannel[];
  onTypeChange: (type: PromotionType) => void;
  onScopeChange: (scope: PromotionScope) => void;
  onToggleTarget: (id: string) => void;
  onToggleWeekday: (day: number) => void;
  onToggleChannel: (channel: PromotionChannel) => void;
}

/** Conteúdo do formulário de promoção (sem o `ModalShell`). */
export const PromotionFormFields: React.FC<PromotionFormFieldsProps> = ({
  register,
  control,
  errors,
  type,
  scope,
  targetIds,
  targetOptions,
  weekdays,
  channels,
  onTypeChange,
  onScopeChange,
  onToggleTarget,
  onToggleWeekday,
  onToggleChannel,
}) => (
  <div className="space-y-4">
    <PromotionIdentityFields register={register} errors={errors} />
    <PromotionDiscountFields
      type={type}
      register={register}
      errors={errors}
      onTypeChange={onTypeChange}
    />
    <PromotionScopeFields
      scope={scope}
      control={control}
      errors={errors}
      targetOptions={targetOptions}
      targetIds={targetIds}
      onScopeChange={onScopeChange}
      onToggleTarget={onToggleTarget}
    />
    <PromotionScheduleFields
      register={register}
      errors={errors}
      weekdays={weekdays}
      onToggleWeekday={onToggleWeekday}
    />
    <PromotionLimitsFields
      register={register}
      errors={errors}
      channels={channels}
      onToggleChannel={onToggleChannel}
    />

    <Field label="Estado" error={errors.state?.message}>
      <select aria-label="Estado da promoção" {...register('state')} className={FIELD_CONTROL}>
        <option value="DRAFT">Rascunho (não aparece para o cliente)</option>
        <option value="ACTIVE">Ativa</option>
        <option value="PAUSED">Pausada</option>
      </select>
    </Field>
  </div>
);
