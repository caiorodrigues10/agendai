import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { trialCampaign } from '../marketing/trialCampaign';

export const Chamada: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const parado = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] });
  const sobe = useTransform(scrollYProgress, [0, 1], parado ? [0, 0] : [100, -30]);
  const desce = useTransform(scrollYProgress, [0, 1], parado ? [0, 0] : [-80, 40]);
  const escala = useTransform(scrollYProgress, [0, 1], parado ? [1, 1] : [0.85, 1]);

  return (
    <motion.section ref={ref} id="precos" style={{ scale: escala }} className="relative mt-28 scroll-mt-24 overflow-hidden rounded-[2.5rem] border border-emerald-400/30 bg-emerald-950 px-6 py-20 text-center">
      <motion.div aria-hidden style={{ y: sobe }} className="absolute -left-20 top-0 h-72 w-72 rounded-full bg-emerald-400/40 blur-3xl" />
      <motion.div aria-hidden style={{ y: desce }} className="absolute -right-20 bottom-0 h-72 w-72 rounded-full bg-teal-300/30 blur-3xl" />
      <div className="relative">
        <h2 className="text-4xl font-extrabold sm:text-6xl">Comece hoje</h2>
        <p className="mx-auto mt-4 max-w-md text-emerald-100/80">{trialCampaign.body}</p>
        <Link to="/cadastro" className="mt-8 inline-block rounded-full bg-white px-8 py-4 font-bold text-black shadow-xl shadow-emerald-400/30 transition hover:scale-105">{trialCampaign.cta} →</Link>
        <p className="mt-5"><Link to="/planos" className="text-sm font-semibold underline">Ver planos e preços</Link></p>
      </div>
    </motion.section>
  );
};
