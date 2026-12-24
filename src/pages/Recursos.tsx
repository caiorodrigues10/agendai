import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';

type Recurso = { nome: string; texto: string; linhas: [string, string][] };
const icones = ['🚶', '📅', '💬', '💰', '⭐', '🏷️'];

export const Recursos: React.FC<{ recursos: Recurso[] }> = ({ recursos }) => {
  const ref = useRef<HTMLElement>(null);
  const parado = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const meio = useTransform(scrollYProgress, [0, 1], parado ? [0, 0] : [50, -50]);
  // a luz segue o mouse dentro de cada cartão
  const luz = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--x', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--y', `${e.clientY - r.top}px`);
  };

  return (
    <section ref={ref} id="recursos" className="mt-32 scroll-mt-24">
      <h2 className="text-center text-3xl font-bold sm:text-5xl">Cada função, em um exemplo</h2>
      <div className="mt-16 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {recursos.map((r, i) => (
          <motion.div key={r.nome} style={{ y: i % 3 === 1 ? meio : 0 }}>
            <motion.article onPointerMove={luz} initial={{ opacity: 0, y: 60, scale: 0.92 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, amount: 0.3 }}
              whileHover={{ y: -8 }} transition={{ type: 'spring', stiffness: 160, damping: 20 }}
              className="group relative h-full overflow-hidden rounded-3xl border border-white/10 bg-neutral-950 p-5">
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(300px_circle_at_var(--x,50%)_var(--y,0%),rgba(52,211,153,0.18),transparent_70%)] opacity-60 transition group-hover:opacity-100" />
              <div className="relative">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-400/15 text-2xl">{icones[i]}</span>
                <h3 className="mt-4 text-lg font-bold">{r.nome}</h3>
                <p className="mt-1 text-sm text-neutral-400">{r.texto}</p>
                <ul className="mt-4 space-y-2">
                  {r.linhas.map(([a, b], j) => (
                    <motion.li key={a + b} initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.3 + j * 0.2 }}
                      className="flex justify-between gap-3 rounded-xl bg-white/5 px-3 py-2 text-xs">
                      <span>{a}</span><span className="text-right text-emerald-300">{b}</span>
                    </motion.li>
                  ))}
                </ul>
              </div>
            </motion.article>
          </motion.div>
        ))}
      </div>
      <p className="mt-14 text-center text-xs text-neutral-500">Dados de demonstração.</p>
    </section>
  );
};
