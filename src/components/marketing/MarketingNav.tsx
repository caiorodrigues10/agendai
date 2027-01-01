import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { LuMenu as Menu, LuX as X } from 'react-icons/lu';
import { Logo } from '../ui/Logo';
import { useAuth } from '../../contexts/AuthContext';
import { staffHomePath } from '../../utils/subscriptionPaywall';

/** Âncoras da landing (`/#id`). */
const sectionLinks = [
  { id: 'recursos', label: 'Recursos' },
  { id: 'instalar', label: 'Aplicativo' },
  { id: 'precos', label: 'Preços' },
] as const;

/** Páginas de marketing. */
const pageLinks = [
  { to: '/funcionalidades', label: 'Funcionalidades' },
  { to: '/planos', label: 'Planos' },
  { to: '/sobre', label: 'Sobre' },
  { to: '/contato', label: 'Contato' },
] as const;

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return true;
}

/**
 * Nav compartilhada entre a landing e as páginas de marketing.
 * Seções usam scroll na home; páginas usam rotas normais.
 */
export const MarketingNav: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const goPanel = () => {
    setMobileOpen(false);
    navigate(user ? staffHomePath(user.role) : '/login');
  };

  const goStart = () => {
    setMobileOpen(false);
    navigate(user ? staffHomePath(user.role) : '/cadastro');
  };

  const goToSection = (id: string) => {
    setMobileOpen(false);
    if (location.pathname === '/' || location.pathname === '/beleza') {
      scrollToSection(id);
      if (location.hash !== `#${id}`) {
        window.history.pushState(null, '', `${location.pathname}#${id}`);
      }
      return;
    }
    navigate(`/#${id}`);
  };

  return (
    <nav className="fixed top-0 z-50 w-full border-b border-white/5 bg-black/50 px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur-2xl sm:px-8 xl:px-12">
      <div className="mx-auto flex max-w-400 items-center justify-between gap-4">
        <Link
          to="/"
          className="flex min-h-11 shrink-0 items-center gap-3 cursor-pointer group lg:min-h-0"
          onClick={() => setMobileOpen(false)}
        >
          <Logo size="md" className="text-white" />
        </Link>

        <div className="hidden items-center gap-6 lg:flex xl:gap-8">
          {sectionLinks.map(link => (
            <button
              key={link.id}
              type="button"
              onClick={() => goToSection(link.id)}
              className="relative cursor-pointer text-2xs font-bold uppercase tracking-widest text-neutral-400 transition-colors hover:text-white"
            >
              {link.label}
            </button>
          ))}
          <span className="h-3 w-px bg-white/10" aria-hidden />
          {pageLinks.map(link => (
            <Link
              key={link.to}
              to={link.to}
              className="text-2xs font-bold uppercase tracking-widest text-neutral-400 transition-colors hover:text-white"
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          {user ? (
            <button
              type="button"
              onClick={goPanel}
              className="hidden rounded-full bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-tighter text-black shadow-[0_0_20px_rgba(255,255,255,0.2)] transition-all hover:scale-105 hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] sm:flex sm:min-h-11 sm:items-center sm:justify-center lg:min-h-0"
            >
              Ir para o painel
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={goPanel}
                className="hidden px-0.5 text-xs font-bold uppercase tracking-tighter text-white/90 transition-colors hover:text-white md:flex md:min-h-11 md:items-center lg:min-h-0 lg:px-0"
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={goStart}
                className="hidden rounded-full bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-tighter text-black shadow-[0_0_20px_rgba(255,255,255,0.2)] transition-all hover:scale-105 hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] sm:flex sm:min-h-11 sm:items-center sm:justify-center lg:min-h-0"
              >
                Criar conta
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen(v => !v)}
            className="-mr-2 flex min-h-11 min-w-11 items-center justify-center rounded-xl text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 lg:hidden"
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={24} className="w-5 h-5" /> : <Menu size={24} className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="mx-auto mt-4 flex max-h-[calc(100dvh-4.25rem)] max-w-400 flex-col gap-0.5 overflow-y-auto overscroll-contain border-t border-white/5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-4 text-sm font-bold uppercase tracking-widest text-neutral-300 lg:hidden">
          {sectionLinks.map(link => (
            <button
              key={link.id}
              type="button"
              onClick={() => goToSection(link.id)}
              className="flex min-h-11 items-center py-3 text-left transition-colors hover:text-white lg:min-h-0"
            >
              {link.label}
            </button>
          ))}
          <div className="my-2 h-px bg-white/8" />
          {pageLinks.map(link => (
            <Link
              key={link.to}
              to={link.to}
              onClick={() => setMobileOpen(false)}
              className="flex min-h-11 items-center py-3 transition-colors hover:text-white lg:min-h-0"
            >
              {link.label}
            </Link>
          ))}
          {user ? (
            <button
              type="button"
              onClick={goPanel}
              className="mt-2 rounded-full bg-white px-5 py-3 text-xs font-bold uppercase tracking-tighter text-black"
            >
              Ir para o painel
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={goPanel}
                className="mt-2 rounded-full border border-white/30 bg-white/5 py-3 text-center text-xs font-bold uppercase tracking-tighter text-white transition-colors hover:border-white/50 hover:bg-white/10"
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={goStart}
                className="mt-2 rounded-full bg-white px-5 py-3 text-xs font-bold uppercase tracking-tighter text-black"
              >
                Criar conta grátis
              </button>
            </>
          )}
        </div>
      )}
    </nav>
  );
};
