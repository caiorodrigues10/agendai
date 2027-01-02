import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  LuUsers as Users,
  LuCalendarCheck as CalendarCheck,
  LuShieldCheck as ShieldCheck,
} from 'react-icons/lu';
import { Logo } from '../../components/ui/Logo';
import { CENAS, CenasRosa } from './brandScenes';
import './painelRosa.css';

/**
 * Painel de marca do `/login` e `/cadastro` (desktop, ≥ lg).
 *
 * Sticky em `h-dvh`: enquanto o formulário da direita rola, o painel
 * permanece completo e centralizado. A cada carregamento da página mostra a
 * cena seguinte; os dados são de demonstração, sem chamada de API.
 */

export const CHAVE_CENA = 'agendaja:painel-login';

/** Cena seguinte à última vista neste navegador; sem armazenamento, sorteia. */
function proximaCena(): number {
  try {
    const salvo = window.localStorage.getItem(CHAVE_CENA);
    if (salvo === null) return 0;
    const ultima = Number(salvo);
    return Number.isInteger(ultima) && ultima >= 0 ? (ultima + 1) % CENAS.length : 0;
  } catch {
    return Math.floor(Math.random() * CENAS.length);
  }
}

/**
 * Prova social — texto genérico de propósito; ajuste aqui se quiser trocar a
 * frase, sem tocar no restante do componente.
 */
const SOCIAL_PROOF = { text: '+2.000 salões já usam o Agenda Já' } as const;

const HIGHLIGHTS = [
  { icon: CalendarCheck, label: 'Agenda inteligente' },
  { icon: Users, label: 'Fila em tempo real' },
  { icon: ShieldCheck, label: 'Dados protegidos' },
] as const;

function BackgroundDecor({ reduceMotion }: { reduceMotion: boolean | null }) {
  const drift = (duration: number, x: number[], y: number[]) =>
    reduceMotion
      ? {}
      : { animate: { x, y }, transition: { duration, repeat: Infinity, ease: 'easeInOut' as const } };

  return (
    <>
      <motion.div
        aria-hidden
        className="absolute -top-28 -left-28 w-[560px] h-[560px] rounded-full blur-[130px] pointer-events-none"
        style={{ background: 'rgba(16,185,129,0.18)' }}
        {...drift(22, [0, 60, -25, 0], [0, -35, 40, 0])}
      />
      <motion.div
        aria-hidden
        className="absolute -bottom-40 -right-24 w-[520px] h-[520px] rounded-full blur-[130px] pointer-events-none"
        style={{ background: 'rgba(52,211,153,0.10)' }}
        {...drift(26, [0, -50, 35, 0], [0, 40, -25, 0])}
      />
      {/* Vinheta + noise leve para dar corpo ao fundo escuro. */}
      <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 40%, transparent 35%, rgba(0,0,0,0.55) 100%)',
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.05] pointer-events-none mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.09] pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
        }}
      />
    </>
  );
}

const AVATAR_TONES = ['bg-accent/30 text-accent', 'bg-tertiary/30 text-tertiary', 'bg-sky-400/25 text-sky-300', 'bg-amber-400/25 text-amber-300'] as const;

function SocialProof() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex -space-x-2" aria-hidden>
        {AVATAR_TONES.map((tone, i) => (
          <div
            key={i}
            className={`w-6 h-6 rounded-full border border-black text-xs font-black flex items-center justify-center ${tone}`}
          >
            {String.fromCharCode(65 + i)}
          </div>
        ))}
      </div>
      <p className="text-xs text-neutral-400 font-medium">{SOCIAL_PROOF.text}</p>
    </div>
  );
}

function Highlights() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-neutral-400 text-xs font-medium">
      {HIGHLIGHTS.map(({ icon: Icon, label }) => (
        <span key={label} className="flex items-center gap-1.5 whitespace-nowrap">
          <Icon size={12} className="text-emerald-400" aria-hidden />
          {label}
        </span>
      ))}
    </div>
  );
}

export const BrandPanel: React.FC<{ rosa?: boolean }> = ({ rosa = false }) => {
  const reduceMotion = useReducedMotion();
  const [indice, setIndice] = useState(proximaCena);
  const { titulo, destaque, texto, Cena } = CENAS[indice]!;

  useEffect(() => {
    try {
      window.localStorage.setItem(CHAVE_CENA, String(indice));
    } catch {
      /* navegação privada: a cena passa a ser sorteada */
    }
  }, [indice]);

  return (
    <div
      data-painel={rosa ? 'rosa' : undefined}
      className="relative hidden lg:flex flex-col overflow-hidden bg-black text-white lg:sticky lg:top-0 lg:h-dvh self-start"
    >
      <BackgroundDecor reduceMotion={reduceMotion} />
      {/* Divisor sutil entre o painel e o formulário. */}
      <div
        aria-hidden
        className="absolute inset-y-0 right-0 w-px pointer-events-none bg-gradient-to-b from-transparent via-emerald-400/30 to-transparent"
      />

      <div className="relative z-10 flex h-full flex-col justify-between p-6 xl:p-10">
        <a href="/" aria-label="Ir para o início" className="w-fit">
          <Logo size="md" className="text-white" />
        </a>

        <section className="flex min-h-0 flex-1 flex-col justify-center py-3">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={indice}
              initial={reduceMotion ? false : { opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.3 }}
              className="mx-auto flex min-h-0 w-full max-w-md flex-col"
            >
              <h2 className="font-sans text-3xl xl:text-4xl font-extrabold leading-[1.08] tracking-tight">
                {titulo} <span className="text-emerald-400">{destaque}</span>
              </h2>
              <p className="mt-2 text-sm text-neutral-400">{texto}</p>
              <div className="relative mt-5 h-[17rem] min-h-0 [@media(min-height:800px)]:h-[20rem]">
                <motion.div
                  aria-hidden
                  className="absolute -inset-6 rounded-full border border-emerald-400/20 pointer-events-none"
                  animate={reduceMotion ? undefined : { scale: [1, 1.05, 1], opacity: [0.6, 1, 0.6] }}
                  transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                />
                <motion.div
                  className="relative h-full"
                  animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
                  transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <CenasRosa.Provider value={rosa}>
                    <Cena />
                  </CenasRosa.Provider>
                </motion.div>
              </div>
            </motion.div>
          </AnimatePresence>
          <div className="mt-5 flex justify-center gap-2">
            {CENAS.map((cena, i) => (
              <button
                key={cena.nome}
                type="button"
                aria-label={`Ver ${cena.nome}`}
                aria-current={i === indice}
                onClick={() => setIndice(i)}
                className={`h-1.5 rounded-full transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 ${i === indice ? 'w-7 bg-emerald-400' : 'w-1.5 bg-white/25 hover:bg-white/50'}`}
              />
            ))}
          </div>
        </section>

        <footer className="space-y-3">
          <div className="[@media(max-height:640px)]:hidden">
            <SocialProof />
          </div>
          <div className="h-px bg-gradient-to-r from-white/15 via-white/5 to-transparent" aria-hidden />
          <Highlights />
        </footer>
      </div>
    </div>
  );
};
