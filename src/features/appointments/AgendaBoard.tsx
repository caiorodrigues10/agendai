import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import React, { useEffect, useState } from 'react';
import { LuChevronLeft, LuChevronRight, LuPlus } from 'react-icons/lu';
import { ModalShell } from '../../components/patterns';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { loadAppointmentPages } from '../../contexts/scheduling/appointmentPages';
import type { Appointment } from '../../types';
import { getErrorMessage } from '../../utils/errorMessage';
import { formatDateISO, getServiceName, getStaffName } from '../../utils/schedulingUtils';
import { buildWhatsAppUrl } from '../../utils/whatsappUtils';
import type { ServiceArea } from '../../infra/serviceAreasApi';
import { AreaChips } from '../shop/areaFilter';
import { ImportDataShortcut } from '../dataImport';
import { QuickEntry, type EntryMode } from '../today/QuickEntry';
import type { AppointmentCalendar as Old } from './AppointmentCalendar';
import { AppointmentBookingModal } from './AppointmentBookingModal';
import { AppointmentCancelDialog } from './AppointmentCancelDialog';
import { AppointmentReferenceGallery } from './AppointmentReferenceGallery';
import { AppointmentRescheduleDialog } from './AppointmentRescheduleDialog';

type View = 'month' | 'week' | 'day';
const day = (iso: string) => new Date(`${iso}T12:00:00`);
const add = (iso: string, n: number) => { const d = day(iso); d.setDate(d.getDate() + n); return formatDateISO(d); };
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => day(iso).toLocaleDateString('pt-BR', o);
const STATUS = {
  confirmed: ['Marcado', 'bg-accent/15 text-accent'],
  checked_in: ['Chegou', 'bg-success/15 text-success'],
  completed: ['Concluído', 'bg-success/15 text-success'],
  no_show: ['Faltou', 'bg-warning/15 text-warning'],
  cancelled: ['Cancelado', 'bg-danger/10 text-danger'],
} as const;

type Quick = Pick<React.ComponentProps<typeof QuickEntry>, 'modes' | 'resetKey' | 'onJoin' | 'onNotify'>;

