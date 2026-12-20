import React, { useEffect, useMemo, useRef } from 'react';
import {
  LuCalendarPlus as CalendarPlus,
  LuClock as Clock,
  LuDownload as Download,
  LuMapPin as MapPin,
  LuPackage as Package,
  LuSettings2 as Manage,
  LuSparkles as Sparkles,
  LuUser as User,
} from 'react-icons/lu';
import { BookingLocation } from './BookingLocation';
import './BookingConfirmation.css';

export interface BookingConfirmationProduct {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface BookingConfirmationProps {
  /** Data civil do atendimento (YYYY-MM-DD). */
  date: string;
  /** Horário (HH:MM). */
  time: string;
  customerName?: string;
  serviceName: string;
  durationMinutes?: number | null;
  /** `null` oculta o preço (segmentos com publicidade restrita). */
  price?: number | null;
  /** `null` = "qualquer profissional". */
  staffName?: string | null;
  shopName: string;
  address?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  shopWhatsapp?: string;
  products?: BookingConfirmationProduct[];
  googleCalendarHref: string;
  onDownloadCalendar: () => void;
  manageHref?: string | null;
  onNewBooking: () => void;
}

const formatCurrency = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const formatDuration = (minutes: number) => {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
};

/** Partículas determinísticas (sem Math.random): mesma rajada em todo render/teste. */
const PARTICLE_COLORS = [
  'var(--shop-success, var(--ag-success))',
  'var(--shop-warning, var(--ag-warning))',
  'var(--shop-support, var(--ag-support))',
  'var(--shop-tertiary, var(--ag-tertiary))',
];

const PARTICLES = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * Math.PI * 2 + (i % 2 ? 0.18 : -0.12);
  const distance = 62 + ((i * 37) % 38);
  return {
    dx: Math.round(Math.cos(angle) * distance),
    dy: Math.round(Math.sin(angle) * distance),
    rotation: (i * 73) % 360,
    size: 6 + ((i * 5) % 6),
    delay: 0.75 + (i % 4) * 0.04,
    color: PARTICLE_COLORS[i % PARTICLE_COLORS.length],
    round: i % 3 === 0,
  };
});

