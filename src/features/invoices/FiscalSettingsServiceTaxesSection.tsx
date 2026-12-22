import {
  Controller,
  type UseFieldArrayAppend,
  type UseFieldArrayRemove,
  type UseFormReturn,
} from 'react-hook-form';
import { LuPlus as Plus, LuTrash2 as Trash2 } from 'react-icons/lu';
import { Button } from '../../components/ui/Button';
import {
  Field,
  FIELD_CONTROL,
  FIELD_CONTROL_ERROR,
  FORM_SECTION_TITLE,
} from '../../components/ui/Field';
import { SmartSelect, type SelectOption } from '../../components/ui/SmartSelect';
import type { FiscalSettingsFormValues } from './settingsSchema';

interface ServiceTaxField {
  id: string;
}

interface FiscalSettingsServiceTaxRowProps {
  form: UseFormReturn<FiscalSettingsFormValues>;
  index: number;
  serviceOptions: SelectOption<string>[];
  onRemove: () => void;
}

function FiscalSettingsServiceTaxRow({
  form,
  index,
  serviceOptions,
  onRemove,
}: FiscalSettingsServiceTaxRowProps) {
  const { register, control } = form;
  const rowErrors = form.formState.errors.serviceTaxes?.[index];
  const controlClass = (hasError: unknown) => (hasError ? FIELD_CONTROL_ERROR : FIELD_CONTROL);

  return (
    <li className="rounded-xl border border-border bg-surface-2 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Serviço" error={rowErrors?.serviceId?.message}>
          {serviceOptions.length > 0 ? (
            <Controller
              control={control}
              name={`serviceTaxes.${index}.serviceId`}
              render={({ field }) => (
                <SmartSelect
                  aria-label="Serviço"
                  options={serviceOptions}
                  placeholder="Selecione o serviço"
                  value={field.value || null}
                  onChange={value => field.onChange(value ?? '')}
                />
              )}
            />
          ) : (
            <input
              className={FIELD_CONTROL}
              placeholder="ID do serviço"
              {...register(`serviceTaxes.${index}.serviceId`)}
            />
          )}
        </Field>
        <Field label="Cód. do serviço" error={rowErrors?.serviceCode?.message}>
          <input
            className={controlClass(rowErrors?.serviceCode)}
            placeholder="Ex.: 02.02"
            {...register(`serviceTaxes.${index}.serviceCode`)}
          />
        </Field>
        <Field label="Cód. municipal" error={rowErrors?.municipalServiceCode?.message}>
          <input
            className={controlClass(rowErrors?.municipalServiceCode)}
            inputMode="numeric"
            placeholder="Ex.: 102"
            {...register(`serviceTaxes.${index}.municipalServiceCode`)}
          />
        </Field>
        <div className="flex items-end gap-2">
          <Field className="min-w-0 flex-1" label="ISS (%)" error={rowErrors?.issRate?.message}>
            <input
              type="number"
              min={0}
              max={5}
              step="0.01"
              inputMode="decimal"
              className={controlClass(rowErrors?.issRate)}
              {...register(`serviceTaxes.${index}.issRate`, { valueAsNumber: true })}
            />
          </Field>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Remover imposto do serviço ${index + 1}`}
            onClick={onRemove}
          >
            <Trash2 size={17} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </li>
  );
}

interface FiscalSettingsServiceTaxesSectionProps {
  form: UseFormReturn<FiscalSettingsFormValues>;
  fields: ServiceTaxField[];
  append: UseFieldArrayAppend<FiscalSettingsFormValues, 'serviceTaxes'>;
  remove: UseFieldArrayRemove;
  serviceOptions: SelectOption<string>[];
  normalizedCount: number;
}

export function FiscalSettingsServiceTaxesSection({
  form,
  fields,
  append,
  remove,
  serviceOptions,
  normalizedCount,
}: FiscalSettingsServiceTaxesSectionProps) {
  return (
    <fieldset className="space-y-3 border-t border-border pt-5">
      <legend className={FORM_SECTION_TITLE}>Impostos por serviço</legend>
      <p className="text-sm text-text-secondary">
        Sobrescreve código e alíquota padrão quando o item da nota está vinculado ao serviço.
      </p>
      {fields.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-3 py-3 text-sm text-text-muted">
          Nenhum imposto por serviço. O padrão acima vale para todos os itens.
        </p>
      ) : (
        <ul className="space-y-3">
          {fields.map((field, index) => (
            <FiscalSettingsServiceTaxRow
              key={field.id}
              form={form}
              index={index}
              serviceOptions={serviceOptions}
              onRemove={() => remove(index)}
            />
          ))}
        </ul>
      )}
      <Button
        variant="secondary"
        size="sm"
        onClick={() =>
          append({ serviceId: '', serviceCode: '', municipalServiceCode: '', issRate: 0 })
        }
      >
        <Plus size={15} aria-hidden="true" /> Adicionar serviço
      </Button>
      {normalizedCount > 0 ? (
        <p className="text-xs text-text-muted" aria-live="polite">
          {normalizedCount} serviço(s) com imposto próprio serão salvos.
        </p>
      ) : null}
    </fieldset>
  );
}
