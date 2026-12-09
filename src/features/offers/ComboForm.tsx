import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  LuLoaderCircle as Loader2,
  LuPlus as Plus,
} from 'react-icons/lu';
import { ComboFormSchema, ComboFormData } from '../../schemas.offers';
import { ModalShell } from '../../components/patterns/ModalShell';
import { catalogApi, ServiceCombo, ServiceComboInput } from '../../infra/catalogApi';
import { Service } from '../../types';
import { getErrorMessage } from '../../utils/errorMessage';
import { formatDecimalPtBr, parseDecimalPtBr } from '../../utils/formatters';
import { ComboFormFields } from './ComboFormFields';
import { buildSuggestedComboName } from './comboName';

interface ComboFormProps {
  open: boolean;
  barbershopId: string;
  services: Service[];
  /** Combo em edição (undefined = novo). */
  combo?: ServiceCombo | null;
  onClose: () => void;
  onSaved: (combo: ServiceCombo) => void;
}

/** `datetime-local` → ISO (o backend valida em America/Sao_Paulo). */
function toIso(value: string | undefined | null): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/** Valores iniciais do formulário (novo ou edição). */
function defaultValues(combo?: ServiceCombo | null): ComboFormData {
  if (!combo) {
    return {
      name: '',
      description: '',
      priceMode: 'FIXED',
      // Os dois preços são textos independentes: vazios = placeholder
      // (nunca "0" pré-preenchido).
      comboPrice: '',
      discountPercent: '',
      serviceIds: [],
      validFrom: '',
      validUntil: '',
      isActive: true,
    };
  }
  return {
    name: combo.name,
    description: combo.description ?? '',
    priceMode:
      combo.discountPercent !== null && combo.discountPercent !== undefined
        ? 'PERCENT'
        : 'FIXED',
    // Formato pt-BR de 2 casas (mesmo do onBlur do campo): "52,50".
    comboPrice: formatDecimalPtBr(combo.comboPrice ?? 0),
    // Sem desconto salvo → campo vazio com placeholder (não "0").
    discountPercent:
      combo.discountPercent !== null && combo.discountPercent !== undefined
        ? String(combo.discountPercent)
        : '',
    serviceIds: combo.items.map(item => item.serviceId),
    validFrom: combo.validFrom ? combo.validFrom.slice(0, 16) : '',
    validUntil: combo.validUntil ? combo.validUntil.slice(0, 16) : '',
    isActive: combo.isActive,
  };
}

/**
 * Payloads de criação e edição — **só o campo do modo ativo viaja**.
 *
 * - Edição (PATCH): no modo percentual o `comboPrice` fica de fora — o
 *   servidor calcula Σ tabela − %; no modo fixo o `discountPercent` vai
 *   `null`, que é o que desliga o cálculo do servidor (sem isto ele
 *   manteria o percentual antigo e ignoraria o preço fixo).
 * - Criação (POST): o contrato exige `comboPrice`; no modo percentual ele
 *   vem `0` e é **ignorado** pelo servidor, que grava Σ tabela − % (regra
 *   dele, intacta). Nada aqui calcula preço final no front.
 */
function buildPayloads(data: ComboFormData): {
  updatePayload: Partial<ServiceComboInput>;
  createPayload: ServiceComboInput;
} {
  const common = {
    name: data.name.trim(),
    description: data.description?.trim() ? data.description.trim() : null,
    validFrom: toIso(data.validFrom),
    validUntil: toIso(data.validUntil),
    isActive: data.isActive,
    items: data.serviceIds.map((serviceId, index) => ({ serviceId, sortOrder: index })),
  };
  const updatePayload: Partial<ServiceComboInput> =
    data.priceMode === 'FIXED'
      ? { ...common, comboPrice: parseDecimalPtBr(data.comboPrice), discountPercent: null }
      : { ...common, discountPercent: parseDecimalPtBr(data.discountPercent) };
  const createPayload: ServiceComboInput = {
    ...common,
    comboPrice: data.priceMode === 'FIXED' ? parseDecimalPtBr(data.comboPrice) : 0,
    discountPercent: data.priceMode === 'PERCENT' ? parseDecimalPtBr(data.discountPercent) : null,
  };
  return { updatePayload, createPayload };
}

/**
 * Formulário de combo (dono).
 *
 * O formulário envia **apenas ids** dos serviços: o preço do combo, o rateio
 * entre os serviços e o preço final são calculados pelo servidor.
 */
