/** Barra de abas do painel no celular: atalhos principais + menu completo. */
import React, { useSyncExternalStore } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LuLayoutGrid } from 'react-icons/lu';

export interface TabItem {
  to: string;
  icon: React.ComponentType<{ size?: number }>;
  label: string;
}

const SHORTCUTS = ['/master/overview', '/master/tickets', '/master/accounts', '/master/whatsapp'];
const SHORT_LABELS: Record<string, string> = { '/master/overview': 'Início', '/master/tickets': 'Chamados' };
const QUERY = '(max-width: 767px)';

const subscribe = (onChange: () => void) => {
  const media = window.matchMedia?.(QUERY);
  media?.addEventListener?.('change', onChange);
  return () => media?.removeEventListener?.('change', onChange);
};
const isPhone = () => window.matchMedia?.(QUERY).matches ?? false;

export function AdminTabBar({ items, menuOpen, onMenu }: { items: TabItem[]; menuOpen: boolean; onMenu: () => void }) {
  const phone = useSyncExternalStore(subscribe, isPhone, () => false);
  const { pathname } = useLocation();
  if (!phone) return null;

  // Atalhos que o perfil pode ver, completados com as próximas telas do menu.
  const preferred = items.filter((item) => SHORTCUTS.includes(item.to));
  const tabs = [...preferred, ...items.filter((item) => !preferred.includes(item))].slice(0, 4);
  const found = tabs.findIndex((tab) => pathname.startsWith(tab.to));
  const index = menuOpen || found < 0 ? tabs.length : found;
  const itemClass = (on: boolean) =>
    `relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 text-[11px] leading-none font-medium transition-colors ${on ? 'text-accent' : 'text-text-muted'}`;
  const iconClass = (on: boolean) =>
    `flex h-7 items-center transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${on ? '-translate-y-0.5 scale-110' : ''}`;

  return (
    <nav aria-label="Atalhos do painel" className="admin-tabbar shrink-0 border-t border-border bg-surface px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
      <div className="relative grid" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 p-0.5 transition-transform duration-300 ease-[cubic-bezier(0.34,1.3,0.64,1)]"
          style={{ width: `${100 / (tabs.length + 1)}%`, transform: `translateX(${index * 100}%)` }}
        >
          <span className="block h-full rounded-2xl bg-accent/12" />
        </span>
        {tabs.map(({ to, icon: Icon, label }, i) => (
          <NavLink key={to} to={to} className={itemClass(i === index)}>
            <span className={iconClass(i === index)}><Icon size={21} /></span>
            <span className="max-w-full truncate">{SHORT_LABELS[to] ?? label}</span>
          </NavLink>
        ))}
        <button type="button" aria-expanded={menuOpen} onClick={onMenu} className={itemClass(index === tabs.length)}>
          <span className={iconClass(index === tabs.length)}><LuLayoutGrid size={21} /></span>
          <span>Menu</span>
        </button>
      </div>
    </nav>
  );
}
