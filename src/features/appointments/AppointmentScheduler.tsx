import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Service, StaffMember, ShopSettings } from '../../types';
import { AppointmentSchema, AppointmentFormData } from '../../schemas';
import {
  AvailabilitySlot,
  getDayTimeSlots,
  isShopDayClosed,
  isSlotAvailable,
  addDays,
} from '../../utils/schedulingUtils';
import { maskPhone } from '../../utils/documentUtils';
import {
  LuCalendar as Calendar,
  LuUser as User,
  LuCircleCheck as CheckCircle,
  LuSmartphone as Smartphone,
  LuCircleAlert as AlertCircle,
  LuClock as Clock,
  LuBadgePercent as BadgePercent,
  LuTag as Tag,
} from 'react-icons/lu';
import { DynamicIcon } from '../../components/ui/DynamicIcon';
import { ServiceImage } from '../../components/ui/ServiceImage';
import { ThemedCalendar, toLocalISO } from '../../components/ui/ThemedCalendar';
import { Avatar } from '../../components/ui/Avatar';
import type { PublicSaleProduct } from '../../infra/productsApi';
import { offersApi, PublicOfferCombo, PublicOffers } from '../../infra/offersApi';
import { isAdvertisingRestricted } from '../../shared/segments';
import { PriceSummary } from '../offers/PriceSummary';
import { CouponField } from '../offers/CouponField';
import { usePricingQuote } from '../offers/usePricingQuote';
import { ReferenceImageUploader } from './ReferenceImageUploader';
import type { ReferenceImagesSelection } from '../../infra/referenceImagesApi';
import { getErrorMessage } from '../../utils/errorMessage';

interface AppointmentSchedulerProps {
  services: Service[];
  staff: StaffMember[];
  settings: ShopSettings;
  occupancy?: AvailabilitySlot[];
  availableSlots?: string[];
  availableSlotsLoading?: boolean;
  publicProducts?: PublicSaleProduct[];
  /** Id do salão — habilita a cotação de preço (combos/promoções). */
  barbershopId?: string | null;
  onBook: (data: AppointmentFormData) => Promise<unknown>;
  onDateChange?: (date: string, staffId?: string, serviceId?: string) => void;
}

