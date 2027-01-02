import { useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LuCalendarCheck, LuUserPlus } from 'react-icons/lu';
import { ModalShell } from '../../components/patterns/ModalShell';
import { Button } from '../../components/ui/Button';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { AppointmentSchema, CustomerQueueStaffSchema } from '../../schemas';
import { useBarbershop } from '../../contexts/BarbershopContext';
import { ServiceImage } from '../../components/ui/ServiceImage';
import { useScheduling } from '../../contexts/SchedulingContext';
import { clientsApi, type ClientCase, type ClientPet } from '../../infra/clientsApi';
import { useSegmentLabels } from '../../hooks/useSegmentLabels';
import { isModuleEnabled } from '../../config/segmentGate';
import { getAuxiliaryProfile } from '../../shared/segments';
import type { SalonClient } from '../../types';
import { staffForServices } from '../shop/areaFilter';
import type { QueueArea } from '../shop/queueAreas';
import { addDaysISO, todayISO } from '../../utils/dateRanges';
import { maskPhone } from '../../utils/documentUtils';
import { getErrorMessage } from '../../utils/errorMessage';
import { useIsMobileViewport } from '../../utils/motion';
import { getDayTimeSlots, isShopDayClosed, isSlotAvailable } from '../../utils/schedulingUtils';

export type EntryMode = 'queue' | 'book';

interface Values {
  customerName: string;
  whatsapp: string;
  serviceId: string;
  staffId: string;
  date: string;
  time: string;
  clientId?: string;
  petId?: string;
  caseId?: string;
  practiceArea?: string;
  modality?: 'IN_PERSON' | 'VIDEO' | 'PHONE';
  meetingLink?: string;
}

const QueueEntrySchema = z.object({
  customerName: CustomerQueueStaffSchema.shape.name,
  whatsapp: CustomerQueueStaffSchema.shape.whatsapp,
  serviceId: CustomerQueueStaffSchema.shape.serviceId,
});

const chip = (active: boolean) =>
  `min-h-11 rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${active
    ? 'border-accent bg-accent text-accent-fg'
    : 'border-border bg-bg text-text-secondary hover:border-border-strong'
  }`;

interface QuickEntryProps {
  open: boolean;
  onClose: () => void;
  modes: EntryMode[];
  /** Muda a cada cliente que entra na fila: limpa o formulário. */
  resetKey: number;
  onJoin: (
    name: string,
    whatsapp: string,
    serviceId: string,
    isManualEntry?: boolean,
    petId?: string
  ) => Promise<void>;
  onMoreOptions: () => void;
  /** Aba aberta: o cadastro já mostra só os serviços dela. */
  area?: QueueArea;
  areaOf?: (serviceId: string) => QueueArea;
  onNotify: (message: string) => void;
  /** Dia já escolhido no calendário da Agenda. */
  initialDate?: string;
}

/**
 * Cadastro em modal (folha que sobe no celular). Fica sempre montado para que
 * fechar sem querer não apague o que já foi digitado.
 */
