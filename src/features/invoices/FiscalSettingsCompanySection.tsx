import { Controller, type UseFormReturn } from 'react-hook-form';
import {
  Field,
  FIELD_CONTROL,
  FIELD_CONTROL_ERROR,
  FORM_GRID,
  FORM_SECTION_TITLE,
} from '../../components/ui/Field';
import { SmartSelect, type SelectOption } from '../../components/ui/SmartSelect';
import type { FiscalSettingsFormValues } from './settingsSchema';

interface FiscalSettingsCompanySectionProps {
  form: UseFormReturn<FiscalSettingsFormValues>;
  taxRegimeOptions: SelectOption<FiscalSettingsFormValues['taxRegime']>[];
}

export function FiscalSettingsCompanySection({
  form,
  taxRegimeOptions,
}: FiscalSettingsCompanySectionProps) {
  const { register, control } = form;
  const { errors } = form.formState;
  const controlClass = (hasError: unknown) => (hasError ? FIELD_CONTROL_ERROR : FIELD_CONTROL);

  return (
    <fieldset className="space-y-3">
      <legend className={FORM_SECTION_TITLE}>Empresa</legend>
      <div className={FORM_GRID}>
        <Field label="Razão social" error={errors.legalName?.message}>
          <input
            className={controlClass(errors.legalName)}
            placeholder="Ex.: Studio Bella LTDA"
            {...register('legalName')}
          />
        </Field>
        <Field label="CNPJ" error={errors.cnpj?.message}>
          <input
            className={controlClass(errors.cnpj)}
            autoCapitalize="characters"
            placeholder="00.000.000/0001-00"
            {...register('cnpj')}
          />
        </Field>
        <Field label="Inscrição municipal" error={errors.municipalRegistration?.message}>
          <input
            className={controlClass(errors.municipalRegistration)}
            placeholder="Opcional"
            {...register('municipalRegistration')}
          />
        </Field>
        <Field label="Regime tributário" error={errors.taxRegime?.message}>
          <Controller
            control={control}
            name="taxRegime"
            render={({ field }) => (
              <SmartSelect
                aria-label="Regime tributário"
                options={taxRegimeOptions}
                value={field.value}
                onChange={value => field.onChange(value ?? field.value)}
              />
            )}
          />
        </Field>
        <Field
          label="Código do serviço (padrão)"
          hint="Código nacional do serviço prestado."
          error={errors.serviceCode?.message}
        >
          <input
            className={controlClass(errors.serviceCode)}
            placeholder="Ex.: 01.01"
            {...register('serviceCode')}
          />
        </Field>
        <Field
          label="Cód. municipal do serviço"
          hint="Numérico, conforme o município."
          error={errors.municipalServiceCode?.message}>
          <input
            className={controlClass(errors.municipalServiceCode)}
            inputMode="numeric"
            placeholder="Ex.: 101"
            {...register('municipalServiceCode')}
          />
        </Field>
        <Field label="Alíquota ISS padrão (%)" error={errors.issRate?.message}>
          <input
            type="number"
            min={0}
            max={5}
            step="0.01"
            inputMode="decimal"
            className={controlClass(errors.issRate)}
            {...register('issRate', { valueAsNumber: true })}
          />
        </Field>
        <div className="grid grid-cols-[1fr_5.5rem] gap-3">
          <Field label="Cidade" error={errors.city?.message}>
            <input
              className={controlClass(errors.city)}
              placeholder="Ex.: São Paulo"
              {...register('city')}
            />
          </Field>
          <Field label="UF" error={errors.state?.message}>
            <input
              className={controlClass(errors.state)}
              placeholder="SP"
              maxLength={2}
              {...register('state')}
            />
          </Field>
        </div>
      </div>
    </fieldset>
  );
}
