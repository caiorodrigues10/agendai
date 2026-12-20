import React, { useEffect, useRef, useState } from 'react';
import {
  LuCheck as Check,
  LuCopy as Copy,
  LuMapPin as MapPin,
  LuMessageCircle as Message,
  LuNavigation as Navigation,
} from 'react-icons/lu';
import { buildWhatsAppUrl } from '../../utils/whatsappUtils';

export interface BookingLocationProps {
  shopName: string;
  address?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  /** Telefone do salão (WhatsApp) — habilita "Falar com o salão". */
  shopWhatsapp?: string;
}

const hasCoords = (lat?: number, lng?: number): lat is number =>
  typeof lat === 'number' &&
  Number.isFinite(lat) &&
  typeof lng === 'number' &&
  Number.isFinite(lng);

const TILE = 256;
const ZOOM = 16;

/** Coordenada → tile (slippy map) do OpenStreetMap, com a fração dentro do tile. */
const toTile = (lat: number, lng: number, zoom: number) => {
  const n = 2 ** zoom;
  const rad = (lat * Math.PI) / 180;
  const x = ((lng + 180) / 360) * n;
  const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  return { tx: Math.floor(x), ty: Math.floor(y), fx: x - Math.floor(x), fy: y - Math.floor(y) };
};

const DESKTOP_QUERY = '(min-width: 768px)';

/** true em telas largas (desktop). Sem matchMedia (SSR/testes) assume mobile. */
const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(DESKTOP_QUERY).matches
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isDesktop;
};

/**
 * Desktop: mapa interativo do Google Maps (iframe de embed, sem chave de API).
 * Preenche 100% do quadro com `absolute inset-0`.
 */
const GoogleMapEmbed: React.FC<{ shopName: string; place: string }> = ({ shopName, place }) => (
  <div className="relative h-64 w-full overflow-hidden bg-surface-2">
    <iframe
      title={`Mapa de ${shopName}`}
      src={`https://maps.google.com/maps?q=${encodeURIComponent(place)}&z=16&output=embed`}
      className="absolute inset-0 h-full w-full border-0"
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
    />
  </div>
);

/**
 * Mapa estático sem iframe: 3x3 imagens do OpenStreetMap centradas no salão, com pin por
 * cima. Preenche sempre 100% do quadro (o iframe do Google não se ajustava ao tamanho).
 * Sem coordenadas, mostra um painel com o pin. Todo o quadro abre o Google Maps.
 */
const StaticMap: React.FC<{
  shopName: string;
  lat?: number;
  lng?: number;
  href: string;
}> = ({ shopName, lat, lng, href }) => {
  const tiles = hasCoords(lat, lng) && typeof lng === 'number' ? toTile(lat, lng, ZOOM) : null;
  return (
    <div className="relative h-48 w-full overflow-hidden bg-surface-2">
      {tiles &&
        [-1, 0, 1].flatMap(dy =>
          [-1, 0, 1].map(dx => (
            <img
              key={`${dx}:${dy}`}
              src={`https://tile.openstreetmap.org/${ZOOM}/${tiles.tx + dx}/${tiles.ty + dy}.png`}
              alt=""
              width={TILE}
              height={TILE}
              draggable={false}
              referrerPolicy="origin"
              className="absolute max-w-none select-none"
              style={{
                // Sem wrapper/transform: cada tile é posicionado direto a partir do centro.
                left: `calc(50% + ${(dx - tiles.fx) * TILE}px)`,
                top: `calc(50% + ${(dy - tiles.fy) * TILE}px)`,
              }}
            />
          ))
        )}

      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Abrir ${shopName} no Google Maps`}
        className="absolute inset-0 flex items-center justify-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
      >
        <span className="-mt-7 flex flex-col items-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#D93025] text-white shadow-lg ring-4 ring-white">
            <MapPin size={20} aria-hidden="true" />
          </span>
          <span className="-mt-1 h-3 w-3 rotate-45 bg-[#D93025]" aria-hidden="true" />
        </span>
        <span className="absolute left-3 top-3 rounded-full bg-black/75 px-3 py-1.5 text-xs font-semibold text-white">
          Abrir no Google Maps
        </span>
      </a>

      {tiles && (
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-0 right-0 bg-white/80 px-1.5 py-0.5 text-[10px] text-black/70"
        >
          © OpenStreetMap
        </a>
      )}
    </div>
  );
};

/**
 * "Como chegar": mapa (Google Maps no desktop, OpenStreetMap estático no mobile) + rota (Google Maps/Waze), copiar endereço
 * e contato. Usa as coordenadas do salão quando existem; senão, o endereço em texto.
 * Sem coordenadas nem endereço, não renderiza nada.
 */
export const BookingLocation: React.FC<BookingLocationProps> = ({
  shopName,
  address,
  city,
  latitude,
  longitude,
  shopWhatsapp,
}) => {
  const [copied, setCopied] = useState(false);
  const isDesktop = useIsDesktop();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const fullAddress = [address, city].filter(Boolean).join(', ');
  const coords = hasCoords(latitude, longitude) ? `${latitude},${longitude}` : null;
  const place = coords ?? fullAddress;
  if (!place) return null;

  const routeHref = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`;
  const wazeHref = coords
    ? `https://waze.com/ul?ll=${encodeURIComponent(coords)}&navigate=yes`
    : `https://waze.com/ul?q=${encodeURIComponent(fullAddress)}&navigate=yes`;
  const whatsappHref = shopWhatsapp ? buildWhatsAppUrl(shopWhatsapp) : null;

  const copyAddress = async () => {
    const text = [shopName, fullAddress].filter(Boolean).join(' - ');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2200);
    } catch {
      /* clipboard indisponível (http/permissão): o endereço continua visível na tela */
    }
  };

  const btn =
    'bc-btn flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

  return (
    <section
      className="overflow-hidden rounded-3xl border border-border bg-surface"
      aria-labelledby="booking-location-title"
    >
      {isDesktop ? (
        <GoogleMapEmbed shopName={shopName} place={place} />
      ) : (
        <StaticMap shopName={shopName} lat={latitude} lng={longitude} href={routeHref} />
      )}

      <div className="space-y-4 p-5">
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text-secondary"
            aria-hidden="true"
          >
            <MapPin size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="booking-location-title" className="text-sm font-bold text-text-primary">
              Como chegar
            </h2>
            <p className="mt-0.5 text-sm text-text-primary">{shopName}</p>
            {fullAddress && (
              <p className="mt-0.5 text-xs leading-relaxed text-text-muted">{fullAddress}</p>
            )}
          </div>
          {fullAddress && (
            <button
              type="button"
              onClick={copyAddress}
              className="bc-btn flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border-strong px-2.5 text-xs font-semibold text-text-secondary hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {copied ? <Check size={14} className="text-success" /> : <Copy size={14} />}
              <span aria-live="polite">{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={routeHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`${btn} border border-accent-active-border bg-accent-active-bg text-accent-active-fg hover:bg-accent-action-hover`}
          >
            <Navigation size={16} aria-hidden="true" />
            Traçar rota
          </a>
          <a
            href={wazeHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`${btn} border border-border-strong bg-surface text-text-primary hover:bg-surface-2`}
          >
            <Navigation size={16} className="text-text-secondary" aria-hidden="true" />
            Abrir no Waze
          </a>
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btn} col-span-2 border border-border-strong bg-surface text-text-primary hover:bg-surface-2`}
            >
              <Message size={16} className="text-success" aria-hidden="true" />
              Falar com o salão
            </a>
          )}
        </div>
      </div>
    </section>
  );
};
