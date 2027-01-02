import { AddonPicker, useServiceAddons } from './AddonPicker';
import React, { useEffect, useMemo } from 'react';
import { staffForServices } from '../shop/areaFilter';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Service, StaffMember, ShopSettings, SalonClient, ClientPackage } from '../../types';
import { AppointmentSchema, AppointmentFormData } from '../../schemas';
import {
  AvailabilitySlot,
  getDayTimeSlots,
  isShopDayClosed,
  isSlotAvailable,
  addDays,
} from '../../utils/schedulingUtils';
import { maskPhone } from '../../utils/documentUtils';
import { clientsApi } from '../../infra/clientsApi';
import { packagesApi } from '../../infra/packagesApi';
import {
  LuCalendar as Calendar,
  LuUser as User,
  LuSmartphone as Smartphone,
  LuCircleCheck as CheckCircle,
  LuCircleAlert as AlertCircle,
  LuClock as Clock,
  LuPawPrint as Paw,
  LuScale as Scale,
  LuVideo as Video,
  LuPhone as Phone,
  LuMapPin as MapPin,
  LuTag as Tag,
} from 'react-icons/lu';
import { Avatar } from '../../components/ui/Avatar';
import { ServiceImage } from '../../components/ui/ServiceImage';
import { ThemedCalendar, toLocalISO } from '../../components/ui/ThemedCalendar';
import { ModalShell } from '../../components/patterns/ModalShell';
import { formatCurrencyBRL } from '../../utils/formatters';
import { ClientCase, ClientPet } from '../../infra/clientsApi';
import { getAuxiliaryProfile, isAdvertisingRestricted } from '../../shared/segments';
import { offersApi, PublicOfferCombo, PublicOffers } from '../../infra/offersApi';
import { PriceSummary } from '../offers/PriceSummary';
import { CouponField } from '../offers/CouponField';
import { usePricingQuote } from '../offers/usePricingQuote';
import { ReferenceImageUploader } from './ReferenceImageUploader';
import type { ReferenceImagesSelection } from '../../infra/referenceImagesApi';

interface AppointmentBookingModalProps {
  services: Service[];
  staff: StaffMember[];
  settings: ShopSettings;
  occupancy: AvailabilitySlot[];
  /** Id do salão — habilita combos, cupom e cotação de preço (canal dono). */
  barbershopId?: string | null;
  defaultDate?: string;
  defaultTime?: string;
  defaultStaffId?: string;
  defaultClient?: { id: string; name: string; whatsapp: string };
  onBook: (data: AppointmentFormData) => Promise<void>;
  onClose: () => void;
}

const fieldClass = (hasError: boolean) =>
  `w-full bg-bg border rounded-xl px-4 py-3 text-text-primary text-sm outline-none transition-all placeholder:text-text-muted focus:ring-2 focus:ring-accent/40 ${hasError ? 'border-danger' : 'border-border focus:border-accent/50'
  }`;

const selectedCard =
  'bg-accent/15 border-accent text-text-primary shadow-[0_0_0_1px_var(--color-accent)]';
const idleCard =
  'bg-bg border-border text-text-secondary hover:border-border-strong hover:bg-surface';

const FieldError = ({ message }: { message?: string }) =>
  message ? (
    <p className="text-danger text-xs flex items-center gap-1">
      <AlertCircle size={12} className="shrink-0" /> {message}
    </p>
  ) : null;

