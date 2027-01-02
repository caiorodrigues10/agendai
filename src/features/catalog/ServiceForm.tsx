import { zodResolver } from '@hookform/resolvers/zod';
import React, { useContext, useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ModalShell, SectionError } from '../../components/patterns';
import { DynamicIcon, ICON_OPTIONS } from '../../components/ui/DynamicIcon';
import {
  Field,
  FIELD_CONTROL,
  FIELD_CONTROL_ERROR,
  FORM_FOOTER,
  FORM_GRID,
} from '../../components/ui/Field';
import { SmartSelect } from '../../components/ui/SmartSelect';
import { ServiceImage } from '../../components/ui/ServiceImage';
import { BarbershopContext } from '../../contexts/BarbershopContext';
import { AREA_LABELS, BEAUTY_SEGMENTS } from '../../infra/serviceAreasApi';
import { Category } from '../../infra/categoriesApi';
import { ServiceFormData, ServiceSchema } from '../../schemas';
import { Service } from '../../types';
import { getErrorMessage } from '../../utils/errorMessage';

interface ServiceFormProps {
  initialService?: Service;
  categories?: Category[];
  categoriesLoading?: boolean;
  categoriesError?: string | null;
  onSave: (service: Omit<Service, 'id'>) => void | Promise<Service | void>;
  onUploadImage?: (id: string, file: File) => Promise<void>;
  onCancel: () => void;
}

