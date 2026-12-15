import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LuLoaderCircle as Loader2, LuPlus as Plus, LuSend as Send, LuTrash2 as Trash2 } from 'react-icons/lu';
import { ModalShell } from '../../components/patterns/ModalShell';
import { Field, FIELD_CONTROL, FIELD_CONTROL_ERROR } from '../../components/ui/Field';
import { CurrencyInput } from '../../components/ui/CurrencyInput';
import { invoicesApi, type Invoice } from '../../infra/invoicesApi';
import { maskCnpj, maskCpf, normalizeDocument } from '../../utils/documentUtils';
import { formatCurrencyBRL } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/errorMessage';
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
  open: boolean;
  /** Pré-preenche a partir de um atendimento/cliente. */
  prefill?: IssueInvoicePrefill;
  onClose: () => void;
  onIssued: (invoice: Invoice) => void;
}

const maskDocument = (value: string) => {
  const digits = normalizeDocument(value);
  return digits.length > 11 ? maskCnpj(digits) : maskCpf(digits);
};

const emptyValues = (prefill?: IssueInvoicePrefill): IssueInvoiceFormInput => ({
  customerName: prefill?.customerName ?? '',
  customerDocument: prefill?.customerDocument ? maskDocument(prefill.customerDocument) : '',
  customerEmail: prefill?.customerEmail ?? '',
  items: prefill?.items?.length
    ? prefill.items
    : [{ description: '', quantity: 1, unitAmount: 0 }],
});

const newKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const IssueInvoiceModal: React.FC<IssueInvoiceModalProps> = ({
  open,
  prefill,
  onClose,
  onIssued,
}) => {
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  // Uma chave por abertura: duplo clique/retry não emite duas notas.
  const idempotencyKey = useRef(newKey());

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<IssueInvoiceFormInput, unknown, IssueInvoiceFormData>({
    resolver: zodResolver(issueInvoiceSchema),
    defaultValues: emptyValues(prefill),
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  useEffect(() => {
    if (!open) return;
    idempotencyKey.current = newKey();
    setFormError('');
    reset(emptyValues(prefill));
  }, [open, prefill, reset]);

  // eslint-disable-next-line react-hooks/incompatible-library -- watch() do react-hook-form (lib de formulários do painel)
  const items = watch('items');
  const totalReais = useMemo(
    () =>
      (items ?? []).reduce(
        (sum, item) => sum + (Number(item?.quantity) || 0) * (Number(item?.unitAmount) || 0),
        0
      ),
    [items]
  );

  const onSubmit = handleSubmit(async data => {
    if (saving) return;
    setSaving(true);
    setFormError('');
    try {
      const digits = normalizeDocument(data.customerDocument ?? '');
      const invoice = await invoicesApi.issue(
        {
          customerName: data.customerName.trim(),
          customerDocument: digits || null,
          customerEmail: data.customerEmail?.trim() || null,
          appointmentId: prefill?.appointmentId ?? null,
          items: data.items.map(item => ({
            description: item.description.trim(),
            quantity: item.quantity,
            unitAmountCents: Math.round(item.unitAmount * 100),
          })),
        },
        idempotencyKey.current
      );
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
      footer={
        <div className="flex w-full flex-col gap-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-text-secondary">Total da nota</span>
            <strong className="text-lg text-text-primary">{formatCurrencyBRL(totalReais)}</strong>
          </div>
          <div className="flex gap-3 pb-[env(safe-area-inset-bottom)]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-11 rounded-xl border border-border px-4 text-sm font-bold text-text-secondary disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="issue-invoice-form"
              disabled={saving}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {saving ? 'Emitindo…' : 'Emitir nota'}
            </button>
          </div>
        </div>
      }
    >
      <form id="issue-invoice-form" onSubmit={onSubmit} className="space-y-5" noValidate>
        {formError && (
          <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}

        <fieldset className="space-y-4">
          <legend className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Cliente (tomador)
          </legend>
          <Field label="Nome" error={errors.customerName?.message}>
            <input
              {...register('customerName')}
              autoComplete="name"
              className={errors.customerName ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="CPF ou CNPJ"
              hint="Deixe em branco para consumidor final."
              error={errors.customerDocument?.message}
            >
              <input
                {...register('customerDocument', {
                  onChange: event =>
                    setValue('customerDocument', maskDocument(event.target.value), {
                      shouldValidate: false,
                    }),
                })}
                inputMode="numeric"
                autoComplete="off"
                placeholder="000.000.000-00"
                className={errors.customerDocument ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
              />
            </Field>
            <Field label="E-mail (opcional)" error={errors.customerEmail?.message}>
              <input
                {...register('customerEmail')}
                type="email"
                inputMode="email"
                autoComplete="email"
                className={errors.customerEmail ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
              />
            </Field>
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Itens
          </legend>
          {fields.map((field, index) => (
            <div
              key={field.id}
              className="space-y-3 rounded-xl border border-border bg-bg p-3"
            >
              <Field
                label="Descrição do serviço"
                error={errors.items?.[index]?.description?.message}
              >
                <input
                  {...register(`items.${index}.description`)}
                  className={errors.items?.[index]?.description ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                />
              </Field>
              <div className="grid grid-cols-[6rem_1fr] gap-3">
                <Field label="Qtd." error={errors.items?.[index]?.quantity?.message}>
                  <input
                    {...register(`items.${index}.quantity`)}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    className={errors.items?.[index]?.quantity ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                  />
                </Field>
                <Field label="Valor unitário" error={errors.items?.[index]?.unitAmount?.message}>
                  <Controller
                    control={control}
                    name={`items.${index}.unitAmount`}
                    render={({ field: f }) => (
                      <CurrencyInput
                        value={Number(f.value) || 0}
                        onChangeValue={f.onChange}
                        error={Boolean(errors.items?.[index]?.unitAmount)}
                      />
                    )}
                  />
                </Field>
              </div>
              {fields.length > 1 && (
                <button
                  type="button"
                  onClick={() => remove(index)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-danger hover:bg-danger/10"
                >
                  <Trash2 size={15} aria-hidden="true" /> Remover item
                </button>
              )}
            </div>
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