export const AppointmentCalendar = (p: React.ComponentProps<typeof Old> & { quick?: Quick }) => {
  const [adding, setAdding] = useState(false);
  // "Novo" abre a mesma janela de Atendimentos.
  const create = () => (p.quick?.modes.length ? setAdding(true) : setBooking(true));
  const still = useReducedMotion();
  const today = formatDateISO(new Date());
  const [date, setDate] = useState(p.initialDate ?? today);
  const [view, setView] = useState<View>(p.initialDate ? 'day' : 'month');
  const [open, setOpen] = useState(false);
  const loaded = React.useRef('');
  const [staffId, setStaffId] = useState(p.currentUserRole === 'EMPLOYEE' ? p.currentUserId ?? '' : '');
  const [area, setArea] = useState<ServiceArea | ''>('');
  const [list, setList] = useState<Appointment[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  const [booking, setBooking] = useState(false);
  const [move, setMove] = useState<Appointment | null>(null);
  const [act, setAct] = useState<{ type: 'checkin' | 'noshow' | 'cancel'; a: Appointment } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [photos, setPhotos] = useState<Appointment | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  // Celular: botões em posições fixas e ações secundárias no "⋯".
  const [mobile, setMobile] = useState(() => !!window.matchMedia?.('(max-width: 639px)')?.matches);
  useEffect(() => {
    const query = window.matchMedia?.('(max-width: 639px)');
    const change = () => setMobile(!!query?.matches);
    query?.addEventListener?.('change', change);
    return () => query?.removeEventListener?.('change', change);
  }, []);

  useEffect(() => { if (p.initialDate && p.initialDate !== date) { setDate(p.initialDate); setView('day'); } }, [p.initialDate]);

  // Período visível: semanas completas no mês, 7 dias na semana, 1 no dia.
  const first = view === 'month' ? `${date.slice(0, 7)}-01` : date;
  const from = view === 'day' ? date : add(first, -day(first).getDay());
  const lastOfMonth = formatDateISO(new Date(day(date).getFullYear(), day(date).getMonth() + 1, 0, 12));
  const size = view === 'day' ? 1 : view === 'week' ? 7 : Math.ceil((day(first).getDay() + Number(lastOfMonth.slice(8))) / 7) * 7;
  const days = Array.from({ length: size }, (_, i) => add(from, i));
  const to = days[size - 1]!;

  // `p.appointments` muda após agendar/cancelar/check-in: recarrega o período.
  useEffect(() => {
    if (!p.barbershopId) return;
    const ctrl = new AbortController();
    const key = `${p.barbershopId}:${from}:${to}`;
    if (loaded.current !== key) setState('loading');
    loadAppointmentPages(p.barbershopId, { from, to }, ctrl.signal)
      .then(r => { if (r && !ctrl.signal.aborted) { setList(r.appointments); setState('ok'); loaded.current = key; } })
      .catch(() => { if (!ctrl.signal.aborted && loaded.current !== key) setState('error'); });
    return () => ctrl.abort();
  }, [p.barbershopId, from, to, p.appointments, retry]);

  // Acompanha o que muda em Atendimentos, inclusive em outro aparelho.
  useEffect(() => {
    const update = () => { if (!document.hidden) setRetry(n => n + 1); };
    const timer = window.setInterval(update, 15000);
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  const of = (d: string) => list
    .filter(a => a.date.slice(0, 10) === d && a.status !== 'cancelled' && (!staffId || a.staffId === staffId) && (!area || p.services.find(s => s.id === a.serviceId)?.area === area))
    .sort((a, b) => a.time.localeCompare(b.time));
  const shown = of(date);
  const total = days.filter(d => view !== 'month' || d.slice(0, 7) === date.slice(0, 7)).reduce((n, d) => n + of(d).length, 0);

  const select = (d: string) => { setDate(d); p.onDateChange?.(d); };
  const step = (n: number) => {
    if (view !== 'month') return select(add(date, view === 'week' ? 7 * n : n));
    const d = day(date);
    select(formatDateISO(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)));
  };
  const run = async (fn: () => unknown) => {
    setBusy(true); setError('');
    try { await fn(); setAct(null); setRetry(n => n + 1); }
    catch (e) { setError(getErrorMessage(e, 'Ação não concluída.')); }
    finally { setBusy(false); }
  };
  const title = view === 'month' ? fmt(date, { month: 'long', year: 'numeric' })
    : view === 'week' ? `${fmt(from, { day: 'numeric', month: 'short' })} a ${fmt(to, { day: 'numeric', month: 'short' })}`
    : fmt(date, { day: 'numeric', month: 'long' });
  const icon = 'flex h-11 w-11 items-center justify-center rounded-full border border-border hover:bg-selection';

  const cards = (layout: string) => (
        <ul className={layout}>
          <AnimatePresence mode="popLayout">
            {shown.map((a, i) => {
              const [label, tone] = STATUS[a.status];
              const wa = buildWhatsAppUrl(a.whatsapp ?? '');
              return (
                <motion.li key={a.id} layout={!still} initial={still ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }} exit={{ opacity: 0 }}
                  className="min-w-0 rounded-3xl border border-border bg-surface p-4">
                  <div className="flex items-start gap-3">
                    <p className="font-display text-2xl font-bold tabular-nums">{a.time}</p>
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-bold">{a.customerName}</p>
                      {a.responsibleName && <p className="text-xs text-accent">Dependente de {a.responsibleName}</p>}
                      <p className="text-sm text-text-secondary">{[a.serviceName ?? getServiceName(a.serviceId, p.services), ...(a.addons ?? []).map(x => x.name)].join(' + ')}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}>{label}</span>
                  </div>
                  <p className="mt-3 text-sm text-text-muted">
                    Com {a.staffName ?? getStaffName(a.staffId, p.staff)}
                    {a.serviceDurationMinutes ? `, ${a.serviceDurationMinutes} min` : ''}
                    {a.source === 'WHATSAPP_OWNER_BOT' ? ', marcado pelo WhatsApp' : ''}
                  </p>
                  {a.whatsapp && <p className="text-sm text-text-muted">{a.whatsapp}</p>}
                  {a.reservedProducts?.map(x => <p key={x.id} className="text-sm">{x.quantity}x {x.productName} (R$ {x.unitPrice.toFixed(2)})</p>)}
                  {mobile ? (() => {
                    const confirmed = a.status === 'confirmed';
                    const canCancel = confirmed || a.status === 'checked_in';
                    const hasPhotos = (a.referenceImagesCount ?? 0) > 0;
                    const more = confirmed || canCancel || hasPhotos;
                    const open = menuId === a.id;
                    const pick = (fn: () => void) => () => { setMenuId(null); fn(); };
                    return (
                      <div className="mt-3 flex flex-col gap-2">
                        {confirmed && <Button className="w-full" onClick={() => setAct({ type: 'checkin', a })}>Chegou</Button>}
                        <div className="flex gap-2">
                          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-border text-sm font-bold text-accent">WhatsApp</a>}
                          {confirmed && p.canReschedule && <Button variant="secondary" size="sm" className="flex-1" onClick={() => setMove(a)}>Remarcar</Button>}
                          {more && <Button variant="secondary" size="icon" className="ml-auto shrink-0" aria-label={`Mais ações de ${a.customerName}`} aria-expanded={open} onClick={() => setMenuId(open ? null : a.id)}>⋯</Button>}
                        </div>
                        {open && more && (
                          <div className="flex flex-col rounded-2xl border border-border p-1">
                            {hasPhotos && <Button variant="ghost" size="sm" onClick={pick(() => setPhotos(a))}>Fotos</Button>}
                            {confirmed && <Button variant="ghost" size="sm" onClick={pick(() => setAct({ type: 'noshow', a }))}>Faltou</Button>}
                            {canCancel && <Button variant="ghost" size="sm" className="!text-danger" onClick={pick(() => setAct({ type: 'cancel', a }))}>Cancelar</Button>}
                          </div>
                        )}
                      </div>
                    );
                  })() : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-accent">WhatsApp</a>}
                    {(a.referenceImagesCount ?? 0) > 0 && <Button variant="ghost" size="sm" onClick={() => setPhotos(a)}>Fotos</Button>}
                    {a.status === 'confirmed' && <Button size="sm" onClick={() => setAct({ type: 'checkin', a })}>Chegou</Button>}
                    {a.status === 'confirmed' && p.canReschedule && <Button variant="secondary" size="sm" onClick={() => setMove(a)}>Remarcar</Button>}
                    {a.status === 'confirmed' && <Button variant="ghost" size="sm" onClick={() => setAct({ type: 'noshow', a })}>Faltou</Button>}
                    {(a.status === 'confirmed' || a.status === 'checked_in') && <Button variant="danger" size="sm" onClick={() => setAct({ type: 'cancel', a })}>Cancelar</Button>}
                  </div>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
  );

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold first-letter:uppercase sm:text-3xl">{title}</h2>
          <p className="text-sm text-text-secondary" aria-live="polite">
            {state === 'loading' ? 'Carregando…' : `${total} agendamento${total === 1 ? '' : 's'} ${view === 'month' ? 'no mês' : view === 'week' ? 'na semana' : 'no dia'}`}
          </p>
        </div>
        <Button onClick={create}><LuPlus aria-hidden="true" /> Novo</Button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full border border-border bg-surface p-1">
          {([['month', 'Mês'], ['week', 'Semana'], ['day', 'Dia']] as const).map(([v, label]) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className="relative min-h-10 px-4 text-sm font-semibold">
              {view === v && <motion.span layoutId="agenda-view" className="absolute inset-0 rounded-full bg-accent/20" />}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        <button type="button" aria-label="Anterior" className={icon} onClick={() => step(-1)}><LuChevronLeft /></button>
        <button type="button" aria-label="Próximo" className={icon} onClick={() => step(1)}><LuChevronRight /></button>
        <button type="button" className="min-h-11 px-3 text-sm font-semibold text-accent" onClick={() => select(today)}>Hoje</button>
        {p.staff.length > 1 && p.currentUserRole !== 'EMPLOYEE' && (
          <select aria-label="Profissional" value={staffId} onChange={e => setStaffId(e.target.value)} className="min-h-11 w-full rounded-full border border-border bg-surface px-4 text-sm sm:ml-auto sm:w-auto">
            <option value="">Toda a equipe</option>
            {p.staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>

      <AreaChips services={p.services} value={area} onChange={setArea} />

      {state === 'error' && (
        <p role="alert" className="text-sm text-danger">Não foi possível carregar. <button type="button" className="font-bold underline" onClick={() => setRetry(n => n + 1)}>Tentar de novo</button></p>
      )}

      {view !== 'day' && (
        <motion.div key={from + view} initial={still ? false : { opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="rounded-3xl border border-border bg-surface p-2 sm:p-3">
          <div className="grid grid-cols-7 pb-2 text-center text-xs text-text-muted">
            {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => <span key={d}>{d}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map(d => {
              const items = of(d);
              return (
                <button key={d} type="button" onClick={() => { select(d); setOpen(true); }} aria-pressed={d === date}
                  aria-label={`${fmt(d, { day: 'numeric', month: 'long' })}, ${items.length} agendamentos`}
                  className={`flex min-w-0 flex-col items-center gap-1 rounded-xl border p-1 transition-colors sm:items-stretch sm:p-2 ${view === 'week' ? 'min-h-24 sm:min-h-48' : 'min-h-14 sm:min-h-28'} ${d === date ? 'border-accent bg-accent/10' : 'border-transparent hover:bg-selection'} ${view === 'month' && d.slice(0, 7) !== date.slice(0, 7) ? 'opacity-35' : ''}`}>
                  <span className={`flex h-6 w-6 items-center justify-center self-center rounded-full text-sm font-bold sm:self-start ${d === today ? 'bg-accent text-accent-fg' : ''}`}>{Number(d.slice(8))}</span>
                  {items.length > 0 && <span className="rounded-full bg-accent/20 px-1.5 text-xs font-bold text-accent sm:hidden">{items.length}</span>}
                  {items.slice(0, view === 'week' ? 6 : 3).map(a => (
                    <span key={a.id} className="hidden truncate rounded-md bg-accent/15 px-1.5 text-left text-xs sm:block"><b>{a.time}</b> {a.customerName}</span>
                  ))}
                  {items.length > (view === 'week' ? 6 : 3) && <span className="hidden text-xs text-text-muted sm:block">+{items.length - (view === 'week' ? 6 : 3)}</span>}
                </button>
              );
            })}
          </div>
        </motion.div>
      )}

      <section aria-label="Agendamentos do dia" className="flex flex-col gap-3">
        <h3 className="font-display text-lg font-bold first-letter:uppercase">{fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
        {state === 'ok' && shown.length === 0 && (
          <div className="rounded-3xl border border-dashed border-border p-8 text-center text-sm text-text-secondary">
            Nenhum horário marcado neste dia.
            <div className="mt-3"><ImportDataShortcut label="Importar agenda de uma planilha" /></div>
          </div>
        )}
        {cards('grid gap-3 lg:grid-cols-2')}
      </section>

      {open && !act && !move && !photos && (
        <ModalShell open title={fmt(date, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())} titleId="agenda-day" onClose={() => setOpen(false)}>
          <p className="mb-3 text-sm text-text-secondary" aria-live="polite">
            {state === 'loading' ? 'Carregando…' : shown.length ? `${shown.length} agendamento${shown.length === 1 ? '' : 's'}` : 'Nenhum horário marcado neste dia.'}
          </p>
          {cards('flex flex-col gap-3')}
          <Button className="mt-4 w-full" onClick={() => { setOpen(false); create(); }}><LuPlus aria-hidden="true" /> Novo neste dia</Button>
        </ModalShell>
      )}
      {p.quick && p.quick.modes.length > 0 && (
        <QuickEntry {...p.quick} open={adding} initialDate={date} onClose={() => setAdding(false)}
          onMoreOptions={() => { setAdding(false); setBooking(true); }} />
      )}
      {photos && (
        <ModalShell open title={photos.customerName} titleId="agenda-photos" onClose={() => setPhotos(null)}>
          <AppointmentReferenceGallery appointmentId={photos.id} canDelete={p.currentUserRole === 'OWNER' || p.currentUserRole === 'MASTER_ADMIN'} label={p.settings.referenceImages?.label ?? 'Imagens de referência'} />
        </ModalShell>
      )}
      {move && <AppointmentRescheduleDialog appointment={move} staff={p.staff} onClose={() => setMove(null)} onDone={d => { select(d); setRetry(n => n + 1); }} />}
      {(booking || p.openBookingFromShortcut) && (
        <AppointmentBookingModal services={p.services} staff={p.staff} settings={p.settings} occupancy={p.occupancy} barbershopId={p.barbershopId}
          defaultDate={date} defaultStaffId={staffId || undefined} onBook={p.onBook}
          onClose={() => { setBooking(false); if (p.openBookingFromShortcut) p.onCloseBookingShortcut?.(); }} />
      )}
      <AppointmentCancelDialog open={act?.type === 'cancel'} appointment={act?.a ?? null} barbershopId={p.barbershopId} loading={busy} error={error}
        onConfirm={reason => void run(() => p.onCancel(act!.a.id, reason))} onCancel={() => setAct(null)} />
      <ConfirmDialog open={act?.type === 'checkin' || act?.type === 'noshow'} title={act?.type === 'checkin' ? 'Check-in' : 'Não compareceu'}
        message={error || `${act?.type === 'checkin' ? 'Confirmar chegada de' : 'Marcar falta para'} ${act?.a.customerName ?? ''}?`}
        confirmLabel="Confirmar" variant="default" loading={busy}
        onConfirm={() => void run(() => (act!.type === 'checkin' ? p.onCheckIn(act!.a) : p.onNoShow(act!.a.id)))} onCancel={() => setAct(null)} />
    </div>
  );
};
