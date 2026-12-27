import React, { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

const tabs = [
  { to: '/master/whatsapp', label: 'Visão geral' },
  { to: '/master/whatsapp/shops', label: 'Salões' },
  { to: '/master/whatsapp/conversations', label: 'Conversas' },
  { to: '/master/whatsapp/queues', label: 'Filas' },
  { to: '/master/whatsapp/instances', label: 'Instâncias' },
  { to: '/master/whatsapp/failures', label: 'Falhas' },
  { to: '/master/whatsapp/owner-logs', label: 'Logs assistente' },
  { to: '/master/whatsapp/outreach', label: 'Divulgação' },
];

export const WhatsAppTabs: React.FC = () => {
  const nav = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  // A aba aberta fica visível mesmo quando está no fim da faixa.
  useEffect(() => {
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [pathname]);
  return (
  <nav ref={nav} aria-label="Seções do WhatsApp" className="-mx-4 mb-4 flex snap-x gap-2 overflow-x-auto border-b border-border px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
    {tabs.map((t) => (
      <NavLink
        key={t.to}
        to={t.to}
        end={t.to === '/master/whatsapp'}
        className={({ isActive }) =>
          `inline-flex min-h-11 shrink-0 snap-start items-center whitespace-nowrap px-3 py-2 text-sm transition-colors ${isActive ? 'border-b-2 border-accent font-bold' : 'text-text-muted'}`
        }
      >
        {t.label}
      </NavLink>
    ))}
  </nav>
  );
};