const delay = (seconds: number) => ({ '--d': `${seconds}s` }) as React.CSSProperties;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export const BookingConfirmation: React.FC<BookingConfirmationProps> = ({
  date,
  time,
  customerName,
  serviceName,
  durationMinutes,
  price,
  staffName,
  shopName,
  address,
  city,
  latitude,
  longitude,
  shopWhatsapp,
  products = [],
  googleCalendarHref,
  onDownloadCalendar,
  manageHref,
  onNewBooking,
}) => {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // A tela aparece depois de um formulário longo: leva o foco (leitores de tela) e a
  // visão do cliente para o topo da confirmação.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView?.({ block: 'center' });
  }, []);

  const when = useMemo(() => {
    const d = new Date(`${date}T12:00:00`);
    return {
      weekday: capitalize(d.toLocaleDateString('pt-BR', { weekday: 'long' })),
      day: d.toLocaleDateString('pt-BR', { day: '2-digit' }),
      month: d.toLocaleDateString('pt-BR', { month: 'long' }),
      year: d.getFullYear(),
      full: d.toLocaleDateString('pt-BR'),
    };
  }, [date]);

  const firstName = customerName?.trim().split(/\s+/)[0];
  const productsTotal = products.reduce((sum, p) => sum + p.unitPrice * p.quantity, 0);
  const meta = [
    durationMinutes ? formatDuration(durationMinutes) : null,
    typeof price === 'number' ? formatCurrency(price) : null,
  ].filter(Boolean);

  return (
    <section
      className="relative mx-auto w-full max-w-[26rem] pb-2 pt-10"
      aria-labelledby="booking-confirmed-title"
      data-testid="booking-confirmation"
    >
      <Seal />

      {/* Título */}
      <header className="bc-rise mt-7 text-center" style={delay(0.55)}>
        <h1
          id="booking-confirmed-title"
          ref={headingRef}
          tabIndex={-1}
          // Inline: a regra global de foco (base.css) não-estratificada vence classes do Tailwind.
          style={{ outline: 'none' }}
          className="font-display text-[1.75rem] font-bold leading-tight tracking-tight text-text-primary"
        >
          Agendamento Confirmado!
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          {firstName ? `Te esperamos, ${firstName}.` : 'Te esperamos.'}
          <span className="sr-only">
            {' '}
            Dia {when.full} às {time}.
          </span>
        </p>
      </header>

      {/* Ingresso */}
      <div className="bc-rise mt-8" style={delay(0.7)}>
        <div className="bc-ticket-top relative px-6 pb-7 pt-7">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-text-secondary">{when.weekday}</p>
              <p className="mt-0.5 text-xs text-text-muted">{when.year}</p>
            </div>
            <div
              className="flex shrink-0 items-center gap-1.5 rounded-xl border border-border-strong bg-surface-2 px-3 py-2"
              aria-hidden="true"
            >
              <Clock size={16} className="text-text-secondary" />
              <span className="font-sans text-lg font-bold leading-none tabular-nums text-text-primary">
                {time}
              </span>
            </div>
          </div>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-2 whitespace-nowrap">
            <span className="font-display text-[2rem] font-bold leading-none tracking-tight text-text-primary">
              {when.day}
            </span>
            <span className="text-base font-semibold text-text-primary">de {when.month}</span>
          </p>
        </div>

        <div className="bc-ticket-bottom px-6 pb-6 pt-7">
          <dl className="space-y-5">
            <DetailRow icon={<Sparkles size={18} />} label="Serviço">
              <span className="block text-sm font-semibold text-text-primary">{serviceName}</span>
              {meta.length > 0 && (
                <span className="mt-0.5 block text-xs text-text-muted">{meta.join(' · ')}</span>
              )}
            </DetailRow>

            <DetailRow icon={<User size={18} />} label="Profissional">
              <span className="block text-sm font-semibold text-text-primary">
                {staffName ?? 'Primeiro profissional disponível'}
              </span>
            </DetailRow>

            {(address || shopName) && (
              <DetailRow icon={<MapPin size={18} />} label="Local">
                <span className="block text-sm font-semibold text-text-primary">{shopName}</span>
                {address && (
                  <span className="mt-0.5 block text-xs leading-relaxed text-text-muted">
                    {address}
                  </span>
                )}
              </DetailRow>
            )}

            {products.length > 0 && (
              <DetailRow icon={<Package size={18} />} label="Produtos reservados">
                <ul className="space-y-1">
                  {products.map(item => (
                    <li
                      key={item.id}
                      className="flex items-baseline justify-between gap-3 text-sm text-text-primary"
                    >
                      <span className="min-w-0 font-medium">{item.name}</span>
                      <span className="shrink-0 text-xs text-text-secondary">
                        {item.quantity}x {formatCurrency(item.unitPrice)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-text-muted">
                  Total {formatCurrency(productsTotal)}. O pagamento é feito direto no salão.
                </p>
              </DetailRow>
            )}
          </dl>
        </div>
      </div>

      {/* Como chegar */}
      <div className="bc-rise mt-6" style={delay(0.85)}>
        <BookingLocation
          shopName={shopName}
          address={address}
          city={city}
          latitude={latitude}
          longitude={longitude}
          shopWhatsapp={shopWhatsapp}
        />
      </div>

      <ConfirmationActions
        googleCalendarHref={googleCalendarHref}
        onDownloadCalendar={onDownloadCalendar}
        manageHref={manageHref}
        onNewBooking={onNewBooking}
      />
    </section>
  );
};

const Seal: React.FC = () => (
  <div className="bc-seal" aria-hidden="true">
    <span className="bc-seal-glow" />
    <span className="bc-seal-pulse" />
    <svg className="bc-seal-svg" viewBox="0 0 100 100">
      <circle className="bc-seal-disc" cx="50" cy="50" r="46" />
      <circle className="bc-seal-ring" cx="50" cy="50" r="46" />
      <path className="bc-seal-check" d="M31 52 L44 65 L70 37" />
    </svg>
    <div className="bc-burst">
      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className="bc-particle"
          data-round={p.round}
          style={
            {
              '--dx': `${p.dx}px`,
              '--dy': `${p.dy}px`,
              '--r': `${p.rotation}deg`,
              '--s': `${p.size}px`,
              '--d': `${p.delay}s`,
              '--c': p.color,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  </div>
);

const ConfirmationActions: React.FC<
  Pick<
    BookingConfirmationProps,
    'googleCalendarHref' | 'onDownloadCalendar' | 'manageHref' | 'onNewBooking'
  >
> = ({ googleCalendarHref, onDownloadCalendar, manageHref, onNewBooking }) => (
  <div className="bc-rise mt-6 space-y-3" style={delay(1)}>
    <a
      href={googleCalendarHref}
      target="_blank"
      rel="noopener noreferrer"
      className="bc-btn flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-accent-active-border bg-accent-active-bg px-4 text-sm font-bold text-accent-active-fg hover:bg-accent-action-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <CalendarPlus size={18} aria-hidden="true" />
      Adicionar ao Google Agenda
    </a>

    <button
      type="button"
      onClick={onDownloadCalendar}
      className="bc-btn flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-border-strong bg-surface px-4 text-sm font-semibold text-text-primary hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <Download size={18} className="text-text-secondary" aria-hidden="true" />
      Adicionar ao calendário
    </button>

    {manageHref && (
      <a
        href={manageHref}
        className="bc-btn flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-border-strong bg-surface px-4 text-sm font-semibold text-text-primary hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <Manage size={18} aria-hidden="true" />
        Remarcar ou cancelar
      </a>
    )}

    <button
      type="button"
      onClick={onNewBooking}
      className="mx-auto mt-2 block min-h-11 px-4 text-sm font-semibold text-text-secondary underline-offset-4 hover:text-text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      Fazer novo agendamento
    </button>
  </div>
);

const DetailRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}> = ({ icon, label, children }) => (
  <div className="flex items-start gap-3.5">
    <span
      className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text-secondary"
      aria-hidden="true"
    >
      {icon}
    </span>
    <div className="min-w-0 flex-1">
      <dt className="sr-only">{label}</dt>
      <dd>{children}</dd>
    </div>
  </div>
);
