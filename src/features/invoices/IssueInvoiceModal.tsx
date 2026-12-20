import React, { useEffect, useMemo, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LuPlus as Plus } from 'react-icons/lu';
import { ModalShell } from '../../components/patterns/ModalShell';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { invoicesApi, type Invoice } from '../../infra/invoicesApi';
import type { Service } from '../../types';
import { fiscalDocument as normalizeDocument } from './fiscalDocument';
import { resolveStableIdempotencyKey, type StableIdempotencyKey } from './fiscalHelpers';
import { maskCnpj, maskCpf } from '../../utils/documentUtils';
import { getErrorMessage } from '../../utils/errorMessage';
import { IssueInvoiceCustomerFields } from './IssueInvoiceCustomerFields';
import { IssueInvoiceFooter } from './IssueInvoiceFooter';
import { IssueInvoiceItemFields } from './IssueInvoiceItemFields';
import {
  issueInvoiceSchema,
  type IssueInvoiceFormData,
  type IssueInvoiceFormInput,
} from './schemas';

export interface IssueInvoicePrefill {
  customerName?: string;
  customerDocument?: string;
  customerEmail?: string;
  appointmentId?: string | null;
  items?: { description: string; quantity: number; unitAmount: number }[];
}

interface IssueInvoiceModalProps {
  services?: Service[];
  open: boolean;
  /** Pré-preenche a partir de um atendimento/cliente. */
  prefill?: IssueInvoicePrefill;
  onClose: () => void;
  onIssued: (invoice: Invoice) => void;
}

const maskDocument = (value: string) => {
  const digits = normalizeDocument(value);
  if (/[A-Z]/.test(digits)) return digits.slice(0, 14);
  return digits.length > 11 ? maskCnpj(digits) : maskCpf(digits);
};

const emptyValues = (prefill?: IssueInvoicePrefill): IssueInvoiceFormInput => ({
  customerName: prefill?.customerName ?? '',
  customerDocument: prefill?.customerDocument ? maskDocument(prefill.customerDocument) : '',
  customerEmail: prefill?.customerEmail ?? '',
  items: prefill?.items?.length ? prefill.items : [{ description: '', quantity: 1, unitAmount: 0 }],
});

const newKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const IssueInvoiceModal: React.FC<IssueInvoiceModalProps> = ({
  open,
  services = [],
  prefill,
  onClose,
  onIssued,
}) => {
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState<StableIdempotencyKey | null>(null);
  // Ao abrir/trocar o prefill, limpa erro e chave (ajuste em render, sem setState em efeito).
  const [wasOpen, setWasOpen] = useState(false);
  const [prevPrefill, setPrevPrefill] = useState(prefill);
  if (open !== wasOpen || prefill !== prevPrefill) {
    setWasOpen(open);
    setPrevPrefill(prefill);
    if (open) {
      setFormError('');
      setIdempotencyKey(null);
    }
  }

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<IssueInvoiceFormInput, unknown, IssueInvoiceFormData>({
    resolver: zodResolver(issueInvoiceSchema),
    defaultValues: emptyValues(prefill),
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const items = useWatch({ control, name: 'items' });

  useEffect(() => {
    if (!open) return;
    reset(emptyValues(prefill));
  }, [open, prefill, reset]);

  const totalReais = useMemo(
    () =>
      (items ?? []).reduce(
        (sum, item) => sum + (Number(item?.quantity) || 0) * (Number(item?.unitAmount) || 0),
        0
      ),
    [items]
  );

  const handleServiceChange = (index: number, serviceId: string) => {
    const service = services.find(item => item.id === serviceId);
    if (!service) return;
    setValue(`items.${index}.description`, service.name);
    setValue(`items.${index}.unitAmount`, service.price);
  };

  const onSubmit = handleSubmit(async data => {
    if (saving) return;
    setSaving(true);
    setFormError('');
    try {
      const digits = normalizeDocument(data.customerDocument ?? '');
      const payload = {
        ...(data.competence ? { competence: data.competence } : {}),
        customerName: data.customerName.trim(),
        customerDocument: digits || null,
        customerEmail: data.customerEmail?.trim() || null,
        appointmentId: prefill?.appointmentId ?? null,
        items: data.items.map(item => ({
          ...(item.serviceId ? { serviceId: item.serviceId } : {}),
          description: item.description.trim(),
          quantity: item.quantity,
          unitAmountCents: Math.round(item.unitAmount * 100),
        })),
      };
      const stableKey = resolveStableIdempotencyKey(idempotencyKey, payload, newKey);
      setIdempotencyKey(stableKey);
      const invoice = await invoicesApi.issue(payload, stableKey.key);
      onIssued(invoice);
      onClose();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Não foi possível emitir a nota.'));
    } finally {
      setSaving(false);
    }
  });

  return (
    <ModalShell
      open={open}
      title="Emitir nota fiscal"
      titleId="issue-invoice-title"
      variant="sheet"
      loading={saving}
      onClose={onClose}
      footer={<IssueInvoiceFooter totalReais={totalReais} saving={saving} onClose={onClose} />}
    >
      <form id="issue-invoice-form" onSubmit={onSubmit} className="space-y-5" noValidate>
        {formError && (
          <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}

        <IssueInvoiceCustomerFields
          register={register}
          customerNameError={errors.customerName?.message}
          customerDocumentError={errors.customerDocument?.message}
          customerEmailError={errors.customerEmail?.message}
          onDocumentChange={value =>
            setValue('customerDocument', maskDocument(value), { shouldValidate: false })
          }
        />

        <fieldset className="space-y-3">
          <legend className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Itens
          </legend>
          <Field label="Competência (opcional)">
            <input type="date" {...register('competence')} className={FIELD_CONTROL} />
          </Field>
          {fields.map((field, index) => (
            <IssueInvoiceItemFields
              key={field.id}
              register={register}
              control={control}
              index={index}
              services={services}
              showServiceSelect={services.length > 0 && !prefill?.appointmentId}
              canRemove={fields.length > 1}
              descriptionError={errors.items?.[index]?.description?.message}
              quantityError={errors.items?.[index]?.quantity?.message}
              unitAmountError={errors.items?.[index]?.unitAmount?.message}
              onRemove={remove}
              onServiceChange={handleServiceChange}
            />
          ))}
          {errors.items?.message && (
            <p role="alert" className="text-sm text-danger">
              {errors.items.message}
            </p>
          )}
          {errors.items?.root?.message && (
            <p role="alert" className="text-sm text-danger">
              {errors.items.root.message}
            </p>
          )}
          <button
            type="button"
            onClick={() => append({ description: '', quantity: 1, unitAmount: 0 })}
            disabled={fields.length >= 20}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-border px-4 text-sm font-bold text-accent hover:border-accent/50 disabled:opacity-50"
          >
            <Plus size={16} aria-hidden="true" /> Adicionar item
          </button>
        </fieldset>

        <p className="text-xs text-text-muted">
          Depois de emitida, a nota não pode ser editada: só cancelada dentro do prazo do município.
        </p>
      </form>
    </ModalShell>
  );
};
