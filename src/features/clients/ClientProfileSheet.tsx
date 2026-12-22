import { zodResolver } from '@hookform/resolvers/zod';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';
import {
  LuClock as Clock,
  LuFlaskConical as FlaskConical,
  LuMessageCircle as MessageCircle,
  LuPlus as RiAddLine,
  LuPackage as RiBox3Line,
  LuCalendarDays as RiCalendarScheduleLine,
  LuTrash2 as RiDeleteBin6Line,
  LuPencil as RiEditLine,
  LuFileText as RiFileTextLine,
  LuHistory as RiHistoryLine,
  LuLoaderCircle as RiLoader4Line,
  LuScissors as Scissors,
} from 'react-icons/lu';
import { SectionError } from '../../components/patterns';
import { ModalShell } from '../../components/patterns/ModalShell';
import { Tabs } from '../../components/patterns/Tabs';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import {
  Field,
  FIELD_CONTROL,
  FIELD_CONTROL_ERROR,
  FORM_FOOTER,
  FORM_GRID,
} from '../../components/ui/Field';
import { SmartSelect } from '../../components/ui/SmartSelect';
import { AppointmentBookingModal, BookPackageSessionsModal } from '../../features/appointments';
import { useSegmentLabels } from '../../hooks/useSegmentLabels';
import { clientsApi, ProcedureRecord } from '../../infra/clientsApi';
import { crmApi, CrmClientProfile } from '../../infra/crmApi';
import { packagesApi } from '../../infra/packagesApi';
import {
  AppointmentFormData,
  ClientEditFormData,
  ClientEditSchema,
  ProcedureRecordFormData,
  ProcedureRecordSchema,
} from '../../schemas';
import {
  ClientPackage,
  PackagePaymentMethod,
  SalonClient,
  Service,
  ShopSettings,
  StaffMember,
} from '../../types';
import {
  APPOINTMENT_STATUS_LABEL,
  APPOINTMENT_STATUS_STYLE,
  CRM_SEGMENT_LABEL,
  PACKAGE_STATUS_LABEL,
  RISK_LABEL,
} from '../../utils/clientLabels';
import { maskPhone, normalizePhoneBR } from '../../utils/documentUtils';
import { getErrorMessage } from '../../utils/errorMessage';
import { METRIC_LABEL } from '../../utils/metricLabels';
import { AvailabilitySlot } from '../../utils/schedulingUtils';
import { buildWhatsAppUrl } from '../../utils/whatsappUtils';
import { ClientPetsPanel } from './ClientPetsPanel';
import { ClientVehiclesPanel } from './ClientVehiclesPanel';
import { ClientCasesPanel } from './ClientCasesPanel';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

const PAYMENT_LABEL: Record<PackagePaymentMethod, string> = {
  cash: 'Dinheiro',
  pix: 'PIX',
  card: 'Cartão',
  other: 'Outro',
};

type ProfileTab = 'geral' | 'pacotes' | 'historico' | 'financeiro' | 'pets' | 'vehicles' | 'cases';

function clientPhoneLabel(whatsapp: string): string {
  const digits = whatsapp.replace(/\D/g, '');
  if (digits.length >= 10 && digits.length <= 11) return maskPhone(whatsapp);
  return 'Sem WhatsApp';
}

function shortDate(value: string): string {
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
  });
}

interface ClientProfileSheetProps {
  clientId: string | null;
  onClose: () => void;
  services: Service[];
  staff: StaffMember[];
  settings: ShopSettings;
  canCancelSale: boolean;
  canAnalytics: boolean;
  period?: { from: string; to: string };
  onUpdated: () => void;
  onBook?: (data: AppointmentFormData) => Promise<void>;
  availability?: AvailabilitySlot[];
}

