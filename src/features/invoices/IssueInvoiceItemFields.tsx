import type { Control, UseFormRegister } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import { LuTrash2 as Trash2 } from 'react-icons/lu';
import { CurrencyInput } from '../../components/ui/CurrencyInput';
import { Field, FIELD_CONTROL, FIELD_CONTROL_ERROR } from '../../components/ui/Field';
import type { Service } from '../../types';
import type { IssueInvoiceFormInput } from './schemas';

interface IssueInvoiceItemFieldsProps {
  register: UseFormRegister<IssueInvoiceFormInput>;
  control: Control<IssueInvoiceFormInput>;
  index: number;
  services: Service[];
  showServiceSelect: boolean;
  canRemove: boolean;
  descriptionError?: string;
  quantityError?: string;
  unitAmountError?: string;
  onRemove: (index: number) => void;
  onServiceChange: (index: number, serviceId: string) => void;
}

export const IssueInvoiceItemFields: React.FC<IssueInvoiceItemFieldsProps> = ({
  register,
  control,
  index,
  services,
  showServiceSelect,
  canRemove,
  descriptionError,
  quantityError,
  unitAmountError,
  onRemove,
  onServiceChange,
}) => (
  <div className="space-y-3 rounded-xl border border-border bg-bg p-3">
    {showServiceSelect && (
      <Field label="Serviço do catálogo">
        <select
          className={FIELD_CONTROL}
          {...register(`items.${index}.serviceId`, {
            onChange: event => onServiceChange(index, event.target.value),
          })}
        >
          <option value="">Serviço avulso</option>
          {services
            .filter(service => service.active !== false)
            .map(service => (
              <option key={service.id} value={service.id}>
                {service.name}
              </option>
            ))}
        </select>
      </Field>
    )}
    <Field label="Descrição do serviço" error={descriptionError}>
      <input
        {...register(`items.${index}.description`)}
        className={descriptionError ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
      />
    </Field>
    <div className="grid grid-cols-[6rem_1fr] gap-3">
      <Field label="Qtd." error={quantityError}>
        <input
          {...register(`items.${index}.quantity`)}
          type="number"
          inputMode="numeric"
          min={1}
          className={quantityError ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
        />
      </Field>
      <Field label="Valor unitário" error={unitAmountError}>
        <Controller
          control={control}
          name={`items.${index}.unitAmount`}
          render={({ field: f }) => (
            <CurrencyInput
              value={Number(f.value) || 0}
              onChangeValue={f.onChange}
              error={Boolean(unitAmountError)}
            />
          )}
        />
      </Field>
    </div>
    {canRemove && (
      <button
        type="button"
        onClick={() => onRemove(index)}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-danger hover:bg-danger/10"
      >
        <Trash2 size={15} aria-hidden="true" /> Remover item
      </button>
    )}
  </div>
);
