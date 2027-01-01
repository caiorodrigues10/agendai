import React, { useState } from 'react';
import {
  LuCalendarDays as CalendarDays,
  LuCheck as Check,
  LuCopy as Copy,
  LuExternalLink as ExternalLink,
  LuQrCode as QrCode,
  LuShare2 as Share2,
  LuStore as Store,
  LuUsers as Users,
} from 'react-icons/lu';
import { FaWhatsapp as WhatsAppIcon } from 'react-icons/fa6';
import type { OperationMode } from '../../types';
import { isFeminineSegment } from '../appearance/feminine';

interface PublicLinkPanelProps {
  barbershopId: string;
  operationMode?: OperationMode;
  shopName?: string;
  businessSegment?: string | null;
}

const qrUrl = (url: string) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(url)}&bgcolor=ffffff&color=000000`;

export const PublicLinkPanel: React.FC<PublicLinkPanelProps> = ({
  barbershopId,
  operationMode,
  shopName,
  businessSegment,
}) => {
  const [copied, setCopied] = useState<string | null>(null);
  // Celular: o QR Code começa recolhido (é para imprimir/mostrar; o essencial é copiar/abrir).
  const [qrOpen, setQrOpen] = useState<string | null>(null);
  // Salão feminino compartilha por /salao.html, que mostra a prévia com a logo rosa no WhatsApp.
  const rosa = isFeminineSegment(businessSegment);
  const baseUrl = rosa
    ? `${window.location.origin}/salao.html?salao=${barbershopId}`
    : `${window.location.origin}/queue/${barbershopId}`;
  const comAba = (aba: string) => `${baseUrl}${rosa ? '&' : '?'}tab=${aba}`;

  const allDestinations = [
    {
      id: 'profile',
      label: 'Perfil do salão',
      description: 'Serviços, horários e publicações.',
      url: comAba('profile'),
      icon: Store,
      modes: undefined,
    },
    {
      id: 'queue',
      label: 'Entrar na fila',
      description: 'Fila ao vivo do seu salão.',
      url: baseUrl,
      icon: Users,
      modes: ['HYBRID', 'QUEUE_ONLY'] as OperationMode[],
    },
    {
      id: 'appointments',
      label: 'Agendar horário',
      description: 'Agenda online para seus clientes.',
      url: comAba('appointments'),
      icon: CalendarDays,
      modes: ['HYBRID', 'APPOINTMENTS_ONLY'] as OperationMode[],
    },
  ] as const;

  const visible = allDestinations.filter(
    d => !d.modes || d.modes.includes(operationMode ?? 'HYBRID')
  );
  // O link que o dono mais manda ao cliente ganha o destaque: agendamento; sem agenda, a fila.
  const featured = visible.find(d => d.id === 'appointments') ?? visible.find(d => d.id === 'queue');
  const destinations = visible.filter(d => d.id !== featured?.id);
  const whatsappUrl = (url: string) => {
    const intro = shopName ? `Olá! Aqui é da ${shopName}.` : 'Olá!';
    const text =
      featured?.id === 'appointments'
        ? `${intro} Agende seu horário pelo link: ${url}`
        : `${intro} Entre na nossa fila pelo link: ${url}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  };
  const handleCopy = async (id: string, url: string) => {
    await navigator.clipboard.writeText(url);
    setCopied(id);
    window.setTimeout(() => setCopied(null), 2000);
  };
  const handleShare = async (id: string, label: string, url: string) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${label} — Agenda Já`,
          text: `Acesse ${label.toLowerCase()}`,
          url,
        });
        return;
      } catch {
        return;
      }
    }
    await handleCopy(id, url);
  };
  return (
    <section className="space-y-4">
      <header className="rounded-2xl border border-border bg-surface p-4 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-text-muted">
          Links públicos
        </p>
        <h3 className="mt-1 text-balance text-xl font-bold text-text-primary sm:text-2xl">
          Compartilhe o destino certo
        </h3>
        <p className="mt-1 text-balance text-sm text-text-secondary sm:text-base">
          Cada link tem um QR Code próprio, pronto para imprimir ou divulgar.
        </p>
      </header>
      {featured && (
        <article
          data-testid="featured-link"
          className="min-w-0 rounded-2xl border-2 border-accent/60 bg-surface p-4 shadow-lg sm:p-6"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-fg">
                  <featured.icon size={22} />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent">
                    Mais usado
                  </p>
                  <h4 className="text-lg font-bold text-text-primary sm:text-xl">
                    {featured.id === 'appointments' ? 'Link de agendamento' : 'Link da fila'}
                  </h4>
                  <p className="mt-1 text-sm text-text-secondary">
                    {featured.id === 'appointments'
                      ? 'Envie para o cliente escolher o serviço e marcar o horário sozinho.'
                      : 'Envie para o cliente entrar na fila ao vivo do seu salão.'}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex min-w-0 flex-col gap-2 sm:flex-row">
                <code
                  title={featured.url}
                  className="flex min-h-12 min-w-0 flex-1 items-center rounded-xl border border-border bg-bg px-3 font-mono text-xs text-text-secondary sm:text-sm"
                >
                  <span className="truncate">{featured.url}</span>
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy(featured.id, featured.url)}
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-bold text-accent-fg"
                >
                  {copied === featured.id ? (
                    <Check size={16} className="shrink-0" />
                  ) : (
                    <Copy size={16} className="shrink-0" />
                  )}
                  {copied === featured.id ? 'Link copiado' : 'Copiar link'}
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <a
                  href={whatsappUrl(featured.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="order-first col-span-2 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-bold text-[#06210f] sm:order-none sm:col-span-1"
                >
                  <WhatsAppIcon size={18} className="shrink-0" aria-hidden="true" />
                  Enviar no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => void handleShare(featured.id, featured.label, featured.url)}
                  className="inline-flex h-12 min-w-0 items-center justify-center gap-2 rounded-xl border border-border bg-bg px-3 text-sm font-bold text-text-primary"
                >
                  <Share2 size={16} className="shrink-0" />
                  <span className="truncate">Compartilhar</span>
                </button>
                <a
                  href={featured.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 min-w-0 items-center justify-center gap-2 rounded-xl border border-border bg-bg px-3 text-sm font-bold text-text-primary"
                >
                  <ExternalLink size={16} className="shrink-0" />
                  <span className="truncate">Abrir página</span>
                </a>
              </div>
            </div>
            <div className="sm:w-[200px] sm:shrink-0">
              <button
                type="button"
                onClick={() => setQrOpen(prev => (prev === featured.id ? null : featured.id))}
                aria-expanded={qrOpen === featured.id}
                aria-controls={`qr-${featured.id}`}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-bg px-3 text-sm font-semibold text-text-secondary sm:hidden"
              >
                <QrCode size={16} aria-hidden="true" />
                {qrOpen === featured.id ? 'Ocultar QR Code' : 'Mostrar QR Code'}
              </button>
              <div
                id={`qr-${featured.id}`}
                className={`${qrOpen === featured.id ? 'block' : 'hidden'} sm:block`}
              >
                <div className="mx-auto mt-4 aspect-square w-full max-w-[200px] rounded-2xl border border-border bg-white p-3 sm:mt-0">
                  <img
                    src={qrUrl(featured.url)}
                    alt={`QR Code para ${featured.label}`}
                    loading="lazy"
                    className="h-auto w-full rounded-lg"
                  />
                </div>
                <p className="mt-2 flex items-center justify-center gap-1 text-xs text-text-muted">
                  <QrCode size={12} className="shrink-0" aria-hidden="true" /> QR Code preto e
                  branco
                </p>
              </div>
            </div>
          </div>
        </article>
      )}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-2">
        {destinations.map(item => {
          const Icon = item.icon;
          const isCopied = copied === item.id;
          return (
            <article
              key={item.id}
              className="flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-4 shadow-lg"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text-secondary">
                  <Icon size={19} />
                </span>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-text-primary">{item.label}</h4>
                  <p className="mt-1 line-clamp-2 text-xs text-text-secondary">
                    {item.description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQrOpen(prev => (prev === item.id ? null : item.id))}
                aria-expanded={qrOpen === item.id}
                aria-controls={`qr-${item.id}`}
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-bg px-3 text-sm font-semibold text-text-secondary sm:hidden"
              >
                <QrCode size={16} aria-hidden="true" />
                {qrOpen === item.id ? 'Ocultar QR Code' : 'Mostrar QR Code'}
              </button>
              <div
                id={`qr-${item.id}`}
                className={`${qrOpen === item.id ? 'block' : 'hidden'} sm:block`}
              >
                {/* QR exige fundo branco (contraste do código) — a borda separa do card no tema escuro. */}
                <div className="mx-auto mt-4 aspect-square w-full max-w-[240px] rounded-2xl border border-border bg-white p-3">
                  <img
                    src={qrUrl(item.url)}
                    alt={`QR Code para ${item.label}`}
                    loading="lazy"
                    className="h-auto w-full rounded-lg"
                  />
                </div>
                <p className="mt-2 flex items-center justify-center gap-1 text-xs text-text-muted">
                  <QrCode size={12} className="shrink-0" aria-hidden="true" /> QR Code preto e
                  branco
                </p>
              </div>
              <code
                title={item.url}
                className="mt-3 flex min-h-11 w-full min-w-0 items-center rounded-xl border border-border bg-bg px-3 font-mono text-xs text-text-secondary sm:text-sm"
              >
                <span className="truncate">{item.url}</span>
              </code>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => void handleCopy(item.id, item.url)}
                  className="inline-flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-bg px-2 text-sm font-bold text-text-primary sm:text-xs"
                >
                  {isCopied ? (
                    <Check size={14} className="shrink-0 text-success" />
                  ) : (
                    <Copy size={14} className="shrink-0" />
                  )}
                  <span className="truncate">{isCopied ? 'Copiado' : 'Copiar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare(item.id, item.label, item.url)}
                  className="inline-flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-bg px-2 text-sm font-bold text-text-primary sm:text-xs"
                >
                  <Share2 size={14} className="shrink-0" />
                  <span className="truncate">Compartilhar</span>
                </button>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="order-first col-span-2 inline-flex h-12 min-w-0 items-center justify-center gap-2 rounded-xl bg-accent px-3 text-sm font-bold text-accent-fg sm:order-none sm:col-span-1 sm:h-11 sm:gap-1 sm:px-2 sm:text-xs"
                >
                  <ExternalLink size={14} className="shrink-0" />
                  <span className="truncate">Abrir</span>
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
