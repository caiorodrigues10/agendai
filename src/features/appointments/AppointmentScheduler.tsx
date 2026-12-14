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

  const [selectedServiceId, selectedStaffId, date, time, whatsapp] = useWatch({
    control,
    name: ['serviceId', 'staffId', 'date', 'time', 'whatsapp'],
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

  const dateLabel = date
    ? new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
    : '';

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
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-xl animate-fade-in sm:p-7" aria-labelledby="booking-date-title">
        <div className="mb-5 flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <Calendar size={22} aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-accent">Agendamento · Etapa 1</p>
            <h1 id="booking-date-title" className="mt-1 text-xl font-bold text-text-primary">Escolha o dia</h1>
            <p className="mt-1 text-sm text-text-secondary">Depois de escolher a data, veja os serviços e horários disponíveis.</p>
          </div>
        </div>
        <div className="mx-auto max-w-md rounded-xl border border-border bg-bg p-2 sm:p-4">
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
        <p className="mt-4 text-center text-xs text-text-muted">Dias fechados ficam indisponíveis no calendário.</p>
      </section>
    );
  }

  return (
    <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-2xl animate-fade-in">
      <div className="p-6">
        <form onSubmit={handleSubmit(onSubmit, () => setSubmitError('Confira os campos do agendamento e tente novamente.'))} className="space-y-8">
          {/* SEÇÃO 1: SERVIÇOS */}
          <div className="space-y-4 animate-fade-in">
            <h1 className="text-lg font-bold text-text-primary mb-2 flex items-center gap-2">
              <CheckCircle size={18} className="text-accent" /> Selecione o Serviço
            </h1>
            <div className="grid grid-cols-1 gap-3">
              {services.map(service => (
                <button
                  key={service.id}
                  type="button"
                  aria-pressed={selectedServiceId === service.id && !selectedComboId}
                  onClick={() => selectService(service.id)}
                  className={`cursor-pointer p-4 rounded-xl border transition-all relative overflow-hidden group flex items-center gap-4 text-left
                                ${selectedServiceId === service.id && !selectedComboId
                      ? 'bg-selection border-accent/50 shadow-sm shadow-black/5'
                      : 'bg-bg border-border hover:border-border-strong hover:bg-surface'
                    }
                            `}
                >
                  <ServiceImage service={service} className="h-12 w-12" />
                  <span className="flex-1">
                    <span className="block font-bold text-text-primary text-base">{service.name}</span>
                    <span className="block text-xs text-text-muted font-medium">
                      ~{service.avgTimeMinutes} min •{' '}
                      {hidePrices ? null : (
                        <span className="text-text-secondary">R$ {service.price.toFixed(2)}</span>
                      )}
                    </span>
                  </span>
                  {selectedServiceId === service.id && !selectedComboId && (
                    <span className="absolute right-0 top-0 bottom-0 w-1 bg-accent" />
                  )}
                </button>
              ))}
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
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-lg font-bold text-text-primary mb-4 flex items-center gap-2">
              <User size={18} className="text-accent" /> Profissional
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={selectedStaffId === 'any'}
                onClick={() => {
                  setValue('staffId', 'any', { shouldValidate: true });
                  setValue('time', '', { shouldValidate: false });
                }}
                className={`cursor-pointer p-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all text-center
                            ${selectedStaffId === 'any' ? 'bg-accent/15 border-accent' : 'bg-bg border-border hover:border-border-strong'}
                        `}
              >
                <User size={20} className="text-text-secondary" />
                <span className="font-bold text-xs text-text-primary">Qualquer</span>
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
                  className={`cursor-pointer p-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all text-center
                                ${selectedStaffId === member.id ? 'bg-accent/15 border-accent' : 'bg-bg border-border hover:border-border-strong'}
                            `}
                >
                  <Avatar src={member.avatarUrl} name={member.name} size="xs" />
                  <span className="font-bold text-xs text-text-primary">{member.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-border"></div>

          {/* SEÇÃO 3: DATA E HORA */}
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-lg font-bold text-text-primary mb-4 flex items-center gap-2">
              <Calendar size={18} className="text-accent" /> Data e Horário
            </h3>
            <div className="grid grid-cols-1 gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg p-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Dia escolhido</p>
                  <p className="mt-1 text-sm font-semibold capitalize text-text-primary">{dateLabel}</p>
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
                  className="min-h-11 rounded-lg border border-border px-4 text-sm font-semibold text-accent transition-colors hover:bg-selection focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
                >
                  Alterar dia
                </button>
                <input type="hidden" {...register('date')} />
                {errors.date && (
                  <p className="text-danger text-xs mt-1 flex items-center gap-1">
                    <AlertCircle size={12} /> {errors.date.message}
                  </p>
                )}
              </div>

              <fieldset className="min-w-0">
                <legend className="mb-2 text-xs text-text-secondary font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Clock size={12} className="text-accent" /> Horários disponíveis
                </legend>
                <div className="grid grid-cols-4 gap-2">
                  {timeSlots.length === 0 ? (
                    <div
                      className={`col-span-4 text-center py-4 bg-bg rounded-xl text-xs border border-dashed transition-colors
                                    ${isDateClosed ? 'border-danger/50 text-danger bg-danger/5' : 'border-border text-text-muted'}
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
                        'Nenhum horário livre neste dia.'
                      ) : (
                        'Selecione uma data para ver os horários'
                      )}
                    </div>
                  ) : (
                    timeSlots.map(slot => (
                      <button
                        key={slot}
                        type="button"
                        aria-pressed={time === slot}
                        onClick={() => setValue('time', slot, { shouldValidate: true })}
                        className={`relative py-2 rounded-lg text-xs font-bold transition-all border after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] ${time === slot
                            ? 'bg-accent text-accent-fg border-accent'
                            : 'bg-bg text-text-secondary border-border hover:border-border-strong hover:bg-surface'
                          }`}
                      >
                        {slot}
                      </button>
                    ))
                  )}
                </div>
                {errors.time && (
                  <p className="text-danger text-xs mt-1 flex items-center gap-1">
                    <AlertCircle size={12} /> {errors.time.message}
                  </p>
                )}
              </fieldset>
            </div>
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
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-lg font-bold text-text-primary mb-4 flex items-center gap-2">
              <User size={18} className="text-accent" /> Seus Dados
            </h3>
            <div className="space-y-3">
              <div>
                <div className="relative">
                  <input
                    type="text"
                    className={`w-full bg-bg border rounded-xl px-4 py-3 text-text-primary focus:ring-2 focus:ring-accent outline-none transition-all ${errors.customerName ? 'border-danger' : 'border-border'}`}
                    placeholder="Seu nome completo"
                    {...register('customerName')}
                  />
                  <User
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-text-muted"
                    size={18}
                  />
                </div>
                {errors.customerName && (
                  <p className="text-danger text-xs mt-1 flex items-center gap-1">
                    <AlertCircle size={12} /> {errors.customerName.message}
                  </p>
                )}
              </div>
              <div>
                <div className="relative">
                  <input
                    type="tel"
                    className={`w-full bg-bg border rounded-xl px-4 py-3 text-text-primary focus:ring-2 focus:ring-accent outline-none transition-all ${errors.whatsapp ? 'border-danger' : 'border-border'}`}
                    placeholder="WhatsApp (11) 99999-9999"
                    value={whatsapp ?? ''}
                    onChange={e =>
                      setValue('whatsapp', maskPhone(e.target.value), { shouldValidate: true })
                    }
                  />
                  <Smartphone
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-text-muted"
                    size={18}
                  />
                </div>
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
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl border border-accent-active-border bg-accent-active-bg py-4 font-bold text-accent-active-fg shadow-[0_0_20px_rgba(34,197,94,0.4)] transition-all hover:scale-[1.02] hover:bg-accent-action-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-wait disabled:opacity-70 disabled:hover:scale-100 motion-reduce:transform-none motion-reduce:transition-none"
          >
            <CheckCircle size={20} /> {isSubmitting ? 'Confirmando agendamento…' : 'Confirmar Agendamento'}
          </button>
        </form>
      </div>
    </div>
  );
};