export const ComboForm: React.FC<ComboFormProps> = ({
  open,
  barbershopId,
  services,
  combo,
  onClose,
  onSaved,
}) => {
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  /** O dono digitou o nome? Enquanto não digitar, o nome acompanha a seleção. */
  const [nameIsManual, setNameIsManual] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ComboFormData>({
    resolver: zodResolver(ComboFormSchema),
    mode: 'onChange',
    defaultValues: defaultValues(null),
  });

  useEffect(() => {
    if (!open) return;
    setFormError('');
    setNameIsManual(false);
    reset(defaultValues(combo));
  }, [open, combo, reset]);

  // `watch` do react-hook-form: a biblioteca de formulários do painel não é
  // memoizável pelo React Compiler (regra `incompatible-library`).
  // eslint-disable-next-line react-hooks/incompatible-library -- watch() do react-hook-form (lib de formulários do painel)
  const [priceMode, selectedIds, comboPrice, discountPercent, name] = watch([
    'priceMode',
    'serviceIds',
    'comboPrice',
    'discountPercent',
    'name',
  ]);

  /** Nome sugerido: serviços marcados, na ordem em que foram marcados. */
  const suggestedName = useMemo(
    () =>
      buildSuggestedComboName(
        selectedIds
          .map(id => services.find(service => service.id === id)?.name ?? '')
          .filter(Boolean),
      ),
    [selectedIds, services],
  );

  /**
   * O nome acompanha os serviços marcados — mas só enquanto o dono não digitar
   * o dele (campo vazio volta a ser automático). Em "Editar combo" o nome
   * salvo **nunca** é sobrescrito: a sugestão vira a ação explícita
   * "Usar nome sugerido: …".
   */
  useEffect(() => {
    if (combo || nameIsManual) return;
    if (name === suggestedName) return;
    setValue('name', suggestedName, { shouldDirty: false, shouldValidate: true });
  }, [combo, name, nameIsManual, setValue, suggestedName]);

  /** Aplica o nome sugerido (ação explícita — vale também na edição). */
  const applySuggestedName = () => {
    setNameIsManual(true);
    setValue('name', suggestedName, { shouldDirty: true, shouldValidate: true });
  };

  /** Digitação no campo de nome: campo vazio devolve o controle ao automático. */
  const handleNameInput = (value: string) => {
    setNameIsManual(value.trim() !== '');
  };

  /** Soma dos preços de tabela dos serviços escolhidos (só para pré-visualizar). */
  const listPrice = useMemo(
    () =>
      services
        .filter(service => selectedIds.includes(service.id))
        .reduce((acc, service) => acc + (service.price || 0), 0),
    [services, selectedIds]
  );

  /** Valores digitados nos campos de texto (`NaN` quando vazio). */
  const typedPrice = parseDecimalPtBr(comboPrice);
  const typedDiscount = parseDecimalPtBr(discountPercent);

  /** Preço previsto — o servidor é quem decide o valor final. */
  const estimatedPrice =
    priceMode === 'PERCENT'
      ? Math.max(listPrice * (1 - (Number.isNaN(typedDiscount) ? 0 : typedDiscount) / 100), 0)
      : Number.isNaN(typedPrice)
        ? 0
        : typedPrice;

  const toggleService = (serviceId: string) => {
    const next = selectedIds.includes(serviceId)
      ? selectedIds.filter(id => id !== serviceId)
      : [...selectedIds, serviceId];
    setValue('serviceIds', next, { shouldValidate: true, shouldDirty: true });
  };

  const onSubmit = handleSubmit(async data => {
    setSaving(true);
    setFormError('');
    try {
      const { updatePayload, createPayload } = buildPayloads(data);
      const saved = combo
        ? await catalogApi.updateCombo(barbershopId, combo.id, updatePayload)
        : await catalogApi.createCombo(barbershopId, createPayload);

      onSaved(saved);
      onClose();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Erro ao salvar o combo.'));
    } finally {
      setSaving(false);
    }
  });

  return (
    <ModalShell
      open={open}
      title={combo ? 'Editar combo' : 'Novo combo'}
      titleId="combo-form-title"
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
            {saving ? <Loader2 className="animate-spin" size={14} /> : <Plus size={14} />}
            {combo ? 'Salvar alterações' : 'Criar combo'}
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

        <ComboFormFields
          register={register}
          control={control}
          errors={errors}
          setValue={setValue}
          services={services}
          priceMode={priceMode}
          selectedIds={selectedIds}
          listPrice={listPrice}
          estimatedPrice={estimatedPrice}
          onToggleService={toggleService}
          name={name ?? ''}
          suggestedName={suggestedName}
          onApplySuggestedName={applySuggestedName}
          onNameInput={handleNameInput}
        />
      </form>
    </ModalShell>
  );
};
