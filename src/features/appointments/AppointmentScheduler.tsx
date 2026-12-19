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
  LuCircleCheck as CheckCircle,
  LuCircleAlert as AlertCircle,
  LuUsers as Users,
} from 'react-icons/lu';
import { DynamicIcon } from '../../components/ui/DynamicIcon';
import { ServiceImage } from '../../components/ui/ServiceImage';
import { toLocalISO } from '../../components/ui/ThemedCalendar';
import { BookingCalendar } from './BookingCalendar';
import { DayCarousel } from './DayCarousel';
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

  const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  const dateLabel = date
    ? upperFirst(
      new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      })
    )
    : '';

  const shortDateLabel = date
    ? upperFirst(
      new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      })
    )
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
  const serviceDone = Boolean(selectedServiceId || selectedComboId);
  const dataDone =
    Boolean(customerName?.trim()) && (whatsapp ?? '').replace(/\D/g, '').length >= 10;

  // Próximos dias em que o salão abre (até 10): um toque e o dia está escolhido.
  const dayCards = useMemo(() => {
    const cards: { iso: string; top: string; day: string; month: string }[] = [];
    for (let offset = 0; offset <= 21 && cards.length < 10; offset += 1) {
      const d = addDays(new Date(), offset);
      const iso = toLocalISO(d);
      if (iso > maxDate) break;
      if (isShopDayClosed(d, settings)) continue;
      cards.push({
        iso,
        top:
          offset === 0
            ? 'Hoje'
            : offset === 1
              ? 'Amanhã'
              : d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''),
        day: String(d.getDate()),
        month: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
      });
    }
    return cards;
  }, [maxDate, settings]);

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
    const pickDate = (iso: string) => {
      setValue('date', iso, { shouldValidate: true });
      setValue('time', '', { shouldValidate: false });
    };
    return (
      <section
        className="rounded-3xl border border-border bg-surface px-4 py-6 shadow-xl animate-fade-in @min-[640px]:px-8 @min-[640px]:py-8"
        aria-labelledby="booking-date-title"
      >
        <div className="mx-auto max-w-[34rem]">
          <h1
            id="booking-date-title"
            className="text-2xl font-extrabold tracking-tight text-text-primary @min-[640px]:text-3xl"
          >
            Escolha o dia
          </h1>
          <p className="mt-1.5 text-sm text-text-secondary">
            Depois você escolhe o serviço e o horário.
          </p>

          <DayCarousel cards={dayCards} onPick={pickDate} />

          <p className="mb-3 mt-7 text-sm font-bold text-text-primary">Outra data</p>
          <div className="rounded-2xl border border-border bg-bg p-4 @min-[640px]:p-5">
            <BookingCalendar
              min={today}
              max={maxDate}
              isDayClosed={day => isShopDayClosed(day, settings)}
              onSelect={pickDate}
            />
          </div>
          <p className="mt-3 text-xs text-text-muted">
            Dias fechados aparecem riscados.
          </p>
        </div>
      </section>
    );
  }

  return (
    <div className="rounded-3xl border border-border bg-surface shadow-xl animate-fade-in">
      <div className="px-4 py-6 @min-[640px]:px-8 @min-[640px]:py-8">
        <form
          onSubmit={handleSubmit(onSubmit, () =>
            setSubmitError('Confira os campos do agendamento e tente novamente.')
          )}
          className="mx-auto max-w-[34rem] space-y-9"
        >
          {/* Dia escolhido */}
          <div>
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-text-muted">Seu agendamento é em</p>
                <h1 className="truncate text-2xl font-extrabold tracking-tight text-text-primary @min-[640px]:text-3xl">
                  {dateLabel}
                </h1>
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
                className="min-h-11 shrink-0 rounded-full border border-border-strong px-4 text-sm font-bold text-text-primary transition-colors hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
              >
                Alterar dia
              </button>
              <input type="hidden" {...register('date')} />
            </div>
            {errors.date && (
              <p className="mt-2 flex items-center gap-1 text-xs text-danger">
                <AlertCircle size={12} /> {errors.date.message}
              </p>
            )}
          </div>

          {/* 1. Serviço */}
          <section className="animate-fade-in" aria-labelledby="booking-service-title">
            <SectionHeader id="booking-service-title" title="Serviço" done={serviceDone} />
            <div className="grid grid-cols-1 gap-2.5">
              {services.map(service => {
                const selected = selectedServiceId === service.id && !selectedComboId;
                return (
                  <button
                    key={service.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectService(service.id)}
                    className={`flex min-h-[4.5rem] cursor-pointer items-center gap-3.5 rounded-2xl border-2 p-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${
                      selected
                        ? 'border-accent-active-border bg-selection'
                        : 'border-border bg-bg hover:border-border-strong'
                    }`}
                  >
                    <ServiceImage service={service} className="h-14 w-14" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-bold text-text-primary">
                        {service.name}
                      </span>
                      <span className="block text-sm text-text-muted">
                        {service.avgTimeMinutes} min
                      </span>
                    </span>
                    {!hidePrices && (
                      <span className="shrink-0 text-base font-extrabold text-text-primary">
                        {formatCurrency(service.price)}
                      </span>
                    )}
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                        selected
                          ? 'border-accent-active-bg bg-accent-active-bg text-accent-active-fg'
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
              <p className="mt-2 flex items-center gap-1 text-xs text-danger">
                <AlertCircle size={12} /> {errors.serviceId.message}
              </p>
            )}
          </section>

          {/* Combos do salão (ofertas públicas) */}
          {!hidePrices && (offers?.combos.length ?? 0) > 0 && (
            <section className="animate-fade-in" aria-labelledby="booking-combos-title">
              <SectionHeader
                id="booking-combos-title"
                title="Combos do salão"
                hint="Preço final calculado pelo salão"
                done={Boolean(selectedComboId)}
              />
              <div className="grid grid-cols-1 gap-2.5">
                {offers?.combos.map(combo => {
                  const selected = selectedComboId === combo.id;
                  return (
                    <button
                      key={combo.id}
                      type="button"
                      onClick={() => selectCombo(combo)}
                      aria-pressed={selected}
                      className={`cursor-pointer rounded-2xl border-2 p-4 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${
                        selected
                          ? 'border-accent-active-border bg-selection'
                          : 'border-border bg-bg hover:border-border-strong'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-text-primary">{combo.name}</h3>
                          {combo.description && (
                            <p className="mt-0.5 text-sm text-text-muted">{combo.description}</p>
                          )}
                        </div>
                        {selected && (
                          <CheckCircle size={20} className="shrink-0 text-text-primary" />
                        )}
                      </div>
                      <p className="mt-1.5 text-sm text-text-muted">
                        {combo.services.map(service => service.name).join(' + ')} ·{' '}
                        {combo.durationMinutes} min
                      </p>
                      <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
                        {combo.savings > 0 && (
                          <span className="text-sm text-text-muted line-through">
                            {formatCurrency(combo.listPrice)}
                          </span>
                        )}
                        <span className="text-base font-extrabold text-text-primary">
                          {formatCurrency(combo.price)}
                        </span>
                        {combo.savingsPercent > 0 && (
                          <span className="text-sm font-bold text-success">
                            economia de {combo.savingsPercent}%
                          </span>
                        )}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2. Profissional */}
          <section className="animate-fade-in" aria-labelledby="booking-staff-title">
            <SectionHeader id="booking-staff-title" title="Profissional" hint="Opcional" />
            <div className="bc-no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 pt-1">
              <button
                type="button"
                aria-pressed={selectedStaffId === 'any'}
                onClick={() => {
                  setValue('staffId', 'any', { shouldValidate: true });
                  setValue('time', '', { shouldValidate: false });
                }}
                className={`flex w-24 shrink-0 cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 px-2 py-3 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${
                  selectedStaffId === 'any'
                    ? 'border-accent-active-border bg-selection'
                    : 'border-border bg-bg hover:border-border-strong'
                }`}
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface text-text-secondary">
                  <Users size={22} aria-hidden="true" />
                </span>
                <span className="text-center text-xs font-bold leading-tight text-text-primary">
                  Qualquer um
                </span>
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
                  className={`flex w-24 shrink-0 cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 px-2 py-3 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${
                    selectedStaffId === member.id
                      ? 'border-accent-active-border bg-selection'
                      : 'border-border bg-bg hover:border-border-strong'
                  }`}
                >
                  <Avatar src={member.avatarUrl} name={member.name} size="md" />
                  <span className="line-clamp-2 w-full break-words text-center text-xs font-bold leading-tight text-text-primary">
                    {member.name}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* 3. Horário */}
          <section className="animate-fade-in" aria-labelledby="booking-time-title">
            <SectionHeader id="booking-time-title" title="Horário" done={Boolean(time)} />
            <fieldset className="min-w-0">
              <legend className="sr-only">Horários disponíveis</legend>
              {timeSlots.length === 0 ? (
                <div
                  className={`rounded-2xl border border-dashed px-4 py-6 text-center text-sm ${
                    isDateClosed
                      ? 'border-danger/50 bg-danger/5 text-danger'
                      : 'border-border-strong bg-bg text-text-muted'
                  }`}
                >
                  {availableSlotsLoading ? (
                    'Buscando horários disponíveis…'
                  ) : !selectedServiceId && !selectedComboId ? (
                    'Escolha um serviço para ver os horários.'
                  ) : isDateClosed ? (
                    <span className="flex items-center justify-center gap-2">
                      <AlertCircle size={14} /> Fechado neste dia. Escolha outra data.
                    </span>
                  ) : (
                    'Nenhum horário livre neste dia. Tente outra data.'
                  )}
                </div>
              ) : (
                <div className="space-y-5">
                  {slotGroups.map(group => (
                    <div key={group.label}>
                      <p className="mb-2 text-sm font-semibold text-text-secondary">
                        {group.label}
                      </p>
                      <div className="grid grid-cols-4 gap-2 @min-[640px]:grid-cols-5">
                        {group.slots.map(slot => (
                          <button
                            key={slot}
                            type="button"
                            aria-pressed={time === slot}
                            onClick={() => setValue('time', slot, { shouldValidate: true })}
                            className={`min-h-12 rounded-xl border-2 text-base font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${
                              time === slot
                                ? 'border-accent-active-border bg-accent-active-bg text-accent-active-fg'
                                : 'border-border bg-bg text-text-primary hover:border-border-strong'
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
                <p className="mt-2 flex items-center gap-1 text-xs text-danger">
                  <AlertCircle size={12} /> {errors.time.message}
                </p>
              )}
            </fieldset>
          </section>

          {publicProducts.length > 0 && (
            <section className="animate-fade-in" aria-labelledby="booking-products-title">
              <SectionHeader
                id="booking-products-title"
                title="Produtos para reservar"
                hint="Opcional"
              />
              <p className="-mt-1 mb-3 text-sm text-text-muted">
                O salão separa para você e confirma o pagamento no atendimento.
              </p>
              <div className="bc-no-scrollbar flex snap-x gap-3 overflow-x-auto pb-2 pt-1">
                {publicProducts.map(product => {
                  const quantity = reservedProducts[product.id] ?? 0;
                  const disabledAdd = product.trackStock && quantity >= Math.floor(product.stockQty);

                  return (
                    <article
                      key={product.id}
                      className={`min-w-[180px] max-w-[180px] snap-start rounded-2xl border-2 bg-bg p-3 transition-colors ${
                        quantity > 0 ? 'border-accent-active-border' : 'border-border'
                      }`}
                    >
                      <div className="mb-3 aspect-square overflow-hidden rounded-xl border border-border bg-surface">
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
                      <p className="mt-1 text-sm font-extrabold text-text-primary">
                        {formatCurrency(product.salePrice)}
                      </p>
                      {product.description && (
                        <p className="mt-1 line-clamp-2 text-2xs text-text-muted">
                          {product.description}
                        </p>
                      )}
                      <div className="mt-3 flex items-center justify-between rounded-xl border border-border bg-surface p-1">
                        <button
                          type="button"
                          onClick={() => changeProductQuantity(product, -1)}
                          disabled={quantity === 0}
                          className="h-9 w-9 rounded-lg text-text-secondary transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
                          aria-label={`Remover ${product.name}`}
                        >
                          -
                        </button>
                        <span className="text-sm font-bold text-text-primary">{quantity}</span>
                        <button
                          type="button"
                          onClick={() => changeProductQuantity(product, 1)}
                          disabled={disabledAdd}
                          className="h-9 w-9 rounded-lg bg-surface-2 text-text-primary transition hover:bg-border-strong disabled:cursor-not-allowed disabled:opacity-40"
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
                <div className="mt-3 rounded-2xl border border-border-strong bg-selection px-4 py-3 text-sm">
                  <p className="font-bold text-text-primary">
                    {selectedProducts.length} produto(s) reservado(s)
                  </p>
                  <p className="text-xs text-text-secondary">
                    Total estimado: {formatCurrency(reservedProductsTotal)}. Pagamento no salão.
                  </p>
                </div>
              )}
            </section>
          )}

          {/* 4. Dados pessoais */}
          <section className="animate-fade-in" aria-labelledby="booking-data-title">
            <SectionHeader id="booking-data-title" title="Seus dados" done={dataDone} />
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="booking-name"
                  className="mb-1.5 block text-sm font-semibold text-text-secondary"
                >
                  Nome
                </label>
                <input
                  id="booking-name"
                  type="text"
                  autoComplete="name"
                  className={`min-h-12 w-full rounded-xl border-2 bg-bg px-4 text-base text-text-primary outline-none transition-colors focus:border-accent-active-border ${
                    errors.customerName ? 'border-danger' : 'border-border'
                  }`}
                  placeholder="Seu nome completo"
                  {...register('customerName')}
                />
                {errors.customerName && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-danger">
                    <AlertCircle size={12} /> {errors.customerName.message}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="booking-whatsapp"
                  className="mb-1.5 block text-sm font-semibold text-text-secondary"
                >
                  WhatsApp
                </label>
                <input
                  id="booking-whatsapp"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  className={`min-h-12 w-full rounded-xl border-2 bg-bg px-4 text-base text-text-primary outline-none transition-colors focus:border-accent-active-border ${
                    errors.whatsapp ? 'border-danger' : 'border-border'
                  }`}
                  placeholder="WhatsApp (11) 99999-9999"
                  value={whatsapp ?? ''}
                  onChange={e =>
                    setValue('whatsapp', maskPhone(e.target.value), { shouldValidate: true })
                  }
                />
                <p className="mt-1.5 text-xs text-text-muted">
                  Enviamos a confirmação e o lembrete por aqui.
                </p>
                {errors.whatsapp && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-danger">
                    <AlertCircle size={12} /> {errors.whatsapp.message}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Imagens de referência (opcional) — só quando o salão/segmento aceita */}
          {referenceImagesEnabled && referenceImagesConfig && barbershopId && (
            <ReferenceImageUploader
              barbershopId={barbershopId}
              config={referenceImagesConfig}
              channel="PUBLIC"
              phone={whatsapp ?? undefined}
              onSelectionChange={setReferenceImages}
            />
          )}

          {/* Cupom + resumo de preço (do servidor) */}
          {!hidePrices && barbershopId && (pricingItems.length > 0 || couponCode) && (
            <section className="animate-fade-in" aria-labelledby="booking-coupon-title">
              <SectionHeader id="booking-coupon-title" title="Cupom de desconto" hint="Opcional" />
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
              {quote && (
                <div className="mt-4">
                  <PriceSummary
                    label="Resumo do agendamento"
                    listPrice={quote.listPrice}
                    discountAmount={quote.discountAmount}
                    totalPrice={quote.total}
                  />
                </div>
              )}
              {quoteLoading && (
                <p className="mt-2 text-xs text-text-muted">Calculando preço…</p>
              )}
            </section>
          )}

          {submitError && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </p>
          )}

          {/* Barra de confirmação sempre à vista */}
          <div className="sticky bottom-0 z-10 -mx-4 -mb-6 border-t border-border bg-surface/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur @min-[640px]:-mx-8 @min-[640px]:-mb-8 @min-[640px]:px-8">
            <div className="mx-auto max-w-[34rem]">
              {summaryName ? (
                <div className="mb-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-text-primary">{summaryName}</p>
                    <p className="truncate text-xs text-text-muted">
                      {shortDateLabel}
                      {time ? ` às ${time}` : ' · falta escolher o horário'}
                    </p>
                  </div>
                  {summaryPrice !== null && (
                    <p className="shrink-0 text-lg font-extrabold text-text-primary">
                      {quoteLoading ? '…' : formatCurrency(summaryPrice)}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mb-2.5 text-sm text-text-muted">Escolha um serviço para continuar.</p>
              )}
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex min-h-12 w-full items-center justify-center rounded-xl border-2 border-accent-active-border bg-accent-active-bg py-3.5 text-base font-extrabold text-accent-active-fg transition-colors hover:bg-accent-action-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-wait disabled:opacity-70"
              >
                {isSubmitting ? 'Confirmando agendamento…' : 'Confirmar Agendamento'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

/** Cabeçalho de cada bloco do formulário; mostra "Escolhido" quando o bloco está resolvido. */
const SectionHeader: React.FC<{ id: string; title: string; hint?: string; done?: boolean }> = ({
  id,
  title,
  hint,
  done,
}) => (
  <div className="mb-3 flex items-center justify-between gap-3">
    <h2 id={id} className="text-lg font-extrabold tracking-tight text-text-primary">
      {title}
    </h2>
    {done ? (
      <span className="flex items-center gap-1 text-sm font-semibold text-success">
        <CheckCircle size={16} aria-hidden="true" /> Escolhido
      </span>
    ) : hint ? (
      <span className="text-sm text-text-muted">{hint}</span>
    ) : null}
  </div>
);