export const AppointmentBookingModal: React.FC<AppointmentBookingModalProps> = ({
  services,
  staff,
  settings,
  occupancy,
  barbershopId,
  defaultDate,
  defaultTime,
  defaultStaffId,
  defaultClient,
  onBook,
  onClose,
}) => {
  const [submitting, setSubmitting] = React.useState(false);
  const [clientHits, setClientHits] = React.useState<SalonClient[]>([]);
  const [selectedClient, setSelectedClient] = React.useState<SalonClient | null>(
    defaultClient
      ? {
        id: defaultClient.id,
        barbershopId: '',
        name: defaultClient.name,
        whatsapp: defaultClient.whatsapp,
        notes: null,
        remainingSessions: 0,
        activePackageCount: 0,
        createdAt: '',
        updatedAt: '',
      }
      : null
  );
  const [clientPackages, setClientPackages] = React.useState<ClientPackage[]>([]);
  const [usePackage, setUsePackage] = React.useState(false);
  const [clientPets, setClientPets] = React.useState<ClientPet[]>([]);
  const [selectedPetId, setSelectedPetId] = React.useState('');
  // Pet só entra na ficha dos segmentos de pet (não em "petshop" hardcodado).
  const showPetSelector = getAuxiliaryProfile(settings.businessSegment) === 'pet';
  // Caso/processo, área de atuação e modalidade: segmentos com ficha auxiliar
  // de caso (advocacia). O mesmo sinal do config decide o que aparece.
  const showCaseFields = getAuxiliaryProfile(settings.businessSegment) === 'case';
  // Segmento com restrição de publicidade não divulga valores na agenda pública.
  const hidePrices = isAdvertisingRestricted(settings.businessSegment);
  const [clientCases, setClientCases] = React.useState<ClientCase[]>([]);
  const [selectedCaseId, setSelectedCaseId] = React.useState('');
  const [modality, setModality] = React.useState<'IN_PERSON' | 'VIDEO' | 'PHONE'>('IN_PERSON');
  // Ofertas do salão (combos) — só para o painel do dono.
  const [offers, setOffers] = React.useState<PublicOffers | null>(null);
  const [selectedComboId, setSelectedComboId] = React.useState('');
  const [couponCode, setCouponCode] = React.useState('');
  // Imagens de referência (opcional) — config resolvida pelo BACKEND.
  const referenceImagesConfig = settings.referenceImages ?? null;
  const referenceImagesEnabled = Boolean(referenceImagesConfig?.enabled);
  const [referenceImages, setReferenceImages] = React.useState<ReferenceImagesSelection>({
    ids: [],
  });

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<AppointmentFormData>({
    resolver: zodResolver(AppointmentSchema),
    defaultValues: {
      staffId: defaultStaffId ?? 'any',
      serviceId: '',
      comboId: undefined,
      couponCode: '',
      date: defaultDate ?? toLocalISO(new Date()),
      time: defaultTime ?? '',
      customerName: defaultClient?.name ?? '',
      whatsapp: defaultClient?.whatsapp ? maskPhone(defaultClient.whatsapp) : '',
      modality: 'IN_PERSON',
      meetingLink: '',
    },
  });

  const [selectedServiceId, selectedStaffId, date, time, customerName, whatsapp, practiceArea] =
    useWatch({
      control,
      name: ['serviceId', 'staffId', 'date', 'time', 'customerName', 'whatsapp', 'practiceArea'],
    });

  const today = toLocalISO(new Date());
  const maxDate = toLocalISO(addDays(new Date(), 30));

  // ─── Ofertas do salão (combos) ───────────────────────────────────────────
  // Segmento com publicidade restrita: nada é buscado (a API responde 403).
  React.useEffect(() => {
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

  const selectedCombo = React.useMemo(
    () => offers?.combos.find(combo => combo.id === selectedComboId) ?? null,
    [offers, selectedComboId]
  );

  /** Carrinho para cotação — só ids: o preço é do servidor. */
  const pricingItems = React.useMemo(() => {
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
    enabled: !hidePrices && pricingItems.length > 0,
    channel: 'OWNER',
  });

  const selectCombo = (combo: PublicOfferCombo) => {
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
  };

  const eligibleStaff = useMemo(
    () => staffForServices(staff, [services.find(item => item.id === selectedServiceId)]),
    [staff, services, selectedServiceId]
  );
  useEffect(() => {
    if (selectedStaffId && selectedStaffId !== 'any' && !eligibleStaff.some(m => m.id === selectedStaffId)) {
      setValue('staffId', 'any', { shouldValidate: true });
    }
  }, [eligibleStaff, selectedStaffId, setValue]);

  const addons = useServiceAddons(barbershopId, selectedServiceId || undefined);
  const isDateClosed = !date || isShopDayClosed(new Date(date + 'T12:00:00'), settings);

  const timeSlots = useMemo(() => {
    if (!date || isDateClosed) return [];
    // Madrugada herdada de ontem (expediente que passa da meia-noite) + expediente de hoje.
    const slots = getDayTimeSlots(new Date(date + 'T12:00:00'), settings.schedule);
    const duration = addons.minutes
      ? (services.find(s => s.id === selectedServiceId)?.avgTimeMinutes ?? 30) + addons.minutes
      : undefined;
    return slots.filter(slot => isSlotAvailable(slot, selectedStaffId, occupancy, eligibleStaff.length, duration));
  }, [date, isDateClosed, settings.schedule, selectedStaffId, occupancy, eligibleStaff.length, addons.minutes]);

  useEffect(() => {
    if (time && !timeSlots.includes(time)) {
      setValue('time', '', { shouldValidate: false });
    }
  }, [time, timeSlots, setValue]);

  const selectedService = services.find(s => s.id === selectedServiceId);
  const matchingPackage = clientPackages.find(
    p => p.status === 'ACTIVE' && p.remainingSessions > 0 && p.serviceId === selectedServiceId
  );

  React.useEffect(() => {
    if (selectedClient || (customerName ?? '').trim().length < 2) {
      setClientHits([]);
      return;
    }
    const t = setTimeout(() => {
      clientsApi
        .list({ search: customerName.trim(), limit: 5 })
        .then(res => setClientHits(res.data))
        .catch(() => setClientHits([]));
    }, 300);
    return () => clearTimeout(t);
  }, [customerName, selectedClient]);

  React.useEffect(() => {
    if (!selectedClient) {
      setClientPackages([]);
      setUsePackage(false);
      setClientPets([]);
      setSelectedPetId('');
      setClientCases([]);
      setSelectedCaseId('');
      return;
    }
    packagesApi
      .listSold({ clientId: selectedClient.id, status: 'ACTIVE' })
      .then(setClientPackages)
      .catch(() => setClientPackages([]));
    if (showPetSelector) {
      clientsApi
        .listPets(selectedClient.id)
        .then(pets => {
          setClientPets(pets.filter(p => p.active));
          setSelectedPetId('');
        })
        .catch(() => setClientPets([]));
    } else {
      setClientPets([]);
      setSelectedPetId('');
    }
    if (showCaseFields) {
      clientsApi
        .listCases(selectedClient.id)
        .then(cases => {
          setClientCases(cases.filter(item => item.active));
          setSelectedCaseId('');
        })
        .catch(() => setClientCases([]));
    } else {
      setClientCases([]);
      setSelectedCaseId('');
    }
  }, [selectedClient, showPetSelector, showCaseFields]);

  React.useEffect(() => {
    if (!matchingPackage) setUsePackage(false);
  }, [matchingPackage]);
  const selectedStaffName =
    selectedStaffId === 'any'
      ? 'Qualquer profissional'
      : (staff.find(m => m.id === selectedStaffId)?.name ?? 'Profissional');

  const dateLabel = date
    ? new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    })
    : '';

  const onSubmit = async (data: AppointmentFormData) => {
    setSubmitting(true);
    try {
      await onBook({
        ...data,
        serviceId: data.comboId ? undefined : data.serviceId,
        comboId: data.comboId,
        addonIds: addons.ids.length && !(usePackage && matchingPackage) ? addons.ids : undefined,
        couponCode: data.couponCode?.trim() ? data.couponCode.trim().toUpperCase() : undefined,
        clientId: selectedClient?.id,
        clientPackageId: usePackage && matchingPackage ? matchingPackage.id : undefined,
        petId: showPetSelector && selectedPetId ? selectedPetId : undefined,
        caseId: showCaseFields && selectedCaseId ? selectedCaseId : undefined,
        modality: showCaseFields ? modality : undefined,
        meetingLink:
          showCaseFields && modality === 'VIDEO' && data.meetingLink?.trim()
            ? data.meetingLink.trim()
            : undefined,
        // Imagens de referência (opcional): só as que subiram com sucesso.
        referenceImageIds: referenceImages.ids.length > 0 ? referenceImages.ids : undefined,
        referenceImageUploadSessionId: referenceImages.uploadSessionId,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open
      title="Novo agendamento"
      titleId="appointment-booking-title"
      loading={submitting}
      onClose={onClose}
      className="max-h-[min(88dvh,calc(100dvh-2.5rem))] overflow-y-auto"
      body={
        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-6">
            <section className="space-y-3">
              <p className="text-2xs text-text-secondary font-bold uppercase tracking-wider">
                Serviço
              </p>
              <div
                className={`grid grid-cols-1 gap-2 pr-1 ${services.length > 4 ? 'max-h-56 overflow-y-auto ag-scroll' : ''
                  }`}
              >
                {services.map(service => {
                  const selected = selectedServiceId === service.id && !selectedComboId;
                  return (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => selectService(service.id)}
                      className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all min-h-[56px] ${selected ? selectedCard : idleCard
                        }`}
                    >
                      <ServiceImage service={service} />
                      <div className="flex-1 min-w-0">
                        <span className="font-bold text-text-primary text-sm block truncate">
                          {service.name}
                        </span>
                        <p className="text-xs text-text-muted mt-0.5">
                          ~{service.avgTimeMinutes} min
                          {!hidePrices && ` · ${formatCurrencyBRL(service.price)}`}
                        </p>
                      </div>
                      {selected && <CheckCircle size={16} className="text-accent shrink-0" />}
                    </button>
                  );
                })}
              </div>
              <FieldError message={errors.serviceId?.message} />
            </section>

            {!(usePackage && matchingPackage) && (
              <AddonPicker addons={addons} hidePrices={hidePrices} onChange={() => setValue('time', '')} />
            )}

            {/* Combos do salão */}
            {!hidePrices && (offers?.combos.length ?? 0) > 0 && (
              <section className="space-y-3">
                <p className="text-2xs text-text-secondary font-bold uppercase tracking-wider">
                  Combos
                </p>
                <div className="grid grid-cols-1 gap-2 pr-1">
                  {offers?.combos.map(combo => {
                    const selected = selectedComboId === combo.id;
                    return (
                      <button
                        key={combo.id}
                        type="button"
                        onClick={() => selectCombo(combo)}
                        aria-pressed={selected}
                        className={`p-3.5 rounded-xl border text-left transition-all ${selected ? selectedCard : idleCard
                          }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-text-primary text-sm block truncate">
                            {combo.name}
                          </span>
                          {selected && <CheckCircle size={16} className="text-accent shrink-0" />}
                        </div>
                        <p className="text-xs text-text-muted mt-0.5">
                          {combo.services.map(service => service.name).join(' + ')} · ~
                          {combo.durationMinutes} min
                        </p>
                        {!hidePrices && (
                          <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs">
                            {combo.savings > 0 && (
                              <span className="text-text-muted line-through">
                                {formatCurrencyBRL(combo.listPrice)}
                              </span>
                            )}
                            <span className="text-sm font-bold text-accent">
                              {formatCurrencyBRL(combo.price)}
                            </span>
                            {combo.savingsPercent > 0 && (
                              <span className="font-bold text-success">
                                economia de {combo.savingsPercent}%
                              </span>
                            )}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <p className="text-2xs text-text-secondary font-bold uppercase tracking-wider">
                Profissional
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setValue('staffId', 'any', { shouldValidate: true })}
                  className={`px-3.5 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px] transition-all ${selectedStaffId === 'any' ? selectedCard : idleCard
                    }`}
                >
                  Qualquer
                </button>
                {eligibleStaff.map(member => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setValue('staffId', member.id, { shouldValidate: true })}
                    className={`px-3.5 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px] transition-all flex items-center gap-2 ${selectedStaffId === member.id ? selectedCard : idleCard
                      }`}
                  >
                    <Avatar src={member.avatarUrl} name={member.name} size="xxs" />
                    {member.name}
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <p className="text-2xs text-text-secondary font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Calendar size={12} /> Data
              </p>
              <p className="text-sm text-text-primary font-medium capitalize -mt-1">
                {dateLabel || 'Selecione um dia'}
              </p>
              <div className="rounded-xl border border-border bg-bg px-2 py-2">
                <ThemedCalendar
                  value={date}
                  min={today}
                  max={maxDate}
                  isDayDisabled={day => isShopDayClosed(day, settings)}
                  onChange={iso => setValue('date', iso, { shouldValidate: true })}
                />
              </div>
              <input type="hidden" {...register('date')} />
              <FieldError message={errors.date?.message} />
            </section>

            <section className="space-y-3">
              <p className="text-2xs text-text-secondary font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Clock size={12} /> Horário
              </p>
              {isDateClosed ? (
                <p className="text-sm text-danger bg-danger/10 border border-danger/30 rounded-xl px-3 py-3 flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0" />
                  Fechado neste dia. Escolha outra data.
                </p>
              ) : timeSlots.length === 0 ? (
                <p className="text-sm text-text-muted bg-bg border border-dashed border-border rounded-xl px-3 py-3">
                  Nenhum horário livre neste dia.
                </p>
              ) : (
                <div
                  className={`grid grid-cols-4 gap-2 pr-1 ${timeSlots.length > 12 ? 'max-h-40 overflow-y-auto ag-scroll' : ''
                    }`}
                >
                  {timeSlots.map(slot => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setValue('time', slot, { shouldValidate: true })}
                      className={`py-2.5 rounded-lg text-xs font-bold border min-h-[40px] transition-all ${time === slot
                          ? 'bg-accent text-accent-fg border-accent'
                          : 'bg-bg text-text-secondary border-border hover:border-border-strong'
                        }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              )}
              <FieldError message={errors.time?.message} />
            </section>

            <section className="space-y-3">
              <label
                htmlFor="appointment-customer-name"
                className="text-2xs text-text-secondary font-bold uppercase tracking-wider"
              >
                Cliente
              </label>
              <div className="relative">
                <User
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
                />
                <input
                  id="appointment-customer-name"
                  type="text"
                  placeholder="Nome completo"
                  className={`${fieldClass(Boolean(errors.customerName))} pl-10`}
                  {...register('customerName', {
                    onChange: () => setSelectedClient(null),
                  })}
                />
              </div>
              <FieldError message={errors.customerName?.message} />
              <div className="relative">
                <Smartphone
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
                />
                <input
                  type="tel"
                  inputMode="tel"
                  placeholder="WhatsApp (11) 99999-9999"
                  className={`${fieldClass(Boolean(errors.whatsapp))} pl-10`}
                  value={whatsapp ?? ''}
                  onChange={e =>
                    setValue('whatsapp', maskPhone(e.target.value), { shouldValidate: true })
                  }
                />
              </div>
              <FieldError message={errors.whatsapp?.message} />
              {clientHits.length > 0 && (
                <div className="border border-border rounded-xl overflow-hidden bg-bg">
                  {clientHits.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      className="w-full text-left px-3 py-2 text-sm text-text-primary hover:bg-surface-2"
                      onClick={() => {
                        setSelectedClient(c);
                        setValue('customerName', c.name, { shouldValidate: true });
                        setValue('whatsapp', maskPhone(c.whatsapp), { shouldValidate: true });
                        setClientHits([]);
                      }}
                    >
                      {c.name} · {maskPhone(c.whatsapp)}
                      {c.remainingSessions > 0 ? ` · ${c.remainingSessions} sessão(ões)` : ''}
                    </button>
                  ))}
                </div>
              )}
              {showPetSelector && selectedClient && clientPets.length > 0 && (
                <div className="space-y-1">
                  <p className="flex items-center gap-1 text-xs text-text-secondary font-bold uppercase tracking-wider">
                    <Paw size={12} /> Pet
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {clientPets.map(pet => (
                      <button
                        key={pet.id}
                        type="button"
                        onClick={() => setSelectedPetId(prev => (prev === pet.id ? '' : pet.id))}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${selectedPetId === pet.id ? selectedCard : idleCard
                          }`}
                      >
                        {pet.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {showCaseFields && selectedClient && clientCases.length > 0 && (
                <div className="space-y-1">
                  <p className="flex items-center gap-1 text-xs text-text-secondary font-bold uppercase tracking-wider">
                    <Scale size={12} /> Caso
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {clientCases.map(clientCase => (
                      <button
                        key={clientCase.id}
                        type="button"
                        onClick={() =>
                          setSelectedCaseId(prev => (prev === clientCase.id ? '' : clientCase.id))
                        }
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${selectedCaseId === clientCase.id ? selectedCard : idleCard
                          }`}
                      >
                        {clientCase.nickname}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {showCaseFields && (
                <>
                  {(settings.practiceAreas ?? []).length > 0 && (
                    <div className="space-y-1">
                      <p className="flex items-center gap-1 text-xs text-text-secondary font-bold uppercase tracking-wider">
                        <MapPin size={12} /> Área de atuação
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {(settings.practiceAreas ?? []).map(area => (
                          <button
                            key={area}
                            type="button"
                            onClick={() => {
                              const current = practiceArea;
                              setValue('practiceArea', current === area ? '' : area, {
                                shouldValidate: false,
                              });
                            }}
                            className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${practiceArea === area ? selectedCard : idleCard
                              }`}
                          >
                            {area}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="space-y-1">
                    <p className="flex items-center gap-1 text-xs text-text-secondary font-bold uppercase tracking-wider">
                      <Video size={12} /> Modalidade
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ['IN_PERSON', 'Presencial', MapPin],
                          ['VIDEO', 'Vídeo', Video],
                          ['PHONE', 'Telefone', Phone],
                        ] as const
                      ).map(([value, label, Icon]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setModality(value)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${modality === value ? selectedCard : idleCard
                            }`}
                        >
                          <Icon size={12} /> {label}
                        </button>
                      ))}
                    </div>
                    {modality === 'VIDEO' && (
                      <input
                        type="url"
                        placeholder="Link da reunião (opcional)"
                        className={`${fieldClass(Boolean(errors.meetingLink))} mt-2`}
                        {...register('meetingLink')}
                      />
                    )}
                    <FieldError message={errors.meetingLink?.message} />
                  </div>
                </>
              )}
              {matchingPackage && (
                <label className="flex items-center gap-2 text-sm text-text-secondary bg-accent/10 border border-accent/30 rounded-xl px-3 py-2">
                  <input
                    type="checkbox"
                    checked={usePackage}
                    onChange={e => setUsePackage(e.target.checked)}
                  />
                  Usar pacote ({matchingPackage.remainingSessions} restante
                  {matchingPackage.remainingSessions === 1 ? '' : 's'})
                </label>
              )}
            </section>
          </div>

          <div className="mt-6 border-t border-border pt-4">
            {/* Imagens de referência (opcional) — só quando o salão aceita */}
            {referenceImagesEnabled && referenceImagesConfig && barbershopId && (
              <div className="mb-4">
                <ReferenceImageUploader
                  barbershopId={barbershopId}
                  config={referenceImagesConfig}
                  channel="OWNER"
                  phone={whatsapp ?? undefined}
                  onSelectionChange={setReferenceImages}
                />
              </div>
            )}

            {/* Cupom + resumo de preço (do servidor) */}
            {!hidePrices && barbershopId && (pricingItems.length > 0 || couponCode) && (
              <div className="mb-4 space-y-3">
                <div>
                  <p className="mb-1.5 text-2xs text-text-secondary font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Tag size={12} /> Cupom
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
                {quoteLoading && <p className="text-xs text-text-muted">Calculando preço…</p>}
              </div>
            )}

            {(selectedService || selectedCombo) && time && date && (
              <p className="text-xs text-text-muted mb-3 truncate">
                {(selectedCombo?.name ?? selectedService?.name)} · {selectedStaffName} ·{' '}
                {dateLabel} às {time}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl font-bold text-accent-fg bg-accent hover:bg-accent-hover disabled:opacity-50 flex items-center justify-center gap-2 min-h-[48px] transition-colors"
            >
              <CheckCircle size={18} />
              {submitting ? 'Salvando…' : 'Confirmar agendamento'}
            </button>
          </div>
        </form>
      }
    />
  );
};
