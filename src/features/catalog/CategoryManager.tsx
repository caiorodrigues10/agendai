import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Category } from '../../infra/categoriesApi';
import { useCategories } from '../../hooks/useCategories';
import { CategorySchema, CategoryFormData } from '../../schemas';
import { getErrorMessage } from '../../utils/errorMessage';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { SectionError } from '../../components/patterns';
import {
  LuPlus as RiAddLine,
  LuChevronDown as RiArrowDownSLine,
  LuTrash2 as RiDeleteBin6Line,
  LuFolder as RiFolder3Line,
  LuPencil as RiPencilLine,
} from 'react-icons/lu';

interface Props {
  title: string;
  linkedLabel: string;
  state: ReturnType<typeof useCategories>;
  onChanged: (id: string, category: Category | null) => void;
}

const iconButton =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50';

export function CategoryManager({ title, linkedLabel, state, onChanged }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    reset,
    setFocus,
    handleSubmit,
    formState: { errors },
  } = useForm<CategoryFormData>({ resolver: zodResolver(CategorySchema) });
  React.useEffect(() => {
    if (expanded && editing) setFocus('name');
  }, [editing, expanded, setFocus]);

  const start = (category: Category | 'new') => {
    reset(
      category === 'new'
        ? { name: '', color: '' }
        : { name: category.name, color: category.color || '' }
    );
    setError(null);
    setEditing(category);
  };
  const save = async (data: CategoryFormData) => {
    if (busy || !editing || (editing === 'new' ? !state.canCreate : !state.canEdit(editing)))
      return;
    setBusy(true);
    setError(null);
    try {
      const payload = {
        name: data.name,
        color: editing === 'new' ? null : (editing.color ?? null),
      };
      const category =
        editing === 'new'
          ? await state.api.create({
            ...payload,
            ...(state.barbershopId ? { barbershopId: state.barbershopId } : {}),
          })
          : await state.api.update(editing.id, payload);
      state.changed(category.id, category);
      onChanged(category.id, category);
      setEditing(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!deleting || busy || !state.canEdit(deleting)) return;
    setBusy(true);
    setError(null);
    try {
      await state.api.delete(deleting.id);
      state.changed(deleting.id, null);
      onChanged(deleting.id, null);
      setDeleting(null);
    } catch (err) {
      setDeleting(null);
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const previewCategories = state.categories.slice(0, 3);
  const hiddenCount = state.categories.length - previewCategories.length;

  return (
    <section className="mb-5 overflow-hidden rounded-2xl border border-border bg-surface">
      <button
        type="button"
        className="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent sm:px-5"
        aria-label={title}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-selection text-accent">
          <RiFolder3Line size={20} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-text-primary">{title}</span>
          <span className="block text-xs text-text-muted">
            {expanded
              ? 'Toque em uma categoria para editar ou crie uma nova'
              : 'Organize seus registros por categoria'}
          </span>
        </span>
        {!expanded && !state.loading && !state.error && previewCategories.length > 0 && (
          <span className="hidden items-center gap-1.5 md:flex" aria-hidden="true">
            {previewCategories.map(category => (
              <span
                key={category.id}
                className="inline-flex max-w-32 items-center gap-1.5 truncate rounded-full border border-border bg-bg px-2.5 py-1 text-xs text-text-secondary"
              >
                <span className="truncate">{category.name}</span>
              </span>
            ))}
            {hiddenCount > 0 && <span className="text-xs text-text-muted">+{hiddenCount}</span>}
          </span>
        )}
        {!state.loading && !state.error && (
          <span className="rounded-full bg-bg px-2.5 py-1 text-xs font-semibold text-text-secondary ring-1 ring-border">
            {state.categories.length}
          </span>
        )}
        <RiArrowDownSLine
          size={20}
          aria-hidden="true"
          className={`shrink-0 text-text-secondary transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <div className="space-y-4 border-t border-border bg-bg/40 px-4 py-5 sm:px-5">
          {state.loading ? (
            <p role="status" className="text-sm text-text-muted">
              Carregando categorias…
            </p>
          ) : state.error ? (
            <SectionError message={state.error} onRetry={() => void state.reload()} />
          ) : (
            <>
              {!state.categories.length && (
                <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-bg px-4 py-8 text-center">
                  <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-selection text-accent">
                    <RiFolder3Line size={24} aria-hidden="true" />
                  </span>
                  <p className="text-sm font-semibold text-text-primary">
                    Nenhuma categoria cadastrada.
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-text-muted">
                    Crie uma categoria para organizar seus registros.
                  </p>
                </div>
              )}
              <ul className="flex flex-wrap gap-2">
                {state.categories.map(category => {
                  const isEditing = typeof editing === 'object' && editing?.id === category.id;
                  return (
                    <li
                      key={category.id}
                      className={`group flex min-w-0 max-w-full items-center gap-1 rounded-full border py-1 pl-3.5 transition-all ${state.canEdit(category) ? 'pr-1' : 'pr-3.5'
                        } ${isEditing
                          ? 'border-accent ring-2 ring-accent/30'
                          : 'border-border hover:border-border-strong'
                        } bg-surface`}
                    >
                      <span className="flex min-w-0 items-center gap-2 break-words text-sm font-medium text-text-primary">
                        {category.name}
                      </span>
                      {state.canEdit(category) && (
                        <span className="ml-1 flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            disabled={busy}
                            className={`${iconButton} hover:bg-surface-2 hover:text-text-primary`}
                            aria-label={`Editar ${category.name}`}
                            title="Editar"
                            onClick={() => start(category)}
                          >
                            <RiPencilLine size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            className={`${iconButton} hover:bg-danger/10 hover:text-danger`}
                            aria-label={`Excluir ${category.name}`}
                            title="Excluir"
                            onClick={() => {
                              setError(null);
                              setDeleting(category);
                            }}
                          >
                            <RiDeleteBin6Line size={15} aria-hidden="true" />
                          </button>
                        </span>
                      )}
                    </li>
                  );
                })}
                {state.canCreate && !editing && (
                  <li>
                    <button
                      type="button"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-dashed border-accent/50 px-4 text-sm font-semibold text-accent transition-colors hover:border-accent hover:bg-selection focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      onClick={() => start('new')}
                    >
                      <RiAddLine size={16} aria-hidden="true" /> Nova categoria
                    </button>
                  </li>
                )}
              </ul>
            </>
          )}
          {error && <SectionError message={error} />}
          {editing && (
            <form
              onSubmit={handleSubmit(save)}
              className="space-y-4 rounded-2xl border border-accent/30 bg-surface p-4 shadow-sm sm:p-5"
            >
              <h4 className="text-sm font-bold text-text-primary">
                {editing === 'new' ? 'Nova categoria' : 'Editar categoria'}
              </h4>
              <fieldset disabled={busy} className="space-y-4">
                <Field label="Nome da categoria" error={errors.name?.message}>
                  <input
                    className={FIELD_CONTROL}
                    placeholder="Ex.: Cortes, Barba, Química"
                    {...register('name')}
                  />
                </Field>
              </fieldset>
              <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
                <Button
                  disabled={busy}
                  type="button"
                  variant="secondary"
                  onClick={() => setEditing(null)}
                >
                  Cancelar
                </Button>
                <Button disabled={busy} type="submit">
                  {busy ? 'Salvando…' : 'Salvar categoria'}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
      <ConfirmDialog
        open={!!deleting}
        title="Excluir categoria"
        message={`Excluir “${deleting?.name}”? ${linkedLabel} serão mantidos sem categoria.`}
        confirmLabel="Excluir categoria"
        variant="danger"
        loading={busy}
        onConfirm={() => void remove()}
        onCancel={() => {
          if (!busy) setDeleting(null);
        }}
      />
    </section>
  );
}