export const AppointmentScheduler: React.FC<AppointmentSchedulerProps> = ({
  services,
  staff,
  settings,
  occupancy = [],
  availableSlots,
  availableSlotsLoading = false,
  publicProducts = [],
  barbershopId,
  onBook,
  onDateChange,
}) => {
  const [bookingComplete, setBookingComplete] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [manageToken, setManageToken] = useState<string | null>(null);
  const [reservedProducts, setReservedProducts] = useState<Record<string, number>>({});
  // Segmento com publicidade restrita não divulga preços, combos nem cupons.
  const hidePrices = isAdvertisingRestricted(settings.businessSegment);
  const [offers, setOffers] = useState<PublicOffers | null>(null);
  const [selectedComboId, setSelectedComboId] = useState<string>('');
  const [couponCode, setCouponCode] = useState('');
  // Imagens de referência (opcional). A configuração vem do BACKEND
  // (`GET /barbershops/:id` → `referenceImages`): segmento desligado ⇒
  // `enabled === false` ⇒ nada é renderizado e NENHUMA chamada de rede é feita.
  const referenceImagesConfig = settings.referenceImages ?? null;
  const referenceImagesEnabled = Boolean(referenceImagesConfig?.enabled);
  const [referenceImages, setReferenceImages] = useState<ReferenceImagesSelection>({
    ids: [],
  });

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<AppointmentFormData>({
    resolver: zodResolver(AppointmentSchema),
    defaultValues: {
      staffId: 'any',
      serviceId: '',
      comboId: undefined,
      couponCode: '',
      date: '',
      time: '',
      customerName: '',
      whatsapp: '',
    },
  });

  const [selectedServiceId, selectedStaffId, date, time, whatsapp, customerName] = useWatch({
    control,
    name: ['serviceId', 'staffId', 'date', 'time', 'whatsapp', 'customerName'],
  });

  const today = toLocalISO(new Date());
  const maxDate = toLocalISO(addDays(new Date(), 30));

  // ─── Ofertas do salão (combos e promoções) ───────────────────────────────
  // Segmento com publicidade restrita: nada é buscado (a API responde 403).
  useEffect(() => {
    if (!barbershopId || hidePrices) return;
    let active = true;
    offersApi
      .listPublicOffers(barbershopId)
      .then(result => {
        if (!active) return;
        setOffers(result);
      })
      .catch(() => {
        if (!active) return;
        setOffers(null);
      });
    return () => {
      active = false;
    };
  }, [barbershopId, hidePrices]);

  /** Carrinho para cotação — só ids: o preço é do servidor. */
  const pricingItems = useMemo(() => {
    if (selectedComboId) return [{ kind: 'COMBO' as const, refId: selectedComboId }];
    if (selectedServiceId) return [{ kind: 'SERVICE' as const, refId: selectedServiceId }];
    return [];
  }, [selectedComboId, selectedServiceId]);

  const { quote, loading: quoteLoading } = usePricingQuote({
    barbershopId,
    items: pricingItems,
    date,
    time,
    staffId: selectedStaffId,
    couponCode,
    enabled: !!date && !hidePrices && pricingItems.length > 0,
    channel: 'PUBLIC',
  });

  const selectCombo = (combo: PublicOfferCombo) => {
    setValue('time', '', { shouldValidate: false });
    if (selectedComboId === combo.id) {
      setSelectedComboId('');
      setValue('comboId', undefined, { shouldDirty: true });
      return;
    }
    setSelectedComboId(combo.id);
    setValue('comboId', combo.id, { shouldValidate: true, shouldDirty: true });
    setValue('serviceId', '', { shouldValidate: true, shouldDirty: true });
  };

  const selectService = (serviceId: string) => {
    setSelectedComboId('');
    setValue('comboId', undefined, { shouldDirty: true });
    setValue('serviceId', serviceId, { shouldValidate: true });
    setValue('time', '', { shouldValidate: false });
  };

  const onDateChangeRef = useRef(onDateChange);
  useEffect(() => {
    onDateChangeRef.current = onDateChange;
  }, [onDateChange]);

  useEffect(() => {
    if (date)
      onDateChangeRef.current?.(
        date,
        selectedStaffId !== 'any' ? selectedStaffId : undefined,
        selectedServiceId || undefined
      );
  }, [date, selectedStaffId, selectedServiceId]);

  const isDateClosed = useMemo(() => {
    if (!date) return false;
    return isShopDayClosed(new Date(date + 'T12:00:00'), settings);
  }, [date, settings]);

  const selectedService = services.find(s => s.id === selectedServiceId);

  const timeSlots = useMemo(() => {
    if (!date || isDateClosed || availableSlotsLoading || (!selectedServiceId && !selectedComboId)) return [];

    // Madrugada herdada de ontem (expediente que passa da meia-noite) + expediente de hoje.
    const slots = getDayTimeSlots(new Date(date + 'T12:00:00'), settings.schedule);
    if (!slots.length) return [];

    if (availableSlots) return availableSlots;
    return slots.filter(slot => isSlotAvailable(slot, selectedStaffId, occupancy, staff.length));
  }, [
    date,
    isDateClosed,
    settings.schedule,
    selectedStaffId,
    occupancy,
    staff.length,
    availableSlots,
    availableSlotsLoading,
    selectedServiceId,
    selectedComboId,
  ]);

  // Horários agrupados por período: lista curta de ler, em vez de uma grade única.
  const slotGroups = useMemo(() => {
    const groups: { label: string; slots: string[] }[] = [
      { label: 'Manhã', slots: [] },
      { label: 'Tarde', slots: [] },
      { label: 'Noite', slots: [] },
    ];
    for (const slot of timeSlots) {
      const hour = Number(slot.slice(0, 2));
      groups[hour < 12 ? 0 : hour < 18 ? 1 : 2].slots.push(slot);
    }
    return groups.filter(group => group.slots.length > 0);
  }, [timeSlots]);

  const dateLabel = date
    ? new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
    : '';

  const shortDateLabel = date
    ? new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    })
    : '';
  const selectedCombo = offers?.combos.find(combo => combo.id === selectedComboId);
  const summaryName = selectedCombo?.name ?? selectedService?.name ?? '';
  const summaryPrice = hidePrices
    ? null
    : quote
      ? quote.total
      : selectedCombo
        ? selectedCombo.price
        : (selectedService?.price ?? null);
  const steps = [
    { label: 'Serviço', done: Boolean(selectedServiceId || selectedComboId) },
    { label: 'Horário', done: Boolean(time) },
    {
      label: 'Seus dados',
      done: Boolean(customerName?.trim()) && (whatsapp ?? '').replace(/\D/g, '').length >= 10,
    },
  ];
  const quickDays = [0, 1].map(offset => {
    const day = addDays(new Date(), offset);
    const iso = toLocalISO(day);
    return {
      iso,
      label: offset === 0 ? 'Hoje' : 'Amanhã',
      sub: day.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' }),
      disabled: iso > maxDate || isShopDayClosed(day, settings),
    };
  });

  const selectedProducts = useMemo(
    () =>
      publicProducts
        .map(product => ({ product, quantity: reservedProducts[product.id] ?? 0 }))
        .filter(item => item.quantity > 0),
    [publicProducts, reservedProducts]
  );

  const reservedProductsTotal = selectedProducts.reduce(
    (sum, item) => sum + item.product.salePrice * item.quantity,
    0
  );

  const formatCurrency = (value: number) =>
    value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const changeProductQuantity = (product: PublicSaleProduct, delta: number) => {
    setReservedProducts(current => {
      const currentQty = current[product.id] ?? 0;
      const stockLimit = product.trackStock ? Math.max(0, Math.floor(product.stockQty)) : 10;
      const nextQty = Math.max(0, Math.min(stockLimit, currentQty + delta, 10));
      const next = { ...current };
      if (nextQty === 0) delete next[product.id];
      else next[product.id] = nextQty;
      return next;
    });
  };

  const onSubmit = async (data: AppointmentFormData) => {
    setSubmitError('');
    try {
      const created = (await onBook({
        ...data,
        serviceId: data.comboId ? undefined : data.serviceId,
        comboId: data.comboId,
        couponCode: data.couponCode?.trim() ? data.couponCode.trim().toUpperCase() : undefined,
        reservedProducts: selectedProducts.map(item => ({
          productId: item.product.id,
          quantity: item.quantity,
        })),
        // Imagens de referência (opcional): só as que subiram com sucesso.
        referenceImageIds: referenceImages.ids.length > 0 ? referenceImages.ids : undefined,
        referenceImageUploadSessionId: referenceImages.uploadSessionId,
      })) as { manageToken?: string } | undefined;
      setManageToken(created?.manageToken ?? null);
      setBookingComplete(true);
    } catch (error) {
      setSubmitError(getErrorMessage(error, 'Não foi possível concluir o agendamento. Tente novamente.'));
    }
  };

  const getEventDetails = () => {
    if (!selectedService || !date || !time) return null;
    const startTime = new Date(`${date}T${time}`);
    const endTime = new Date(startTime.getTime() + selectedService.avgTimeMinutes * 60000);
    return {
      start: startTime,
      end: endTime,
      title: `${selectedService.name} - ${settings.shopName}`,
      details: `Agendamento na ${settings.shopName}. Serviço: ${selectedService.name}`,
      location: [settings.shopName, settings.address].filter(Boolean).join(', '),
    };
  };

  const generateGoogleLink = () => {
    const evt = getEventDetails();
    if (!evt) return '#';
    const fmt = (d: Date) => d.toISOString().replace(/-|:|\.\d\d\d/g, '');
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(evt.title)}&dates=${fmt(evt.start)}/${fmt(evt.end)}&details=${encodeURIComponent(evt.details)}&location=${encodeURIComponent(evt.location)}`;
  };

  const openNativeCalendar = () => {
    const evt = getEventDetails();
    if (!evt) return;
    const fmt = (d: Date) =>
      d
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}Z$/, 'Z');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Agenda Já//Appointment//PT-BR',
      'BEGIN:VEVENT',
      `UID:${Date.now()}@agendai`,
      `DTSTART:${fmt(evt.start)}`,
      `DTEND:${fmt(evt.end)}`,
      `SUMMARY:${evt.title}`,
      `DESCRIPTION:${evt.details}`,
      `LOCATION:${evt.location}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  if (bookingComplete) {
    return (
      <div className="bg-surface border border-border rounded-xl p-8 text-center animate-fade-in">
        <div className="w-20 h-20 bg-success/10 text-success rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle size={40} />
        </div>
        <h1 className="text-2xl font-bold text-text-primary mb-2">Agendamento Confirmado!</h1>
        <p className="text-text-secondary mb-6">
          Te esperamos dia{' '}
          <span className="text-text-primary font-bold">
            {new Date(date + 'T12:00:00').toLocaleDateString('pt-BR')}
          </span>{' '}
          às <span className="text-text-primary font-bold">{time}</span>.
        </p>
        {selectedProducts.length > 0 && (
          <div className="mb-6 rounded-xl border border-border bg-bg p-4 text-left">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-text-muted">
              Produtos reservados
            </p>
            <div className="space-y-2">
              {selectedProducts.map(item => (
                <div
                  key={item.product.id}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="font-medium text-text-primary">{item.product.name}</span>
                  <span className="shrink-0 text-text-secondary">
                    {item.quantity}x {formatCurrency(item.product.salePrice)}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-text-muted">
              O pagamento e confirmado direto no salao.
            </p>
          </div>
        )}
        <div className="space-y-3">
          <a
            href={generateGoogleLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 bg-surface-2 hover:bg-border-strong text-text-primary text-xs font-bold rounded-xl flex items-center justify-center gap-2 border border-border-strong"
          >
            <Calendar size={16} className="text-support" /> Adicionar ao Google Agenda
          </a>
          <button
            type="button"
            onClick={openNativeCalendar}
            className="w-full py-3 bg-surface-2 hover:bg-border-strong text-text-primary text-xs font-bold rounded-xl flex items-center justify-center gap-2 border border-border-strong"
          >
            <Calendar size={16} className="text-accent" /> Adicionar ao calendário
          </button>
          {manageToken && (
            <a
              href={`/agendamento/gerenciar#token=${encodeURIComponent(manageToken)}`}
              className="w-full py-3 bg-accent/10 hover:bg-accent/20 text-accent text-xs font-bold rounded-xl flex items-center justify-center gap-2 border border-accent/30"
            >
              Gerenciar agendamento
            </a>
          )}
          <button
            onClick={() => {
              setBookingComplete(false);
              setValue('serviceId', '');
              setValue('date', '');
              setValue('time', '');
              setValue('comboId', undefined);
              setValue('couponCode', '');
              setSelectedComboId('');
              setCouponCode('');
              setReservedProducts({});
              setReferenceImages({ ids: [] });
            }}
            className="mt-4 text-accent text-sm font-bold hover:underline"
          >
            Realizar novo agendamento
          </button>
        </div>
      </div>
    );
  }

  if (!date) {
    return (
      <section
        className="rounded-2xl border border-border bg-surface p-4 shadow-xl animate-fade-in @min-[640px]:p-6"
        aria-labelledby="booking-date-title"
      >
        <div className="mb-5 flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <Calendar size={22} aria-hidden="true" />
          </span>
          <div>
            <h1 id="booking-date-title" className="text-xl font-bold text-text-primary">Escolha o dia</h1>
            <p className="mt-1 text-sm text-text-secondary">
              Toque em uma data. Em seguida você escolhe o serviço e o horário.
            </p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3">
          {quickDays.map(day => (
            <button
              key={day.iso}
              type="button"
              disabled={day.disabled}
              onClick={() => {
                setValue('date', day.iso, { shouldValidate: true });
                setValue('time', '', { shouldValidate: false });
              }}
              className="min-h-14 rounded-xl border border-border bg-bg px-4 py-2 text-left transition-colors hover:border-accent/60 hover:bg-selection focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-border disabled:hover:bg-bg"
            >
              <span className="block text-sm font-bold text-text-primary">{day.label}</span>
              <span className="block text-xs capitalize text-text-muted">
                {day.disabled ? 'Fechado' : day.sub}
              </span>
            </button>
          ))}
        </div>

        <p className="mb-2 text-sm font-semibold text-text-secondary">Ou escolha outra data</p>
        <div className="mx-auto max-w-md rounded-2xl border border-border bg-bg p-2 @min-[640px]:p-4">
          <ThemedCalendar
            value=""
            min={today}
            max={maxDate}
            isDayDisabled={day => isShopDayClosed(day, settings)}
            onChange={iso => {
              setValue('date', iso, { shouldValidate: true });
              setValue('time', '', { shouldValidate: false });
            }}
          />
        </div>
        <p className="mt-4 text-center text-xs text-text-muted">
          Dias em que o salão está fechado aparecem apagados.
        </p>
      </section>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-surface shadow-xl animate-fade-in">
      <div className="p-4 @min-[640px]:p-6">
        <form onSubmit={handleSubmit(onSubmit, () => setSubmitError('Confira os campos do agendamento e tente novamente.'))} className="space-y-7">
          {/* Dia escolhido + progresso */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-bg p-3 pl-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                  <Calendar size={20} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-text-muted">Seu dia</p>
                  <p className="truncate text-sm font-bold capitalize text-text-primary">{dateLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setValue('date', '', { shouldValidate: false });
                  setValue('time', '', { shouldValidate: false });
                  setValue('serviceId', '', { shouldValidate: false });
                  setValue('comboId', undefined, { shouldValidate: false });
                  setSelectedComboId('');
                }}
                className="min-h-11 shrink-0 rounded-xl border border-border px-4 text-sm font-semibold text-accent transition-colors hover:bg-selection focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
              >
                Alterar dia
              </button>
              <input type="hidden" {...register('date')} />
            </div>
            {errors.date && (
              <p className="text-danger text-xs flex items-center gap-1">
                <AlertCircle size={12} /> {errors.date.message}
              </p>
            )}

            <ol aria-label="Progresso do agendamento" className="flex items-center gap-2">
              {steps.map((step, index) => (
                <li key={step.label} className="flex flex-1 items-center gap-2">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-2xs font-bold ${step.done
                        ? 'bg-accent text-accent-fg'
                        : 'border border-border-strong text-text-muted'
                      }`}
                    aria-hidden="true"
                  >
                    {step.done ? <CheckCircle size={14} /> : index + 1}
                  </span>
                  <span
                    className={`truncate text-xs font-semibold ${step.done ? 'text-text-primary' : 'text-text-muted'}`}
                  >
                    {step.label}
                    <span className="sr-only">{step.done ? ' (concluído)' : ' (pendente)'}</span>
                  </span>
                  {index < steps.length - 1 && (
                    <span className="h-px flex-1 bg-border" aria-hidden="true" />
                  )}
                </li>
              ))}
            </ol>
          </div>

          {/* SEÇÃO 1: SERVIÇOS */}
          <div className="space-y-3 animate-fade-in">
            <h1 className="text-lg font-bold text-text-primary mb-2 flex items-center gap-2">
              <CheckCircle size={18} className="text-accent" /> Selecione o Serviço
            </h1>
            <div className="grid grid-cols-1 gap-2.5">
              {services.map(service => {
                const selected = selectedServiceId === service.id && !selectedComboId;
                return (
                  <button
                    key={service.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectService(service.id)}
                    className={`group flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border p-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${selected
                        ? 'border-accent bg-selection'
                        : 'border-border bg-bg hover:border-border-strong hover:bg-surface-2'
                      }`}
                  >
                    <ServiceImage service={service} className="h-12 w-12" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-bold text-text-primary">{service.name}</span>
                      <span className="block text-xs font-medium text-text-muted">
                        ~{service.avgTimeMinutes} min
                      </span>
                    </span>
                    {!hidePrices && (
                      <span className="shrink-0 text-sm font-bold text-text-primary">
                        {formatCurrency(service.price)}
                      </span>
                    )}
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${selected
                          ? 'border-accent bg-accent text-accent-fg'
                          : 'border-border-strong text-transparent'
                        }`}
                      aria-hidden="true"
                    >
                      <CheckCircle size={14} />
                    </span>
                  </button>
                );
              })}
            </div>
            {errors.serviceId && (
              <p className="text-danger text-xs mt-1 flex items-center gap-1">
                <AlertCircle size={12} /> {errors.serviceId.message}
              </p>
            )}
          </div>

          {/* Combos do salão (ofertas públicas) */}
          {!hidePrices && (offers?.combos.length ?? 0) > 0 && (
            <>
              <div className="border-t border-border"></div>
              <div className="space-y-4 animate-fade-in">
                <h3 className="text-lg font-bold text-text-primary mb-1 flex items-center gap-2">
                  <BadgePercent size={18} className="text-accent" /> Combos do salão
                </h3>
                <p className="text-xs text-text-muted">
                  Economize escolhendo um combo — o preço final é calculado pelo salão.
                </p>
                <div className="grid grid-cols-1 gap-3">
                  {offers?.combos.map(combo => {
                    const selected = selectedComboId === combo.id;
                    return (
                      <button
                        key={combo.id}
                        type="button"
                        onClick={() => selectCombo(combo)}
                        aria-pressed={selected}
                        className={`cursor-pointer p-4 rounded-xl border transition-all text-left relative overflow-hidden ${selected
                            ? 'bg-selection border-accent/50'
                            : 'bg-bg border-border hover:border-border-strong hover:bg-surface'
                          }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h4 className="font-bold text-text-primary text-base">{combo.name}</h4>
                            {combo.description && (
                              <p className="mt-0.5 text-xs text-text-muted">{combo.description}</p>
                            )}
                          </div>
                          {selected && (
                            <CheckCircle size={18} className="shrink-0 text-accent" />
                          )}
                        </div>
                        <p className="mt-1 text-xs text-text-muted font-medium">
                          {combo.services.map(service => service.name).join(' + ')} ·{' '}
                          ~{combo.durationMinutes} min
                        </p>
                        <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-sm">
                          {combo.savings > 0 && (
                            <span className="text-xs text-text-muted line-through">
                              {formatCurrency(combo.listPrice)}
                            </span>
                          )}
                          <span className="font-black text-accent">{formatCurrency(combo.price)}</span>
                          {combo.savingsPercent > 0 && (
                            <span className="text-xs font-bold text-success">
                              economia de {combo.savingsPercent}%
                            </span>
                          )}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <div className="border-t border-border"></div>

          {/* SEÇÃO 2: PROFISSIONAL */}
          <div className="space-y-3 animate-fade-in">
            <h3 className="text-lg font-bold text-text-primary flex items-center gap-2">
              <User size={18} className="text-accent" /> Profissional
            </h3>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              <button
                type="button"
                aria-pressed={selectedStaffId === 'any'}
                onClick={() => {
                  setValue('staffId', 'any', { shouldValidate: true });
                  setValue('time', '', { shouldValidate: false });
                }}
                className={`flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border py-1 pl-3 pr-4 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${selectedStaffId === 'any' ? 'border-accent bg-selection' : 'border-border bg-bg hover:border-border-strong'
                  }`}
              >
                <User size={18} className="text-text-secondary" />
                <span className="text-sm font-semibold text-text-primary">Qualquer</span>
              </button>
              {staff.map(member => (
                <button
                  key={member.id}
                  type="button"
                  aria-pressed={selectedStaffId === member.id}
                  onClick={() => {
                    setValue('staffId', member.id, { shouldValidate: true });
                    setValue('time', '', { shouldValidate: false });
                  }}
                  className={`flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border py-1 pl-1 pr-4 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${selectedStaffId === member.id ? 'border-accent bg-selection' : 'border-border bg-bg hover:border-border-strong'
                    }`}
                >
                  <Avatar src={member.avatarUrl} name={member.name} size="xs" />
                  <span className="text-sm font-semibold text-text-primary">{member.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-border"></div>

          {/* SEÇÃO 3: HORÁRIO */}
          <div className="space-y-3 animate-fade-in">
            <h3 className="text-lg font-bold text-text-primary flex items-center gap-2">
              <Clock size={18} className="text-accent" /> Horário
            </h3>
            <fieldset className="min-w-0">
              <legend className="sr-only">Horários disponíveis</legend>
              {timeSlots.length === 0 ? (
                <div
                  className={`text-center py-5 rounded-2xl text-sm border border-dashed transition-colors
                                    ${isDateClosed ? 'border-danger/50 text-danger bg-danger/5' : 'border-border bg-bg text-text-muted'}
                                `}
                >
                  {availableSlotsLoading ? (
                    'Buscando horários disponíveis…'
                  ) : !selectedServiceId && !selectedComboId ? (
                    'Escolha um serviço ou combo para ver os horários.'
                  ) : isDateClosed ? (
                    <span className="flex items-center justify-center gap-2">
                      <AlertCircle size={14} /> Fechado neste dia. Escolha outra data.
                    </span>
                  ) : date ? (
                    'Nenhum horário livre neste dia. Tente outra data.'
                  ) : (
                    'Selecione uma data para ver os horários'
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {slotGroups.map(group => (
                    <div key={group.label}>
                      <p className="mb-2 text-xs font-semibold text-text-muted">{group.label}</p>
                      <div className="grid grid-cols-4 gap-2">
                        {group.slots.map(slot => (
                          <button
                            key={slot}
                            type="button"
                            aria-pressed={time === slot}
                            onClick={() => setValue('time', slot, { shouldValidate: true })}
                            className={`min-h-11 rounded-xl border text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${time === slot
                                ? 'border-accent bg-accent text-accent-fg'
                                : 'border-border bg-bg text-text-secondary hover:border-accent/60 hover:bg-selection'
                              }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {errors.time && (
                <p className="text-danger text-xs mt-2 flex items-center gap-1">
                  <AlertCircle size={12} /> {errors.time.message}
                </p>
              )}
            </fieldset>
          </div>

          <div className="border-t border-border"></div>

          {publicProducts.length > 0 && (
            <>
              <div className="space-y-4 animate-fade-in">
                <div>
                  <h3 className="text-lg font-bold text-text-primary mb-1 flex items-center gap-2">
                    <DynamicIcon name="ShoppingBag" size={18} className="text-accent" />
                    Produtos para reservar
                  </h3>
                  <p className="text-xs text-text-muted">
                    Opcional. O salão separa para você e confirma o pagamento no atendimento.
                  </p>
                </div>

                <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
                  {publicProducts.map(product => {
                    const quantity = reservedProducts[product.id] ?? 0;
                    const disabledAdd =
                      product.trackStock && quantity >= Math.floor(product.stockQty);

                    return (
                      <article
                        key={product.id}
                        className={`snap-start min-w-[180px] max-w-[180px] rounded-xl border bg-bg p-3 transition-all ${quantity > 0
                            ? 'border-accent/60 shadow-sm shadow-accent/10'
                            : 'border-border hover:border-border-strong'
                          }`}
                      >
                        <div className="aspect-square overflow-hidden rounded-lg bg-surface border border-border mb-3">
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-text-muted">
                              <DynamicIcon name="Package" size={32} />
                            </div>
                          )}
                        </div>
                        <p className="line-clamp-2 min-h-[2.5rem] text-sm font-bold text-text-primary">
                          {product.name}
                        </p>
                        <p className="mt-1 text-sm font-black text-accent">
                          {formatCurrency(product.salePrice)}
                        </p>
                        {product.description && (
                          <p className="mt-1 line-clamp-2 text-2xs text-text-muted">
                            {product.description}
                          </p>
                        )}

                        <div className="mt-3 flex items-center justify-between rounded-lg border border-border bg-surface p-1">
                          <button
                            type="button"
                            onClick={() => changeProductQuantity(product, -1)}
                            disabled={quantity === 0}
                            className="h-8 w-8 rounded-md text-text-secondary transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label={`Remover ${product.name}`}
                          >
                            -
                          </button>
                          <span className="text-sm font-bold text-text-primary">{quantity}</span>
                          <button
                            type="button"
                            onClick={() => changeProductQuantity(product, 1)}
                            disabled={disabledAdd}
                            className="h-8 w-8 rounded-md bg-surface-2 text-text-primary transition hover:bg-border-strong disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label={`Adicionar ${product.name}`}
                          >
                            +
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {selectedProducts.length > 0 && (
                  <div className="rounded-xl border border-accent/25 bg-selection px-4 py-3 text-sm">
                    <p className="font-bold text-text-primary">
                      {selectedProducts.length} produto(s) reservado(s)
                    </p>
                    <p className="text-xs text-text-secondary">
                      Total estimado: {formatCurrency(reservedProductsTotal)}. Pagamento no salão.
                    </p>
                  </div>
                )}
              </div>

              <div className="border-t border-border"></div>
            </>
          )}

          {/* SEÇÃO 4: DADOS PESSOAIS */}
          <div className="space-y-3 animate-fade-in">
            <h3 className="text-lg font-bold text-text-primary flex items-center gap-2">
              <User size={18} className="text-accent" /> Seus Dados
            </h3>
            <div className="space-y-3">
              <div>
                <label htmlFor="booking-name" className="mb-1.5 block text-sm font-semibold text-text-secondary">
                  Nome
                </label>
                <div className="relative">
                  <input
                    id="booking-name"
                    type="text"
                    autoComplete="name"
                    className={`min-h-12 w-full bg-bg border rounded-xl px-4 pr-11 text-text-primary focus:ring-2 focus:ring-accent outline-none transition-all ${errors.customerName ? 'border-danger' : 'border-border'}`}
                    placeholder="Seu nome completo"
                    {...register('customerName')}
                  />
                  <User
                    className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-text-muted"
                    size={18}
                    aria-hidden="true"
                  />
                </div>
                {errors.customerName && (
                  <p className="text-danger text-xs mt-1 flex items-center gap-1">
                    <AlertCircle size={12} /> {errors.customerName.message}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="booking-whatsapp" className="mb-1.5 block text-sm font-semibold text-text-secondary">
                  WhatsApp
                </label>
                <div className="relative">
                  <input
                    id="booking-whatsapp"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    className={`min-h-12 w-full bg-bg border rounded-xl px-4 pr-11 text-text-primary focus:ring-2 focus:ring-accent outline-none transition-all ${errors.whatsapp ? 'border-danger' : 'border-border'}`}
                    placeholder="WhatsApp (11) 99999-9999"
                    value={whatsapp ?? ''}
                    onChange={e =>
                      setValue('whatsapp', maskPhone(e.target.value), { shouldValidate: true })
                    }
                  />
                  <Smartphone
                    className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-text-muted"
                    size={18}
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1.5 text-xs text-text-muted">
                  Enviamos a confirmação e o lembrete por aqui.
                </p>
                {errors.whatsapp && (
                  <p className="text-danger text-xs mt-1 flex items-center gap-1">
                    <AlertCircle size={12} /> {errors.whatsapp.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Imagens de referência (opcional) — só quando o salão/segmento aceita */}
          {referenceImagesEnabled && referenceImagesConfig && barbershopId && (
            <>
              <div className="border-t border-border"></div>
              <ReferenceImageUploader
                barbershopId={barbershopId}
                config={referenceImagesConfig}
                channel="PUBLIC"
                phone={whatsapp ?? undefined}
                onSelectionChange={setReferenceImages}
              />
            </>
          )}

          {/* Cupom + resumo de preço (do servidor) */}
          {!hidePrices && barbershopId && (pricingItems.length > 0 || couponCode) && (
            <div className="space-y-4 animate-fade-in">
              <div className="border-t border-border"></div>
              <div>
                <h3 className="text-lg font-bold text-text-primary mb-1 flex items-center gap-2">
                  <Tag size={18} className="text-accent" /> Cupom de desconto
                </h3>
                <p className="text-xs text-text-muted mb-3">
                  Tem um cupom? Aplique para ver o desconto calculado pelo salão.
                </p>
                <CouponField
                  barbershopId={barbershopId}
                  value={couponCode}
                  onChange={code => {
                    setCouponCode(code);
                    setValue('couponCode', code, { shouldDirty: true });
                  }}
                  date={date}
                  time={time}
                />
              </div>

              {quote && (
                <PriceSummary
                  label="Resumo do agendamento"
                  listPrice={quote.listPrice}
                  discountAmount={quote.discountAmount}
                  totalPrice={quote.total}
                />
              )}
              {quoteLoading && (
                <p className="text-xs text-text-muted">Calculando preço…</p>
              )}
            </div>
          )}

          {submitError && (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
              <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </p>
          )}
          <div className="sticky bottom-0 z-10 -mx-4 -mb-4 border-t border-border bg-surface/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur @min-[640px]:-mx-6 @min-[640px]:-mb-6 @min-[640px]:px-6 rounded-b-2xl">
            {summaryName && (
              <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                <p className="min-w-0 truncate font-semibold text-text-primary">
                  {`${summaryName} · ${shortDateLabel}${time ? ` · ${time}` : ''}`}
                </p>
                {summaryPrice !== null && (
                  <p className="shrink-0 font-bold text-text-primary">
                    {quoteLoading ? '…' : formatCurrency(summaryPrice)}
                  </p>
                )}
              </div>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-accent-active-border bg-accent-active-bg py-3.5 font-bold text-accent-active-fg shadow-lg transition-colors hover:bg-accent-action-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-wait disabled:opacity-70"
            >
              <CheckCircle size={20} /> {isSubmitting ? 'Confirmando agendamento…' : 'Confirmar Agendamento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