export const ClientProfileSheet: React.FC<ClientProfileSheetProps> = ({
  clientId,
  onClose,
  services,
  staff,
  settings,
  canCancelSale,
  canAnalytics,
  period,
  onUpdated,
  onBook,
  availability = [],
}) => {
  const [tab, setTab] = useState<ProfileTab>('geral');
  const [detail, setDetail] = useState<SalonClient | null>(null);
  const [crmProfile, setCrmProfile] = useState<CrmClientProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const { config } = useSegmentLabels();
  // Ficha auxiliar manda na aba: pet em petshop/veterinária, veículo em
  // lava jato/oficina (antes era `segment === 'PETSHOP'` no código todo).
  const showPets = config.auxiliaryProfile === 'pet';
  const showVehicles = config.auxiliaryProfile === 'vehicle';
  // Ficha de caso/processo nos segmentos de advocacia (auxiliaryProfile 'case').
  const showCases = config.auxiliaryProfile === 'case';

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof packagesApi.listCatalog>>>([]);
  const [sellPackageId, setSellPackageId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PackagePaymentMethod>('pix');
  const [selling, setSelling] = useState(false);

  const [bookingPkg, setBookingPkg] = useState<ClientPackage | null>(null);
  const [showBooking, setShowBooking] = useState(false);

  const [confirm, setConfirm] = useState<
    | { type: 'delete' }
    | { type: 'consume'; packageId: string }
    | { type: 'cancelSale'; packageId: string }
    | { type: 'deleteProcedure'; recordId: string }
    | null
  >(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [procedures, setProcedures] = useState<ProcedureRecord[]>([]);
  const [proceduresLoading, setProceduresLoading] = useState(false);
  const [showProcedureForm, setShowProcedureForm] = useState(false);
  const [editingProcedure, setEditingProcedure] = useState<ProcedureRecord | null>(null);
  const [procedureSaving, setProcedureSaving] = useState(false);

  const {
    register: registerProcedure,
    handleSubmit: handleSubmitProcedure,
    reset: resetProcedure,
    formState: { errors: procedureErrors },
  } = useForm<ProcedureRecordFormData>({
    resolver: zodResolver(ProcedureRecordSchema),
    defaultValues: { title: '', professionalName: '', formula: '', details: '', serviceName: '' },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors: editErrors },
  } = useForm<ClientEditFormData>({
    resolver: zodResolver(ClientEditSchema),
    defaultValues: { name: '', whatsapp: '', notes: '' },
  });

  const tabs = useMemo(
    () =>
      [
        ['geral', 'Geral'],
        ['pacotes', 'Pacotes'],
        ['historico', 'Histórico'],
        ...(showPets ? [['pets', 'Pets'] as const] : []),
        ...(showVehicles ? [['vehicles', 'Veículos'] as const] : []),
        ...(canAnalytics ? [['financeiro', 'Financeiro'] as const] : []),
      ] as [ProfileTab, string][],
    [canAnalytics, showPets, showVehicles]
  );

  const detailVersion = useRef(0);
  const procedureVersion = useRef(0);
  const [procedureError, setProcedureError] = useState(false);
  const loadDetail = useCallback(async () => {
    if (!clientId) return;
    const version = ++detailVersion.current;
    setLoading(true);
    setError(null);
    try {
      const [clientData, analytics] = await Promise.all([
        clientsApi.get(clientId),
        canAnalytics ? crmApi.profile(clientId, period ?? {}) : Promise.resolve(null),
      ]);
      if (version !== detailVersion.current) return;
      setDetail(clientData);
      setCrmProfile(analytics);
    } catch (err) {
      if (version === detailVersion.current) setError(getErrorMessage(err));
    } finally {
      if (version === detailVersion.current) setLoading(false);
    }
  }, [clientId, canAnalytics, period]);

  useEffect(() => {
    setDetail(null);
    setCrmProfile(null);
    setProcedures([]);
    setShowProcedureForm(false);
    if (!clientId) {
      setCrmProfile(null);
      setEditing(false);
      setTab('geral');
      return;
    }
    void loadDetail();
    return () => {
      detailVersion.current++;
      procedureVersion.current++;
    };
  }, [clientId, loadDetail]);

  useEffect(() => {
    packagesApi
      .listCatalog({ active: true })
      .then(setCatalog)
      .catch(() => setCatalog([]));
  }, []);

  // Escape/foco e o travamento de scroll ficam por conta do ModalShell
  // (FocusLock + keydown + trava do body/html com contagem dereferences).

  const refresh = async () => {
    await loadDetail();
    onUpdated();
  };

  const loadProcedures = useCallback(async () => {
    if (!clientId) return;
    const version = ++procedureVersion.current;
    setProcedureError(false);
    setProceduresLoading(true);
    try {
      const data = await clientsApi.listProcedures(clientId);
      if (version === procedureVersion.current) setProcedures(data);
    } catch {
      if (version === procedureVersion.current) setProcedureError(true);
    } finally {
      if (version === procedureVersion.current) setProceduresLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    if (tab === 'historico' && clientId) {
      void loadProcedures();
    }
  }, [tab, clientId, loadProcedures]);

  const startProcedureForm = (proc?: ProcedureRecord) => {
    if (proc) {
      setEditingProcedure(proc);
      resetProcedure({
        title: proc.title,
        professionalName: proc.professionalName,
        formula: proc.formula ?? '',
        details: proc.details ?? '',
        serviceName: proc.serviceName ?? '',
      });
    } else {
      setEditingProcedure(null);
      resetProcedure({
        title: '',
        professionalName: '',
        formula: '',
        details: '',
        serviceName: '',
      });
    }
    setShowProcedureForm(true);
  };

  const handleProcedureSubmit = async (data: ProcedureRecordFormData) => {
    if (!clientId) return;
    setProcedureSaving(true);
    setError(null);
    try {
      if (editingProcedure) {
        await clientsApi.updateProcedure(clientId, editingProcedure.id, {
          title: data.title.trim(),
          professionalName: data.professionalName.trim(),
          formula: data.formula?.trim() || null,
          details: data.details?.trim() || null,
          serviceName: data.serviceName?.trim() || null,
        });
      } else {
        await clientsApi.createProcedure(clientId, {
          title: data.title.trim(),
          professionalName: data.professionalName.trim(),
          formula: data.formula?.trim() || undefined,
          details: data.details?.trim() || undefined,
          serviceName: data.serviceName?.trim() || undefined,
        });
      }
      setShowProcedureForm(false);
      setEditingProcedure(null);
      await loadProcedures();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setProcedureSaving(false);
    }
  };

  const handleDeleteProcedure = async (recordId: string) => {
    if (!clientId) return;
    setConfirmLoading(true);
    try {
      await clientsApi.deleteProcedure(clientId, recordId);
      setConfirm(null);
      await loadProcedures();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setConfirmLoading(false);
    }
  };

  const startEdit = () => {
    if (!detail) return;
    reset({ name: detail.name, whatsapp: detail.whatsapp, notes: detail.notes ?? '' });
    setEditing(true);
  };

  const handleEdit = async (data: ClientEditFormData) => {
    if (!detail) return;
    setSaving(true);
    setError(null);
    try {
      await clientsApi.update(detail.id, {
        name: data.name.trim(),
        whatsapp: normalizePhoneBR(data.whatsapp),
        notes: data.notes?.trim() || null,
      });
      setEditing(false);
      await refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!detail) return;
    setConfirmLoading(true);
    try {
      await clientsApi.delete(detail.id);
      setConfirm(null);
      onClose();
      onUpdated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleSell = async () => {
    if (!detail || !sellPackageId) return;
    setSelling(true);
    setError(null);
    try {
      await packagesApi.sell({
        clientId: detail.id,
        packageId: sellPackageId,
        paymentMethod,
      });
      setSellPackageId('');
      await refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSelling(false);
    }
  };

  const handleConsume = async (packageId: string) => {
    setConfirmLoading(true);
    setError(null);
    try {
      await packagesApi.consume(packageId);
      setConfirm(null);
      await refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleCancelSale = async (packageId: string) => {
    setConfirmLoading(true);
    setError(null);
    try {
      await packagesApi.cancel(packageId);
      setConfirm(null);
      await refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setConfirmLoading(false);
    }
  };

  const toClientPackage = (row: NonNullable<SalonClient['packages']>[number]): ClientPackage => ({
    id: row.id,
    barbershopId: detail!.barbershopId,
    clientId: detail!.id,
    clientName: detail!.name,
    clientWhatsapp: detail!.whatsapp,
    packageId: row.packageId,
    packageName: row.packageName,
    serviceId: row.serviceId,
    serviceName: row.serviceName,
    serviceDurationMinutes: services.find(s => s.id === row.serviceId)?.avgTimeMinutes ?? 30,
    totalSessions: row.totalSessions,
    remainingSessions: row.remainingSessions,
    pricePaid: row.pricePaid,
    paymentMethod: row.paymentMethod as PackagePaymentMethod,
    status: row.status as ClientPackage['status'],
    purchasedAt: row.purchasedAt,
    expiresAt: row.expiresAt,
  });

  const visits = detail?.queueVisits ?? [];
  const linked = new Set(visits.map(v => v.appointmentId));
  const sortedAppointments = [
    ...(detail?.appointments ?? []).filter(a => !linked.has(a.id)),
    ...visits.map(v => ({
      ...v,
      date: v.completedAt,
      time: new Date(v.completedAt).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      status: 'COMPLETED',
    })),
  ].sort(
    (a, b) =>
      new Date(b.date).getTime() - new Date(a.date).getTime() || b.time.localeCompare(a.time)
  );

  const whatsappUrl = detail ? buildWhatsAppUrl(detail.whatsapp) : null;
  const segmentLabel = crmProfile?.segment
    ? (CRM_SEGMENT_LABEL[crmProfile.segment] ?? crmProfile.segment)
    : null;

  if (!clientId) return null;

  return createPortal(
    <>
      <ModalShell
        open
        variant="sheet"
        titleId={titleId}
        ariaLabel="Perfil do cliente"
        onClose={onClose}
        title={
          loading && !detail ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-6 w-32 rounded bg-bg" />
              <div className="h-4 w-48 rounded bg-bg" />
              <div className="h-4 w-24 rounded bg-bg" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-lg font-bold text-text-primary">
                  {detail?.name ?? 'Cliente'}
                </h3>
                {segmentLabel && (
                  <span className="rounded-md border border-accent/30 bg-accent/10 px-2 py-0.5 text-2xs font-bold uppercase text-accent">
                    {segmentLabel}
                  </span>
                )}
              </div>
              <p className="text-xs text-text-muted">
                {detail ? clientPhoneLabel(detail.whatsapp) : ''}
              </p>
            </>
          )
        }
        actions={
          <>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-border text-accent hover:border-accent/50 hover:bg-accent/10"
                aria-label="Chamar no WhatsApp"
              >
                <MessageCircle size={18} />
              </a>
            )}
            {onBook && detail && (
              <button
                type="button"
                onClick={() => setShowBooking(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-2 text-xs font-bold text-accent-fg"
              >
                <RiCalendarScheduleLine size={14} />
                Agendar
              </button>
            )}
          </>
        }
        children={
          <Tabs<ProfileTab>
            ariaLabel="Seções do perfil"
            idPrefix="client-profile"
            items={tabs.map(([id, label]) => ({ id, label }))}
            value={tab}
            onChange={setTab}
            className="mt-3"
          />
        }
        body={
          <div
            role="tabpanel"
            id={`client-profile-tabpanel-${tab}`}
            aria-labelledby={`client-profile-tab-${tab}`}
          >
            {error && <SectionError message={error} className="mb-3" />}

            {tab === 'geral' && detail && (
              <div className="space-y-4">
                {editing ? (
                  <form onSubmit={handleSubmit(handleEdit)} className="space-y-4">
                    <div className={FORM_GRID}>
                      <Field label="Nome" error={editErrors.name?.message}>
                        <input
                          className={editErrors.name ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                          placeholder="Nome do cliente"
                          {...register('name')}
                        />
                      </Field>
                      <Field label="WhatsApp" error={editErrors.whatsapp?.message}>
                        <input
                          className={editErrors.whatsapp ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                          placeholder="(00) 00000-0000"
                          {...register('whatsapp', {
                            onChange: e => {
                              e.target.value = maskPhone(e.target.value);
                            },
                          })}
                        />
                      </Field>
                    </div>
                    <Field label="Notas" error={editErrors.notes?.message}>
                      <textarea
                        className={`${editErrors.notes ? FIELD_CONTROL_ERROR : FIELD_CONTROL} resize-none`}
                        placeholder="Observações sobre o cliente"
                        rows={3}
                        {...register('notes')}
                      />
                    </Field>
                    <div className={FORM_FOOTER}>
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="min-h-11 flex-1 rounded-xl bg-surface-2 py-3 text-sm font-bold text-text-secondary"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent py-3 text-sm font-bold text-accent-fg disabled:opacity-50"
                      >
                        {saving ? 'Salvando…' : 'Salvar'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex items-start justify-between">
                      <p className="text-sm text-text-secondary">Dados do cliente</p>
                      <button
                        type="button"
                        onClick={startEdit}
                        className="rounded-lg border border-border p-1.5 text-text-muted hover:border-accent/50 hover:text-accent"
                        aria-label="Editar cliente"
                      >
                        <RiEditLine size={14} />
                      </button>
                    </div>
                    {detail.notes ? (
                      <div className="rounded-lg border border-border bg-bg p-3">
                        <div className="mb-1 flex items-center gap-1.5 text-text-muted">
                          <RiFileTextLine size={12} />
                          <span className="text-2xs font-bold uppercase tracking-wider">Notas</span>
                        </div>
                        <p className="whitespace-pre-wrap text-sm text-text-secondary">
                          {detail.notes}
                        </p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={startEdit}
                        className="w-full rounded-lg border border-dashed border-border bg-bg p-3 text-left text-sm text-text-muted hover:border-accent/50 hover:text-accent"
                      >
                        Adicionar notas…
                      </button>
                    )}
                    {crmProfile && (
                      <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                        <div className="rounded-lg border border-border bg-bg p-3">
                          <p className="text-xs text-text-muted">Visitas</p>
                          <p className="font-bold text-text-primary">{crmProfile.visits}</p>
                        </div>
                        <div className="rounded-lg border border-border bg-bg p-3">
                          <p className="text-xs text-text-muted">{METRIC_LABEL.LTV}</p>
                          <p className="font-bold text-text-primary">
                            {brl.format(crmProfile.ltv)}
                          </p>
                        </div>
                        <div className="rounded-lg border border-border bg-bg p-3">
                          <p className="text-xs text-text-muted">Risco</p>
                          <p className="font-bold text-text-primary">
                            {RISK_LABEL[crmProfile.risk] ?? crmProfile.risk}
                          </p>
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="border-t border-border pt-4">
                  <button
                    type="button"
                    onClick={() => setConfirm({ type: 'delete' })}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-danger/30 py-2.5 text-sm font-bold text-danger hover:bg-danger/10"
                  >
                    <RiDeleteBin6Line size={14} /> Excluir cliente
                  </button>
                </div>
              </div>
            )}

            {tab === 'pacotes' && detail && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-2xs font-bold uppercase tracking-wider text-text-muted">
                    Vender pacote
                  </p>
                  <SmartSelect
                    value={sellPackageId || null}
                    onChange={val => setSellPackageId(val ?? '')}
                    options={catalog.map(p => ({
                      value: p.id,
                      label: `${p.name} · ${p.sessionCount}x ${p.serviceName} · ${brl.format(p.price)}`,
                    }))}
                    placeholder="Escolher pacote"
                  />
                  <div className="grid grid-cols-4 gap-2">
                    {(Object.keys(PAYMENT_LABEL) as PackagePaymentMethod[]).map(method => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`rounded-lg border py-2 text-2xs font-bold ${
                          paymentMethod === method
                            ? 'border-accent bg-accent/15 text-text-primary'
                            : 'border-border bg-bg text-text-secondary'
                        }`}
                      >
                        {PAYMENT_LABEL[method]}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={!sellPackageId || selling}
                    onClick={() => void handleSell()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 font-bold text-accent-fg disabled:opacity-50"
                  >
                    <RiBox3Line size={16} /> {selling ? 'Registrando…' : 'Fechar pacote'}
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-2xs font-bold uppercase tracking-wider text-text-muted">
                    Pacotes vendidos
                  </p>
                  {(detail.packages ?? []).length === 0 ? (
                    <p className="text-sm text-text-muted">Nenhum pacote vendido.</p>
                  ) : (
                    (detail.packages ?? []).map(p => (
                      <div key={p.id} className="space-y-2 rounded-xl border border-border p-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-text-primary">{p.packageName}</p>
                          <span className="rounded-md border border-border bg-bg px-2 py-0.5 text-2xs font-bold text-text-secondary">
                            {PACKAGE_STATUS_LABEL[p.status] ?? p.status}
                          </span>
                        </div>
                        <p className="text-xs text-text-muted">
                          {p.remainingSessions}/{p.totalSessions} sessões ·{' '}
                          {brl.format(p.pricePaid)}
                        </p>
                        {p.status === 'ACTIVE' && p.remainingSessions > 0 && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setBookingPkg(toClientPackage(p))}
                              className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-accent/30 bg-accent/10 py-2 text-xs font-bold text-accent"
                            >
                              <RiCalendarScheduleLine size={14} /> Agendar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirm({ type: 'consume', packageId: p.id })}
                              className="rounded-lg border border-border px-3 py-2 text-xs font-bold text-text-secondary"
                            >
                              Usar agora
                            </button>
                          </div>
                        )}
                        {canCancelSale &&
                          p.status === 'ACTIVE' &&
                          p.remainingSessions === p.totalSessions && (
                            <button
                              type="button"
                              onClick={() => setConfirm({ type: 'cancelSale', packageId: p.id })}
                              className="text-xs text-danger"
                            >
                              Cancelar venda
                            </button>
                          )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {tab === 'historico' && detail && (
              <div className="space-y-5">
                {/* Procedure Records */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-text-muted">
                      <Scissors size={12} /> Procedimentos
                    </p>
                    <button
                      type="button"
                      onClick={() => startProcedureForm()}
                      className="flex items-center gap-1 rounded-lg bg-accent/15 px-2 py-1 text-2xs font-bold text-accent hover:bg-accent/25"
                    >
                      <RiAddLine size={12} /> Novo
                    </button>
                  </div>

                  {showProcedureForm && (
                    <form
                      onSubmit={handleSubmitProcedure(handleProcedureSubmit)}
                      className="mb-3 space-y-2 rounded-xl border border-accent/30 bg-accent/5 p-3"
                    >
                      <p className="text-xs font-bold text-text-primary">
                        {editingProcedure ? 'Editar procedimento' : 'Novo procedimento'}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <Field label="Título" error={procedureErrors.title?.message}>
                          <input
                            className={procedureErrors.title ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                            placeholder="Ex: Coloração"
                            {...registerProcedure('title')}
                          />
                        </Field>
                        <Field
                          label="Profissional"
                          error={procedureErrors.professionalName?.message}
                        >
                          <input
                            className={
                              procedureErrors.professionalName ? FIELD_CONTROL_ERROR : FIELD_CONTROL
                            }
                            placeholder="Nome do profissional"
                            {...registerProcedure('professionalName')}
                          />
                        </Field>
                      </div>
                      <Field label="Fórmula / Produto" error={procedureErrors.formula?.message}>
                        <input
                          className={FIELD_CONTROL}
                          placeholder="Ex: Wella 7.1 + 20 vol"
                          {...registerProcedure('formula')}
                        />
                      </Field>
                      <Field label="Serviço" error={procedureErrors.serviceName?.message}>
                        <input
                          className={FIELD_CONTROL}
                          placeholder="Ex: Coloração"
                          {...registerProcedure('serviceName')}
                        />
                      </Field>
                      <Field label="Detalhes" error={procedureErrors.details?.message}>
                        <textarea
                          className={`${FIELD_CONTROL} resize-none`}
                          placeholder="Tempo, técnica, observações..."
                          rows={2}
                          {...registerProcedure('details')}
                        />
                      </Field>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowProcedureForm(false);
                            setEditingProcedure(null);
                          }}
                          className="flex-1 rounded-lg bg-surface-2 py-2 text-xs font-bold text-text-secondary"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={procedureSaving}
                          className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-accent py-2 text-xs font-bold text-accent-fg disabled:opacity-50"
                        >
                          {procedureSaving
                            ? 'Salvando…'
                            : editingProcedure
                              ? 'Salvar'
                              : 'Registrar'}
                        </button>
                      </div>
                    </form>
                  )}

                  {proceduresLoading ? (
                    <div className="flex items-center justify-center py-4 text-text-muted">
                      <RiLoader4Line className="animate-spin" size={16} />
                    </div>
                  ) : procedureError ? (
                    <button type="button" onClick={() => void loadProcedures()}>
                      Falha ao carregar as fichas. Tentar novamente
                    </button>
                  ) : procedures.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-text-muted">
                      Nenhuma ficha técnica adicionada.
                    </p>
                  ) : (
                    <div className="relative space-y-0">
                      <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-border" />
                      {procedures.map(proc => (
                        <div key={proc.id} className="relative flex gap-3 py-2">
                          <div className="relative z-10 mt-1 h-5 w-5 shrink-0 rounded-full border-2 border-border bg-surface flex items-center justify-center">
                            <Scissors size={10} className="text-accent" />
                          </div>
                          <div className="min-w-0 flex-1 rounded-lg border border-border bg-bg p-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-text-primary">{proc.title}</p>
                                <p className="text-xs text-text-muted">{proc.professionalName}</p>
                              </div>
                              <div className="flex shrink-0 gap-1">
                                <button
                                  type="button"
                                  onClick={() => startProcedureForm(proc)}
                                  className="rounded p-1 text-text-muted hover:text-accent"
                                  aria-label="Editar"
                                >
                                  <RiEditLine size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirm({ type: 'deleteProcedure', recordId: proc.id })
                                  }
                                  className="rounded p-1 text-text-muted hover:text-danger"
                                  aria-label="Excluir"
                                >
                                  <RiDeleteBin6Line size={12} />
                                </button>
                              </div>
                            </div>
                            {proc.formula && (
                              <p className="mt-1 flex items-center gap-1 text-xs text-text-secondary">
                                <FlaskConical size={10} /> {proc.formula}
                              </p>
                            )}
                            {proc.details && (
                              <p className="mt-1 text-xs text-text-muted">{proc.details}</p>
                            )}
                            {proc.serviceName && (
                              <p className="mt-1 text-2xs text-text-muted">
                                Serviço: {proc.serviceName}
                              </p>
                            )}
                            <p className="mt-1 flex items-center gap-1 text-2xs text-text-muted">
                              <Clock size={9} />
                              {new Date(proc.occurredAt).toLocaleDateString('pt-BR')}{' '}
                              {new Date(proc.occurredAt).toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Appointments */}
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-text-muted">
                    <RiHistoryLine size={12} /> Atendimentos e agendamentos
                  </p>
                  {sortedAppointments.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-text-muted">
                      Nenhum atendimento ou agendamento registrado.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-xs">
                      {sortedAppointments.map(a => (
                        <li
                          key={a.id}
                          className="flex items-center justify-between rounded-lg border border-border bg-bg px-3 py-2"
                        >
                          <div>
                            <p className="font-medium text-text-primary">{a.serviceName}</p>
                            <p className="text-text-muted">
                              {new Date(a.date).toLocaleDateString(
                                'pt-BR',
                                'appointmentId' in a ? {} : { timeZone: 'UTC' }
                              )}{' '}
                              {a.time}
                              {a.paymentMethod === 'fiado' && ' · Lançado no fiado'}
                            </p>
                          </div>
                          <span
                            className={`rounded-md px-2 py-0.5 text-2xs font-bold ${
                              APPOINTMENT_STATUS_STYLE[a.status] ??
                              'border border-border bg-surface-2 text-text-secondary'
                            }`}
                          >
                            {APPOINTMENT_STATUS_LABEL[a.status] ?? a.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {tab === 'pets' && showPets && clientId && (
              <ClientPetsPanel clientId={clientId} onChanged={() => void loadDetail()} />
            )}

            {tab === 'vehicles' && showVehicles && clientId && (
              <ClientVehiclesPanel clientId={clientId} onChanged={() => void loadDetail()} />
            )}

            {tab === 'cases' && showCases && clientId && (
              <ClientCasesPanel
                clientId={clientId}
                practiceAreas={settings.practiceAreas ?? []}
                onChanged={() => void loadDetail()}
              />
            )}

            {tab === 'financeiro' && canAnalytics && crmProfile && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    [METRIC_LABEL.LTV, crmProfile.ltv],
                    ['Produzido', crmProfile.grossRevenue],
                    ['Recebido', crmProfile.receivedRevenue],
                    ['Dívida', crmProfile.outstanding],
                  ].map(([label, value]) => (
                    <div
                      key={label as string}
                      className="rounded-xl border border-border bg-bg p-3"
                    >
                      <p className="text-xs text-text-muted">{label}</p>
                      <strong className="mt-1 block text-base text-text-primary">
                        {brl.format(Number(value))}
                      </strong>
                    </div>
                  ))}
                </div>
                <div className="grid gap-2 rounded-xl border border-border p-3 text-sm sm:grid-cols-2">
                  <p>
                    <span className="text-text-muted">Ticket médio:</span>{' '}
                    {brl.format(crmProfile.avgTicket)}
                  </p>
                  <p>
                    <span className="text-text-muted">Serviço preferido:</span>{' '}
                    {crmProfile.favoriteService ?? '—'}
                  </p>
                  <p>
                    <span className="text-text-muted">Última visita:</span>{' '}
                    {crmProfile.lastVisitAt ? shortDate(crmProfile.lastVisitAt) : '—'}
                  </p>
                  <p>
                    <span className="text-text-muted">Próxima esperada:</span>{' '}
                    {crmProfile.nextExpectedVisitAt
                      ? shortDate(crmProfile.nextExpectedVisitAt)
                      : '—'}
                  </p>
                </div>
                {(crmProfile.fiados ?? []).filter(f => f.outstanding > 0).length > 0 && (
                  <div>
                    <h4 className="mb-2 text-sm font-bold text-text-primary">Fiado em aberto</h4>
                    {(crmProfile.fiados ?? [])
                      .filter(f => f.outstanding > 0)
                      .map(f => (
                        <div
                          key={f.id}
                          className="flex justify-between border-t border-border py-2 text-sm"
                        >
                          <span className="text-text-muted">{shortDate(f.createdAt)}</span>
                          <strong className="text-danger">{brl.format(f.outstanding)}</strong>
                        </div>
                      ))}
                  </div>
                )}
                <div>
                  <h4 className="mb-2 text-sm font-bold text-text-primary">Timeline financeira</h4>
                  {crmProfile.timeline?.length ? (
                    crmProfile.timeline.map(event => (
                      <div
                        key={event.id}
                        className="flex flex-wrap justify-between gap-2 border-t border-border py-2 text-sm"
                      >
                        <span>
                          {event.kind.replaceAll('_', ' ')}
                          <small className="ml-2 text-text-muted">
                            {shortDate(event.occurredAt)}
                          </small>
                        </span>
                        <span className="text-text-secondary">
                          Bruto {brl.format(event.grossAmount)} · Recebido{' '}
                          {brl.format(event.receivedAmount)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-text-muted">
                      Sem eventos no período selecionado.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        }
      />

      <ConfirmDialog
        open={confirm?.type === 'delete'}
        title="Excluir cliente"
        message="Tem certeza? Esta ação não pode ser desfeita. Pacotes e histórico serão removidos."
        confirmLabel="Excluir"
        variant="danger"
        loading={confirmLoading}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm?.type === 'consume'}
        title="Usar sessão agora"
        message="Registrar 1 sessão usada agora, sem criar agendamento?"
        confirmLabel="Confirmar"
        loading={confirmLoading}
        onConfirm={() => confirm?.type === 'consume' && void handleConsume(confirm.packageId)}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm?.type === 'cancelSale'}
        title="Cancelar venda"
        message="Cancelar esta venda? Só funciona se nenhuma sessão foi usada."
        confirmLabel="Cancelar venda"
        variant="danger"
        loading={confirmLoading}
        onConfirm={() => confirm?.type === 'cancelSale' && void handleCancelSale(confirm.packageId)}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm?.type === 'deleteProcedure'}
        title="Excluir procedimento"
        message="Tem certeza que deseja excluir este registro de procedimento?"
        confirmLabel="Excluir"
        variant="danger"
        loading={confirmLoading}
        onConfirm={() =>
          confirm?.type === 'deleteProcedure' && void handleDeleteProcedure(confirm.recordId)
        }
        onCancel={() => setConfirm(null)}
      />

      {bookingPkg && (
        <BookPackageSessionsModal
          pkg={bookingPkg}
          staff={staff}
          settings={settings}
          onClose={() => setBookingPkg(null)}
          onBooked={refresh}
        />
      )}

      {showBooking && detail && onBook && (
        <AppointmentBookingModal
          services={services}
          staff={staff}
          settings={settings}
          occupancy={availability}
          defaultClient={{ id: detail.id, name: detail.name, whatsapp: detail.whatsapp }}
          onBook={async data => {
            await onBook(data);
            setShowBooking(false);
            await refresh();
          }}
          onClose={() => setShowBooking(false)}
        />
      )}
    </>,
    document.body
  );
};
