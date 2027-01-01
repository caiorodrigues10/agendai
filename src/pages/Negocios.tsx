import { useBeleza } from './beleza';
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { banner } from './Vitrine';
import { Janela } from './PainelDemo';

type Categoria = readonly [string, string, string];

export const Negocios: React.FC<{ categorias: readonly Categoria[]; atual: number; escolher: (i: number) => void }> = ({ categorias, atual, escolher }) => {
  const ref = useRef<HTMLElement>(null);
  const beleza = useBeleza();
  const visivel = useInView(ref, { amount: 0.3 });
  const parado = useReducedMotion();
  const [ativo, setAtivo] = useState(atual);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || parado || !visivel) return;
    const t = setInterval(() => setAtivo((v) => (v + 1) % categorias.length), 2200);
    return () => clearInterval(t);
  }, [auto, parado, visivel, categorias.length]);
  const [slug, nome, servico] = categorias[ativo];
  return (
    <section ref={ref} id="produto" className="relative mt-24 scroll-mt-24">
      <h2 className="text-center text-3xl font-bold sm:text-5xl">Seu negócio tem um jeito. O painel acompanha.</h2>
      <p className="mt-3 text-center text-neutral-400">Toque no seu ramo e veja como fica a agenda com os seus serviços.</p>
      <div className="mt-10 grid items-start gap-5 lg:grid-cols-[16rem_1fr]">
        <div role="group" aria-label="Tipos de negócio" className="flex gap-2 overflow-x-auto pb-2 lg:max-h-[36rem] lg:flex-col lg:overflow-y-auto lg:pr-2">
          {categorias.map(([s, n], i) => (
            <button key={s} type="button" aria-pressed={i === ativo} onClick={() => { setAtivo(i); setAuto(false); escolher(i); }}
              className={`min-h-11 shrink-0 rounded-xl border px-4 py-2 text-left text-sm ${i === ativo ? 'border-emerald-400 bg-emerald-400 font-semibold text-black' : 'border-white/10 text-neutral-400 hover:text-white'}`}>
              {n}
            </button>
          ))}
        </div>
        <Janela endereco={`agendaja.dev.br/${slug}`}>
          <AnimatePresence mode="wait">
            <motion.div key={slug} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
              <img src={banner(slug)} alt={nome} className="aspect-[21/9] w-full object-cover" />
              <div className="p-4 sm:p-5">
                <p className="text-lg font-bold">{nome}</p>
                <p className="text-sm text-neutral-400">Agenda de hoje</p>
                <ul className="mt-3 grid gap-2 sm:grid-cols-3">
                  {([['09:00', 'Ana', 'Confirmado'], ['10:30', beleza ? 'Carla' : 'Lucas', 'Sinal pago'], ['14:00', 'Bianca', 'Aguardando']] as const).map(([hora, cliente, status], i) => (
                    <motion.li key={hora} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.06, duration: 0.18 }} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                      <p className="text-xl font-bold">{hora}</p>
                      <p className="text-sm">{cliente}</p>
                      <p className="text-xs text-neutral-400">{servico}</p>
                      <p className="mt-2 text-xs font-semibold text-emerald-300">{status}</p>
                    </motion.li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </AnimatePresence>
        </Janela>
      </div>
    </section>
  );
};