export function QuickEntry({ open, onClose, modes, resetKey, onJoin, onMoreOptions, onNotify, initialDate, area, areaOf }: QuickEntryProps) {
  const { services, staff, settings } = useBarbershop();
  const { availability, bookAppointment, loadAvailability } = useScheduling();
  const [chosenMode, setMode] = useState<EntryMode>(modes[0]);
  const mode = modes.includes(chosenMode) ? chosenMode : modes[0];
  const [hits, setHits] = useState<SalonClient[]>([]);
  const [error, setError] = useState('');
  const [pets, setPets] = useState<ClientPet[]>([]);
  const [cases, setCases] = useState<ClientCase[]>([]);
  // O que muda por categoria vem da configuração do segmento.
  const { labels } = useSegmentLabels();
  const segment = settings?.businessSegment ?? null;
  const profile = getAuxiliaryProfile(segment);
  const activeServices = services.filter(
    s => s.active !== false && (!area || areaOf?.(s.id) === area)
  );
  const formId = useId();
  const [forWhom, setForWhom] = useState<'self' | 'child' | 'adult'>('self');
  const [depName, setDepName] = useState('');
  const [depPhone, setDepPhone] = useState('');
  const [depError, setDepError] = useState('');
  const isDependent = forWhom !== 'self';

  const clearDependent = () => {
    setForWhom('self');
    setDepName('');
    setDepPhone('');
    setDepError('');
  };
  const formRef = useRef<HTMLFormElement>(null);
  const isMobile = useIsMobileViewport();

  const empty: Values = {
    customerName: '',
    whatsapp: '',
    serviceId: '',
    staffId: 'any',
    date: todayISO(),
    time: '',
    practiceArea: '',
    meetingLink: '',
    modality: profile === 'case' ? 'IN_PERSON' : undefined,
  };
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    defaultValues: empty,
    resolver: zodResolver(mode === 'queue' ? QueueEntrySchema : AppointmentSchema),
  });
  const { customerName, whatsapp, serviceId, staffId, date, time, clientId } = watch();
  const [petId, caseId, practiceArea, modality] = watch(['petId', 'caseId', 'practiceArea', 'modality']);

  useEffect(() => {
    setPets([]);
    setCases([]);
    setValue('petId', undefined);
    setValue('caseId', undefined);
    if (!clientId) return;
    let active = true;
    if (profile === 'pet') {
      clientsApi
        .listPets(clientId)
        .then(list => active && setPets(list.filter(p => p.active)))
        .catch(() => undefined);
    }
    if (profile === 'case') {
      clientsApi
        .listCases(clientId)
        .then(list => active && setCases(list.filter(c => c.active)))
        .catch(() => undefined);
    }
    return () => {
      active = false;
    };
  }, [clientId, profile, setValue]);

  useEffect(() => {
    if (!resetKey) return;
    reset({ ...empty, serviceId });
    clearDependent();
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  useEffect(() => {
    const term = customerName.trim();
    if (clientId || term.length < 2) {
      setHits([]);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      clientsApi
        .list({ search: term, limit: 4 })
        .then(res => active && setHits(res.data))
        .catch(() => active && setHits([]));
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [customerName, clientId]);

  useEffect(() => {
    if (!open || !initialDate) return;
    const next = initialDate >= todayISO() && initialDate <= addDaysISO(30) ? initialDate : todayISO();
    setValue('date', next);
    setValue('time', '');
    void loadAvailability(next);
  }, [open, initialDate, setValue, loadAvailability]);

  // Um rascunho de ontem não pode abrir com data passada.
  useEffect(() => {
    if (!open || date >= todayISO()) return;
    setValue('date', todayISO());
    setValue('time', '');
  }, [open, date, setValue]);

  const eligibleStaff = staffForServices(staff, [services.find(s => s.id === serviceId)]);

  // Trocou de aba: um serviço de outra fila não pode ir junto sem aparecer.
  useEffect(() => {
    if (serviceId && area && areaOf?.(serviceId) !== area) {
      setValue('serviceId', '');
      setValue('time', '');
    }
  }, [area, areaOf, serviceId, setValue]);

  const day = new Date(`${date}T12:00:00`);
  const now = new Date();
  const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const slots =
    settings && date && !isShopDayClosed(day, settings)
      ? getDayTimeSlots(day, settings.schedule).filter(
        slot =>
          (date !== todayISO() || slot > nowTime) &&
          isSlotAvailable(slot, staffId, availability, staff.length)
      )
      : [];

  const pick = (field: 'serviceId' | 'staffId' | 'time', value: string) => {
    setValue(field, value, { shouldDirty: true });
    // Quem não faz o novo serviço deixa de estar escolhido.
    const service = field === 'serviceId' ? services.find(s => s.id === value) : undefined;
    if (service && staffId !== 'any' && !staffForServices(staff, [service]).some(m => m.id === staffId)) {
      setValue('staffId', 'any');
      setValue('time', '');
    }
    clearErrors(field);
  };

  const chooseDate = (value: string) => {
    setValue('date', value);
    setValue('time', '');
    if (value) void loadAvailability(value);
  };

  const submit = handleSubmit(async data => {
    setError('');
    setDepError('');
    const dependent = depName.trim();
    const ownPhone = forWhom === 'adult' ? depPhone : '';
    if (isDependent && dependent.length < 3) {
      setDepError('Informe o nome com pelo menos 3 letras.');
      return;
    }
    if (ownPhone && ownPhone.replace(/\D/g, '').length < 10) {
      setDepError('Confira o WhatsApp do adulto.');
      return;
    }
    // O vínculo vai no nome; sem telefone próprio, os avisos vão para o responsável.
    const person = isDependent
      ? {
        customerName: `${dependent} (resp. ${data.customerName.trim().split(' ')[0]})`.slice(0, 50),
        whatsapp: ownPhone || data.whatsapp,
        // Adulto com número próprio não entra no histórico do responsável.
        clientId: ownPhone ? undefined : data.clientId,
      }
      : { customerName: data.customerName, whatsapp: data.whatsapp, clientId: data.clientId };
    try {
      if (mode === 'queue') {
        await onJoin(
          person.customerName,
          person.whatsapp || '00000000000',
          data.serviceId,
          true,
          petId
        );
        return;
      }
      await bookAppointment({
        ...data,
        ...person,
        practiceArea: data.practiceArea || undefined,
        meetingLink: data.modality === 'VIDEO' ? data.meetingLink || undefined : undefined,
      });
      await loadAvailability(data.date);
      reset({ ...empty, date: data.date });
      clearDependent();
      onNotify(`${person.customerName} agendado às ${data.time}.`);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível salvar. Tente de novo.'));
    }
  }, () => {
    // O botão fica no rodapé: leva a tela até o primeiro campo com erro.
    window.requestAnimationFrame(() =>
      formRef.current?.querySelector('[role="alert"]')?.scrollIntoView?.({ block: 'center' })
    );
  });

  return (
    <ModalShell
      variant="sheet"
      open={open}
      onClose={onClose}
      loading={isSubmitting}
      titleId="quick-entry-title"
      title={<h2 className="text-lg font-bold text-text-primary">Adicionar {labels.client}</h2>}
      footer={
        <div className="w-full space-y-2">
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <Button type="submit" form={formId} loading={isSubmitting} className="w-full">
            {mode === 'queue' ? <LuUserPlus aria-hidden="true" /> : <LuCalendarCheck aria-hidden="true" />}
            {mode === 'queue' ? 'Colocar na fila' : 'Confirmar agendamento'}
          </Button>
        </div>
      }
    >
      {modes.length > 1 && (
        <div className="mb-4 grid grid-cols-2 gap-2">
          {modes.map(item => (
            <button
              key={item}
              type="button"
              aria-pressed={mode === item}
              className={chip(mode === item)}
              onClick={() => {
                setMode(item);
                clearErrors();
                setError('');
              }}
            >
              {item === 'queue' ? 'Chegou agora' : 'Marcar horário'}
            </button>
          ))}
        </div>
      )}
      <form id={formId} ref={formRef} onSubmit={submit} noValidate className="space-y-4">
        <Choices
          title="Para quem é?"
          options={[['self', `O próprio ${labels.client}`], ['child', 'Criança'], ['adult', 'Outro adulto']]}
          value={forWhom}
          onChange={v => {
            setForWhom((v ?? 'self') as 'self' | 'child' | 'adult');
            setDepError('');
          }}
        />
        <Field
          label={isDependent ? 'Nome do responsável' : `Nome do ${labels.client}`}
          error={errors.customerName?.message}
        >
          <input
            className={FIELD_CONTROL}
            autoComplete="off"
            // No computador o cursor já cai no nome; no celular o teclado não salta sozinho.
            data-autofocus={isMobile ? undefined : true}
            {...register('customerName', { onChange: () => setValue('clientId', undefined) })}
          />
        </Field>
        {hits.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Clientes encontrados">
            {hits.map(client => (
              <button
                key={client.id}
                type="button"
                className={chip(false)}
                onClick={() => {
                  setValue('customerName', client.name);
                  setValue('whatsapp', maskPhone(client.whatsapp));
                  setValue('clientId', client.id);
                  clearErrors();
                }}
              >
                {client.name}
              </button>
            ))}
          </div>
        )}
        <Field
          label={`${isDependent ? 'WhatsApp do responsável' : 'WhatsApp'}${mode === 'queue' ? ' (opcional)' : ''}`}
          error={errors.whatsapp?.message}
        >
          <input
            type="tel"
            className={FIELD_CONTROL}
            placeholder="(11) 99999-9999"
            value={whatsapp}
            onChange={e => setValue('whatsapp', maskPhone(e.target.value))}
          />
        </Field>

        {isDependent && (
          <div className="space-y-4 rounded-xl border border-accent/30 bg-accent/5 p-3">
            <Field label={forWhom === 'child' ? 'Nome da criança' : 'Nome do adulto'}>
              <input
                className={FIELD_CONTROL}
                autoComplete="off"
                value={depName}
                onChange={e => setDepName(e.target.value)}
              />
            </Field>
            {forWhom === 'adult' && (
              <Field label="WhatsApp do adulto (opcional)">
                <input
                  type="tel"
                  className={FIELD_CONTROL}
                  placeholder="(11) 99999-9999"
                  value={depPhone}
                  onChange={e => setDepPhone(maskPhone(e.target.value))}
                />
              </Field>
            )}
            {depError && <p role="alert" className="text-sm text-danger">{depError}</p>}
          </div>
        )}

        {pets.length > 0 && (
          <Choices
            title="Pet"
            options={pets.map(p => [p.id, p.name])}
            value={petId}
            onChange={v => setValue('petId', v)}
          />
        )}
        {profile === 'pet' && !clientId && (
          <p className="text-xs text-text-muted">Selecione o {labels.client} na busca para escolher o pet.</p>
        )}

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium capitalize text-text-secondary">{labels.service}</legend>
          <div className="flex flex-wrap gap-2">
            {activeServices.map(s => (
              <button
                key={s.id}
                type="button"
                aria-pressed={serviceId === s.id}
                className={chip(serviceId === s.id)}
                onClick={() => pick('serviceId', s.id)}
              >
                <span className="flex items-center gap-2">
                  <ServiceImage service={s} className="h-8 w-8" />
                  <span>{s.name}</span>
                </span>
              </button>
            ))}
            {activeServices.length === 0 && (
              <p className="text-sm text-text-muted">Cadastre um serviço na aba Serviços.</p>
            )}
          </div>
          {errors.serviceId && <p role="alert" className="mt-1 text-sm text-danger">Escolha um serviço.</p>}
        </fieldset>

        {mode === 'book' && (
          <>
            {profile === 'case' && (
              <>
                {cases.length > 0 && (
                  <Choices
                    title="Caso"
                    options={cases.map(c => [c.id, c.nickname])}
                    value={caseId}
                    onChange={v => setValue('caseId', v)}
                  />
                )}
                {(settings?.practiceAreas ?? []).length > 0 && (
                  <Choices
                    title="Área de atuação"
                    options={(settings?.practiceAreas ?? []).map(a => [a, a])}
                    value={practiceArea}
                    onChange={v => setValue('practiceArea', v ?? '')}
                  />
                )}
                <Choices
                  title="Modalidade"
                  options={[['IN_PERSON', 'Presencial'], ['VIDEO', 'Vídeo'], ['PHONE', 'Telefone']]}
                  value={modality}
                  onChange={v => setValue('modality', (v ?? 'IN_PERSON') as Values['modality'])}
                />
                {modality === 'VIDEO' && (
                  <Field label="Link da reunião (opcional)" error={errors.meetingLink?.message}>
                    <input type="url" className={FIELD_CONTROL} {...register('meetingLink')} />
                  </Field>
                )}
              </>
            )}
            {staff.length > 1 && (
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium capitalize text-text-secondary">{labels.professional}</legend>
                <div className="flex flex-wrap gap-2">
                  {[{ id: 'any', name: 'Qualquer' }, ...eligibleStaff].map(m => (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={staffId === m.id}
                      className={chip(staffId === m.id)}
                      onClick={() => {
                        pick('staffId', m.id);
                        setValue('time', '');
                      }}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="flex flex-wrap items-end gap-2">
              {[0, 1].map(offset => (
                <button
                  key={offset}
                  type="button"
                  aria-pressed={date === addDaysISO(offset)}
                  className={chip(date === addDaysISO(offset))}
                  onClick={() => chooseDate(addDaysISO(offset))}
                >
                  {offset === 0 ? 'Hoje' : 'Amanhã'}
                </button>
              ))}
              <input
                type="date"
                aria-label="Outra data"
                className={`${FIELD_CONTROL} !w-auto flex-1`}
                min={todayISO()}
                max={addDaysISO(30)}
                value={date}
                onChange={e => chooseDate(e.target.value)}
              />
            </div>
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-text-secondary">Horários livres</legend>
              <div className="ag-scroll grid max-h-44 grid-cols-4 gap-2 overflow-y-auto">
                {slots.map(slot => (
                  <button
                    key={slot}
                    type="button"
                    aria-pressed={time === slot}
                    className={chip(time === slot)}
                    onClick={() => pick('time', slot)}
                  >
                    {slot}
                  </button>
                ))}
              </div>
              {slots.length === 0 && (
                <p className="text-sm text-text-muted">
                  {staff.length === 0
                    ? 'Cadastre um profissional na aba Equipe para liberar horários.'
                    : 'Sem horário livre nesta data. Escolha outro dia.'}
                </p>
              )}
              {errors.time && <p role="alert" className="mt-1 text-sm text-danger">{errors.time.message}</p>}
            </fieldset>
          </>
        )}

        {mode === 'book' && (
          <Button variant="ghost" className="w-full" onClick={onMoreOptions}>
            {isModuleEnabled(segment, 'offers') ? 'Combo, cupom, pacote e outras opções' : 'Mais opções'}
          </Button>
        )}
      </form>
    </ModalShell>
  );
}

/** Grupo de botões de escolha única; tocar de novo desmarca. */
function Choices({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: string[][];
  value?: string;
  onChange: (value: string | undefined) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-text-secondary">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            className={chip(value === id)}
            onClick={() => onChange(value === id ? undefined : id)}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
