import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  LuLoaderCircle as Loader2,
  LuSave as Save,
} from 'react-icons/lu';
import { PromotionFormSchema, PromotionFormData } from '../../schemas.offers';
import { ModalShell } from '../../components/patterns/ModalShell';
import { offersApi, Promotion, PromotionChannel, PromotionScope, PromotionType } from '../../infra/offersApi';
import { ServiceCombo } from '../../infra/catalogApi';
import { Category } from '../../infra/categoriesApi';
import { Service } from '../../types';
import { getErrorMessage } from '../../utils/errorMessage';
import { PromotionFormFields, TargetOption } from './PromotionFormFields';

interface PromotionFormProps {
  open: boolean;
  barbershopId: string;
  services: Service[];
  categories: Category[];
  combos: ServiceCombo[];
  /** Promoção em edição (undefined = nova). */
  promotion?: Promotion | null;
  onClose: () => void;
  onSaved: (promotion: Promotion) => void;
}

/** `HH:MM` → minutos desde 00:00 (null quando vazio). */
function timeToMinutes(value: string | undefined | null): number | null {
  if (!value) return null;
  const [hours, minutes] = value.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

/** Instante local → ISO (o backend valida em America/Sao_Paulo). */
function toIso(value: string | undefined | null): string {
  if (!value) return new Date().toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

/** `YYYY-MM-DDTHH:mm` (o formato aceito por `datetime-local`). */
function toLocalInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

/** Valores iniciais do formulário (nova ou edição). */
function defaultValues(promotion?: Promotion | null): PromotionFormData {
  const now = new Date();
  const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  if (!promotion) {
    return {
      name: '',
      description: '',
      code: '',
      type: 'PERCENT',
      value: 10,
      scope: 'ALL',
      targetIds: [],
      stackable: false,
      state: 'DRAFT',
      startAt: toLocalInput(now),
      endAt: toLocalInput(in30),
      weekdays: [],
      startMinutes: '',
      endMinutes: '',
      firstAppointmentOnly: false,
      channels: ['PUBLIC'],
      maxUses: undefined,
      perClientLimit: undefined,
      minPurchase: undefined,
    };
  }
  return {
    name: promotion.name,
    description: promotion.description ?? '',
    code: promotion.code ?? '',
    type: promotion.type,
    value: promotion.value,
    scope: promotion.scope,
    targetIds: promotion.targetIds ?? [],
    stackable: promotion.stackable,
    state: promotion.state ?? 'DRAFT',
    startAt: promotion.startAt.slice(0, 16),
    endAt: promotion.endAt.slice(0, 16),
    weekdays: promotion.weekdays ?? [],
    startMinutes: promotion.startMinutes === null ? '' : minutesToTime(promotion.startMinutes),
    endMinutes: promotion.endMinutes === null ? '' : minutesToTime(promotion.endMinutes),
    firstAppointmentOnly: promotion.firstAppointmentOnly,
    channels: promotion.channels?.length ? promotion.channels : ['PUBLIC'],
    maxUses: promotion.maxUses ?? undefined,
    perClientLimit: promotion.perClientLimit || undefined,
    minPurchase: promotion.minPurchase ?? undefined,
  };
}

/** Minutos desde 00:00 → `HH:MM` (string vazia quando null). */
function minutesToTime(minutes: number | null): string {
  if (minutes === null) return '';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

/**
 * Formulário de promoção (dono).
 *
 * O formulário manda **ids e regras** — nunca preço final. O servidor decide
 * qual promoção vale, calcula o desconto e registra o snapshot no agendamento.
 */
export const PromotionForm: React.FC<PromotionFormProps> = ({
  open,
  barbershopId,
  services,
  categories,
  combos,
  promotion,
  onClose,
  onSaved,
}) => {
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<PromotionFormData>({
    resolver: zodResolver(PromotionFormSchema),
    mode: 'onChange',
    defaultValues: defaultValues(null),
  });

  useEffect(() => {
    if (!open) return;
    setFormError('');
    reset(defaultValues(promotion));
  }, [open, promotion, reset]);

  // `watch` do react-hook-form: a biblioteca de formulários do painel não é
  // memoizável pelo React Compiler (regra `incompatible-library`).
  // eslint-disable-next-line react-hooks/incompatible-library -- watch() do react-hook-form (lib de formulários do painel)
  const [scope, type, targetIds, weekdays, channels] = watch([
    'scope',
    'type',
    'targetIds',
    'weekdays',
    'channels',
  ]);

  /** Alvos possíveis conforme o escopo escolhido. */
  const targetOptions = useMemo<TargetOption[]>(() => {
    if (scope === 'SERVICES') {
      return services.map(service => ({ id: service.id, label: service.name }));
    }
    if (scope === 'CATEGORIES') {
      return categories.map(category => ({ id: category.id, label: category.name }));
    }
    if (scope === 'COMBOS') {
      return combos.map(combo => ({ id: combo.id, label: combo.name }));
    }
    return [];
  }, [scope, services, categories, combos]);

  const toggleTarget = (id: string) => {
    const next = targetIds.includes(id) ? targetIds.filter(item => item !== id) : [...targetIds, id];
    setValue('targetIds', next, { shouldValidate: true, shouldDirty: true });
  };

  const toggleWeekday = (day: number) => {
    const next = weekdays.includes(day) ? weekdays.filter(item => item !== day) : [...weekdays, day];
    setValue('weekdays', next, { shouldDirty: true });
  };

  const toggleChannel = (channel: PromotionChannel) => {
    const next = channels.includes(channel)
      ? channels.filter(item => item !== channel)
      : [...channels, channel];
    setValue('channels', next, { shouldDirty: true });
  };

  const onSubmit = handleSubmit(async data => {
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        name: data.name.trim(),
        description: data.description?.trim() ? data.description.trim() : null,
        code: data.code?.trim() ? data.code.trim().toUpperCase() : null,
        type: data.type,
        value: data.value,
        scope: data.scope,
        targetIds: data.scope === 'ALL' ? [] : data.targetIds,
        stackable: data.stackable,
        state: data.state,
        startAt: toIso(data.startAt),
        endAt: toIso(data.endAt),
        weekdays: data.weekdays,
        startMinutes: timeToMinutes(data.startMinutes),
        endMinutes: timeToMinutes(data.endMinutes),
        firstAppointmentOnly: data.firstAppointmentOnly,
        // `professionalIds` fica de fora: o servidor usa [] por padrão na
        // criação e a edição não pode zerar uma restrição já existente.
        channels: data.channels,
        maxUses: data.maxUses ?? null,
        perClientLimit: data.perClientLimit ?? 0,
        minPurchase: data.minPurchase ?? null,
      };

      const saved = promotion
        ? await offersApi.updatePromotion(barbershopId, promotion.id, payload)
        : await offersApi.createPromotion(barbershopId, payload);

      onSaved(saved);
      onClose();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Erro ao salvar a promoção.'));
    } finally {
      setSaving(false);
    }
  });

  return (
    <ModalShell
      open={open}
      title={promotion ? 'Editar promoção' : 'Nova promoção'}
      titleId="promotion-form-title"
      loading={saving}
      onClose={onClose}
      variant="sheet"
      footer={
        <>
          <button
            type="button"
            onClick={() => void onSubmit()}
            disabled={saving}
            className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-accent px-3 py-2.5 text-xs font-bold text-accent-fg disabled:opacity-50"
          >
            {saving ? <Loader2 className="animate-spin" size={14} /> : <Save size={14} />}
            {promotion ? 'Salvar alterações' : 'Criar promoção'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-text-muted hover:text-text-secondary"
          >
            Cancelar
          </button>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">
            {formError}
          </p>
        )}

        <PromotionFormFields
          register={register}
          control={control}
          errors={errors}
          type={type}
          scope={scope}
          targetIds={targetIds}
          targetOptions={targetOptions}
          weekdays={weekdays}
          channels={channels}
          onTypeChange={(next: PromotionType) => setValue('type', next)}
          onScopeChange={(next: PromotionScope) => {
            setValue('scope', next, { shouldValidate: true, shouldDirty: true });
            setValue('targetIds', [], { shouldDirty: true });
          }}
          onToggleTarget={toggleTarget}
          onToggleWeekday={toggleWeekday}
          onToggleChannel={toggleChannel}
        />
      </form>
    </ModalShell>
  );
};
