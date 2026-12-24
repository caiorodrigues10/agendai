import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';

// Capturas reais do painel, com dados de demonstração
export const PainelReal: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const parado = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const giro = useTransform(scrollYProgress, [0, 0.45], parado ? [0, 0] : [28, 0]);
  const fundo = useTransform(scrollYProgress, [0, 1], parado ? [0, 0] : [120, -120]);
  const esquerda = useTransform(scrollYProgress, [0, 1], parado ? [0, 0] : [90, -60]);
  const direita = useTransform(scrollYProgress, [0, 1], parado ? [0, 0] : [170, -110]);

  const tela = (arquivo: string, titulo: string) => (
    <figure className="overflow-hidden rounded-2xl border border-white/15 bg-neutral-950 shadow-2xl shadow-black">
      <figcaption className="flex items-center gap-1.5 border-b border-white/10 px-3 py-2 text-xs text-neutral-400">
        {['bg-red-400', 'bg-amber-300', 'bg-emerald-400'].map((c) => <span key={c} className={`h-2 w-2 rounded-full ${c}`} />)}
        <span className="ml-2">{titulo}</span>
      </figcaption>
      <img src={`/screenshots/${arquivo}-real.webp`} alt={`Painel do Agenda Já: ${titulo}`} loading="lazy" className="w-full" />
    </figure>
  );

  return (
    <section ref={ref} className="relative mt-32">
      <motion.p aria-hidden style={{ y: fundo }} className="pointer-events-none absolute inset-x-0 -top-10 text-center text-7xl font-black text-white/5 sm:text-9xl">PAINEL</motion.p>
      <h2 className="relative text-center text-3xl font-bold sm:text-5xl">O painel de verdade</h2>
      <p className="relative mt-3 text-center text-neutral-400">Telas do sistema, com dados de demonstração.</p>
      <motion.div style={{ rotateX: giro, transformPerspective: 1200 }} className="relative mx-auto mt-10 max-w-4xl">
        <div aria-hidden className="absolute -inset-8 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="relative">{tela('queue', 'Fila')}</div>
      </motion.div>
      <div className="relative mt-6 grid gap-6 md:grid-cols-2">
        <motion.div style={{ y: esquerda }}>{tela('appointments', 'Agenda')}</motion.div>
        <motion.div style={{ y: direita }} className="md:pt-16">{tela('reports', 'Relatórios')}</motion.div>
      </div>
    </section>
  );
};
