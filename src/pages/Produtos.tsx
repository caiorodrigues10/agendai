import { useBeleza } from './beleza';
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { catalogo } from './catalogo';
import { ReservaDemo } from './ReservaDemo';

export const Produtos: React.FC = () => {
  const beleza = useBeleza();
  const itens = beleza ? catalogo.filter(([n]) => ['Manicure', 'Cílios', 'Maquiagem'].includes(n)) : catalogo;
  const [aba, setAba] = useState(0);
  const vitrine = useRef<HTMLDivElement>(null);
  const abas = useRef<HTMLDivElement>(null);
  const visivel = useInView(vitrine, { amount: 0.3 });
  const parado = useReducedMotion();

  // Passa sozinho pelas categorias; um clique reinicia a contagem.
  useEffect(() => {
    if (parado || !visivel) return;
    const t = window.setTimeout(() => setAba(v => (v + 1) % itens.length), 2000);
    return () => window.clearTimeout(t);
  }, [aba, visivel, parado, itens.length]);

  // No celular, mantém a categoria ativa à vista sem rolar a página.
  useEffect(() => {
    const lista = abas.current;
    const ativa = lista?.children[aba] as HTMLElement | undefined;
    if (lista && ativa) lista.scrollTo?.({ left: ativa.offsetLeft - lista.offsetLeft - 16, behavior: 'smooth' });
  }, [aba]);
  return (
    <section className="mt-32">
      <h2 className="text-3xl font-bold">{beleza ? 'A unha fica pronta, a venda continua' : 'O corte acaba, a venda continua'}</h2>
      <p className="mt-2 text-neutral-400">O cliente reserva o produto pela sua página e retira no balcão.</p>
      <div ref={vitrine}>
      <div ref={abas} className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {itens.map(([nome], i) => (
          <button key={nome} type="button" aria-pressed={i === aba} onClick={() => setAba(i)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${i === aba ? 'bg-white text-black' : 'bg-white/10 hover:bg-white/20'}`}>
            {nome}
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.ul key={aba} className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4" exit={{ opacity: 0 }}>
          {itens[aba][1].slice(0, 4).map(([nome, src], i) => (
            <motion.li key={src} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03, duration: 0.2 }}
              whileHover={{ y: -8 }} className="overflow-hidden rounded-3xl bg-white text-neutral-900">
              <img src={src} alt={nome} loading="lazy" className="aspect-square w-full object-contain p-2" />
              <p className="px-4 pb-4 text-sm font-semibold">{nome}</p>
            </motion.li>
          ))}
        </motion.ul>
      </AnimatePresence>
      </div>
      <ReservaDemo />
    </section>
  );
};
