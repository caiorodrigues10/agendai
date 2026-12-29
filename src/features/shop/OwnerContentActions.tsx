import { useState } from 'react';
import { LuPencil as Pencil, LuTrash2 as Trash2 } from 'react-icons/lu';

const buttonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border px-4 text-sm font-semibold transition-[transform,background-color] duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-50';
const fieldClass =
  'mt-1 w-full rounded-xl border border-border bg-bg px-3 py-2 text-base text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus';

export interface OwnerContentValues {
  title: string;
  /** Legenda (publicação) ou preço em reais (foto). */
  detail: string;
}

/** Ações do dono no topo da janela da publicação/foto: editar ou excluir. */
export function OwnerContentActions({
  kind,
  initial,
  onSave,
  onDelete,
}: {
  kind: 'post' | 'photo';
  initial: OwnerContentValues;
  /** Devolve `true` quando salvou; em falha o formulário continua aberto. */
  onSave: (values: OwnerContentValues) => Promise<boolean>;
  onDelete: () => void;
}) {
  const [values, setValues] = useState<OwnerContentValues | null>(null);
  const [saving, setSaving] = useState(false);
  const noun = kind === 'post' ? 'publicação' : 'foto';
  // Publicação que já tem título não pode ficar sem: o servidor voltaria ao texto antigo.
  const missingTitle = kind === 'post' && Boolean(initial.title) && !values?.title.trim();

  const save = async () => {
    if (!values || saving || missingTitle) return;
    setSaving(true);
    const saved = await onSave(values);
    setSaving(false);
    if (saved) setValues(null);
  };

  return (
    <div className="border-t border-border bg-surface p-3" data-testid="owner-content-actions">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={`${buttonClass} text-text-primary hover:bg-surface-2`} onClick={() => setValues(initial)}>
          <Pencil size={16} aria-hidden />
          Editar {noun}
        </button>
        <button type="button" className={`${buttonClass} text-danger hover:bg-danger/10`} onClick={onDelete}>
          <Trash2 size={16} aria-hidden />
          Excluir {noun}
        </button>
      </div>
      {values && (
        <div className="mt-3 animate-modal-rise space-y-3 motion-reduce:animate-none">
          <label className="block text-sm font-semibold text-text-primary">
            {kind === 'post' ? 'Título' : 'Nome'}
            <input
              className={fieldClass}
              maxLength={80}
              value={values.title}
              onChange={event => setValues({ ...values, title: event.target.value })}
            />
          </label>
          <label className="block text-sm font-semibold text-text-primary">
            {kind === 'post' ? 'Legenda' : 'Preço (R$)'}
            {kind === 'post' ? (
              <textarea
                className={fieldClass}
                rows={3}
                maxLength={5000}
                value={values.detail}
                onChange={event => setValues({ ...values, detail: event.target.value })}
              />
            ) : (
              <input
                className={fieldClass}
                inputMode="decimal"
                value={values.detail}
                onChange={event => setValues({ ...values, detail: event.target.value })}
              />
            )}
          </label>
          <div className="flex gap-2">
            <button type="button" disabled={saving || missingTitle} className={`${buttonClass} bg-accent text-accent-fg`} onClick={() => void save()}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
            <button type="button" disabled={saving} className={`${buttonClass} text-text-primary`} onClick={() => setValues(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
