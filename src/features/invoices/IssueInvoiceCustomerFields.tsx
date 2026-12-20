import type { UseFormRegister } from 'react-hook-form';
import { Field, FIELD_CONTROL, FIELD_CONTROL_ERROR } from '../../components/ui/Field';
import type { IssueInvoiceFormInput } from './schemas';

interface IssueInvoiceCustomerFieldsProps {
  register: UseFormRegister<IssueInvoiceFormInput>;
  customerNameError?: string;
  customerDocumentError?: string;
  customerEmailError?: string;
  onDocumentChange: (value: string) => void;
}

export const IssueInvoiceCustomerFields: React.FC<IssueInvoiceCustomerFieldsProps> = ({
  register,
  customerNameError,
  customerDocumentError,
  customerEmailError,
  onDocumentChange,
}) => (
  <fieldset className="space-y-4">
    <legend className="text-xs font-bold uppercase tracking-wider text-text-muted">
      Cliente (tomador)
    </legend>
    <Field label="Nome" error={customerNameError}>
      <input
        {...register('customerName')}
        autoComplete="name"
        className={customerNameError ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
      />
    </Field>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field
        label="CPF ou CNPJ"
        hint="Deixe em branco para consumidor final."
        error={customerDocumentError}
      >
        <input
          {...register('customerDocument', {
            onChange: event => onDocumentChange(event.target.value),
          })}
          autoCapitalize="characters"
          autoComplete="off"
          placeholder="000.000.000-00"
          className={customerDocumentError ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
        />
      </Field>
      <Field label="E-mail (opcional)" error={customerEmailError}>
        <input
          {...register('customerEmail')}
          type="email"
          inputMode="email"
          autoComplete="email"
          className={customerEmailError ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
        />
      </Field>
    </div>
  </fieldset>
);