export const ServiceForm: React.FC<ServiceFormProps> = ({
  initialService,
  onSave,
  onUploadImage,
  onCancel,
  categories = [],
  categoriesLoading = false,
  categoriesError,
}) => {
  const segment = useContext(BarbershopContext)?.settings?.businessSegment;
  const beauty = Boolean(segment && BEAUTY_SEGMENTS.includes(segment));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [selectedIcon, setSelectedIcon] = useState(initialService?.icon || 'Scissors');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [savedService, setSavedService] = useState<Service | null>(null);
  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewUrl]);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ServiceFormData>({
    resolver: zodResolver(ServiceSchema),
    defaultValues: {
      categoryId: initialService?.categoryId ?? null,
      name: initialService?.name || '',
      price: initialService?.price || 0,
      avgTimeMinutes: initialService?.avgTimeMinutes || 30,
      icon: initialService?.icon || 'Scissors',
      commissionPercent: initialService?.commissionPercent ?? 0,
      publicBookable: initialService?.publicBookable ?? true,
      area: initialService?.area ?? null,
    },
  });

  const onSubmit = async (data: ServiceFormData) => {
    if (saving) return;
    setSaving(true);
    setSaveError('');
    try {
      const service = savedService ?? await onSave({ ...data, icon: selectedIcon } as Omit<Service, 'id'>);
      if (service) setSavedService(service);
      if (imageFile && service && onUploadImage) await onUploadImage(service.id, imageFile);
      onCancel();
    } catch (error) {
      setSaveError(
        getErrorMessage(error, 'Não foi possível salvar o serviço. Seus dados foram mantidos.')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open
      variant="sheet"
      titleId="service-form-title"
      loading={saving}
      onClose={onCancel}
      title={
        <h2 className="text-lg font-bold">{initialService ? 'Editar Serviço' : 'Novo Serviço'}</h2>
      }
      body={
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {saveError && <SectionError message={saveError} />}
          <Field label="Nome do Serviço" error={errors.name?.message}>
            <input
              type="text"
              className={errors.name ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
              placeholder="Ex: Corte Degrade"
              {...register('name')}
            />
          </Field>

          <Field label="Imagem do serviço" hint="JPEG, PNG ou WebP, até 5 MB. A foto aparece ao lado do nome nas listas.">
            <div className="flex items-center gap-4 rounded-xl border border-border bg-bg p-3">
              <ServiceImage service={{ name: initialService?.name ?? 'Serviço', icon: selectedIcon, imageUrl: previewUrl ?? initialService?.imageUrl }} className="h-16 w-16" />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label="Escolher imagem do serviço"
                className="min-w-0 flex-1 text-sm text-text-secondary file:mr-3 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-text-primary"
                onChange={event => {
                  const file = event.target.files?.[0] ?? null;
                  if (file && file.size > 5 * 1024 * 1024) {
                    setSaveError('A imagem deve ter no máximo 5 MB.');
                    event.target.value = '';
                    return;
                  }
                  setSaveError('');
                  setImageFile(file);
                  setPreviewUrl(file ? URL.createObjectURL(file) : null);
                }}
              />
            </div>
          </Field>

          {beauty && (
            <Field label="Modalidade" hint="Define em qual horário o serviço pode ser marcado.">
              <Controller
                name="area"
                control={control}
                render={({ field }) => (
                  <SmartSelect
                    aria-label="Modalidade"
                    value={field.value ?? null}
                    onChange={field.onChange}
                    placeholder="Horário geral do salão"
                    options={Object.entries(AREA_LABELS).map(([value, label]) => ({ value, label }))}
                  />
                )}
              />
            </Field>
          )}
          <Field label="Categoria" error={categoriesError || errors.categoryId?.message}>
            <Controller
              name="categoryId"
              control={control}
              render={({ field }) => (
                <SmartSelect
                  aria-label="Categoria"
                  value={field.value ?? null}
                  onChange={field.onChange}
                  loading={categoriesLoading}
                  disabled={categoriesLoading || !!categoriesError}
                  placeholder="Sem categoria"
                  options={categories.map(c => ({ value: c.id, label: c.name }))}
                />
              )}
            />
          </Field>
          <div className={FORM_GRID}>
            <Field label="Preço (R$)" error={errors.price?.message}>
              <input
                type="number"
                step="0.01"
                className={errors.price ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                placeholder="0.00"
                {...register('price', { valueAsNumber: true })}
              />
            </Field>
            <Field label="Tempo (min)" error={errors.avgTimeMinutes?.message}>
              <input
                type="number"
                className={errors.avgTimeMinutes ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                placeholder="30"
                {...register('avgTimeMinutes', { valueAsNumber: true })}
              />
            </Field>
          </div>

          <Field
            label="Comissão do serviço (%)"
            hint="Percentual total para distribuir entre as profissionais."
            error={errors.commissionPercent?.message}
          >
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              className={errors.commissionPercent ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
              placeholder="Ex.: 40"
              {...register('commissionPercent', { valueAsNumber: true })}
            />
          </Field>

          <label className="flex items-start gap-3 rounded-xl border border-border bg-bg px-4 py-3">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]"
              {...register('publicBookable')}
            />
            <span className="flex-1">
              <span className="block text-sm font-medium text-text-primary">Agendamento público</span>
              <span className="block text-xs text-text-secondary">
                Desmarque para serviços internos (audiência, diligência, despacho): eles somem da agenda
                pública e não podem ser marcados pelo cliente.
              </span>
            </span>
          </label>

          <fieldset className="min-w-0">
            <legend className="block text-sm font-medium text-text-secondary mb-2">Ícone</legend>
            <div className="bg-bg p-3 rounded-xl border border-border max-h-48 overflow-y-auto ag-scroll">
              <div className="grid grid-cols-5 gap-2">
                {ICON_OPTIONS.map(i => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Ícone ${i}`}
                    aria-pressed={selectedIcon === i}
                    onClick={() => setSelectedIcon(i)}
                    className={`aspect-square rounded-lg flex items-center justify-center transition-all ${
                      selectedIcon === i
                        ? 'bg-accent text-accent-fg shadow-lg shadow-accent/20 scale-105'
                        : 'bg-surface text-text-muted hover:bg-surface-2 hover:text-text-secondary'
                    }`}
                  >
                    <DynamicIcon name={i} size={20} />
                  </button>
                ))}
              </div>
            </div>
          </fieldset>

          <div className={FORM_FOOTER}>
            <button
              type="button"
              disabled={saving}
              onClick={onCancel}
              className="min-h-11 flex-1 rounded-xl font-bold text-text-secondary bg-surface-2 hover:bg-border-strong transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 flex-1 rounded-xl font-bold text-accent-fg bg-accent hover:bg-accent-hover shadow-lg shadow-accent/20 transition-colors"
            >
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </form>
      }
    />
  );
};
