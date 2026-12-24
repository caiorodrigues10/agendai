import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { banner } from './Vitrine';

type Categoria = readonly [string, string, string];

export const Negocios: React.FC<{ categorias: readonly Categoria[]; atual: number; escolher: (i: number) => void }> = ({ categorias, atual, escolher }) => {
  const ref = useRef<HTMLElement>(null);
  const visivel = useInView(ref, { amount: 0.3 });
  const parado = useReducedMotion();
  const [ativo, setAtivo] = useState(atual);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || parado || !visivel) return;
    const t = setInterval(() => setAtivo((v) => (v + 1) % categorias.length), 3500);
    return () => clearInterval(t);
  }, [auto, parado, visivel, categorias.length]);
  const [slug, nome, servico] = categorias[ativo];
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const faixa = useTransform(scrollYProgress, [0, 1], parado ? [0, 0] : [200, -400]);
  const sobe = useTransform(scrollYProgress, [0, 1], parado ? [0, 0] : [60, -60]);
  const giro = useTransform(scrollYProgress, [0.1, 0.45], parado ? [0, 0] : [22, 0]);

  return (
    <section ref={ref} id="produto" className="relative mt-24 scroll-mt-24">
      <motion.p aria-hidden style={{ x: faixa }} className="pointer-events-none absolute top-1/3 whitespace-nowrap text-8xl font-black uppercase text-white/5 sm:text-[10rem]">{nome}</motion.p>
      <h2 className="text-center text-3xl font-bold sm:text-5xl">Feito para o seu tipo de negócio</h2>
      <motion.div style={{ y: sobe, rotateX: giro, transformPerspective: 1100 }} className="relative mx-auto mt-8 aspect-video max-w-3xl overflow-hidden rounded-3xl border border-white/15 shadow-2xl shadow-emerald-500/20">
        <AnimatePresence initial={false}>
          <motion.img key={slug} src={banner(slug)} alt={nome} className="absolute inset-0 h-full w-full object-cover"
            initial={{ opacity: 0, scale: 1.15 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} />
        </AnimatePresence>
      </motion.div>
      <motion.p key={slug} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 text-center text-lg">
        <b>{nome}</b> <span className="text-neutral-400">· {servico}</span>
      </motion.p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {categorias.map(([s, n], i) => (
          <motion.button key={s} type="button" aria-pressed={i === ativo} whileHover={{ y: -4 }} whileTap={{ scale: 0.94 }}
            onClick={() => { setAtivo(i); setAuto(false); escolher(i); }}
            className={`rounded-full border px-4 py-2 text-sm transition ${i === ativo ? 'border-emerald-400 bg-emerald-400 font-semibold text-black' : 'border-white/15 text-neutral-400 hover:text-white'}`}>
            {n}
          </motion.button>
        ))}
      </div>
    </section>
  );
};
