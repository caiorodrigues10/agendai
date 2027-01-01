import { useBeleza } from './beleza';
import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { LuArrowRight, LuCheck, LuPointer } from 'react-icons/lu';
import { trialCampaign } from '../marketing/trialCampaign';

// Mesmos valores e recursos da página /planos
const planos = [
  { nome: 'Essencial', preco: 15, itens: ['Fila digital e agenda online', 'Funcionários ilimitados', 'Financeiro e relatórios'] },
  { nome: 'Pro', preco: 20, destaque: true, itens: ['Tudo do Essencial', 'Produtos e estoque', 'Notas fiscais e promoções'] },
];

export const Chamada: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const parado = useReducedMotion();
  const beleza = useBeleza();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] });
  const sobe = useTransform(scrollYProgress, [0, 1], parado ? [0, 0] : [100, -30]);
  const desce = useTransform(scrollYProgress, [0, 1], parado ? [0, 0] : [-80, 40]);
  const escala = useTransform(scrollYProgress, [0, 1], parado ? [1, 1] : [0.9, 1]);

  return (
    <motion.section ref={ref} id="precos" style={{ scale: escala }} className="relative mt-28 scroll-mt-24 overflow-hidden rounded-[2.5rem] border border-emerald-400/30 bg-emerald-950 px-5 py-14 text-center sm:px-10 sm:py-20">
      <motion.div aria-hidden style={{ y: sobe }} className="absolute -left-20 top-0 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-emerald-400)_40%,transparent),transparent)]" />
      <motion.div aria-hidden style={{ y: desce }} className="absolute -right-20 bottom-0 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-emerald-400)_30%,transparent),transparent)]" />
      <div className="relative">
        <h2 className="text-4xl font-extrabold sm:text-6xl">{beleza ? 'Comece hoje. Amanhã a cliente já marca sozinha.' : 'Comece hoje. Amanhã o cliente já marca sozinho.'}</h2>
        <p className="mx-auto mt-4 max-w-md text-emerald-100/80">Teste tudo do Pro por 30 dias, sem cartão. Depois, escolha o plano que cabe no seu caixa.</p>

        {/* cada cartão inteiro é um link para a página de planos */}
        <div className="mx-auto mt-10 grid max-w-2xl gap-4 text-left sm:grid-cols-2">
          {planos.map((p) => (
            <Link key={p.nome} to="/planos"
              className={`group relative flex flex-col rounded-3xl border p-6 transition duration-300 hover:-translate-y-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 ${p.destaque ? 'border-emerald-300 bg-emerald-400/15 shadow-2xl shadow-emerald-400/20' : 'border-white/15 bg-black/25 hover:border-emerald-300/60'}`}>
              {p.destaque && <span className="absolute -top-3 right-5 rounded-full bg-emerald-300 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-950">Mais escolhido</span>}
              <span className="text-sm font-bold uppercase tracking-widest text-emerald-200">{p.nome}</span>
              <span className="mt-2"><span className="text-4xl font-extrabold">R$ {p.preco}</span><span className="text-sm text-emerald-100/70">/mês</span></span>
              <span className="mt-4 flex flex-1 flex-col gap-2 text-sm text-emerald-50/90">
                {p.itens.map((item) => <span key={item} className="flex items-center gap-2"><LuCheck aria-hidden className="h-4 w-4 shrink-0 text-emerald-300" />{item}</span>)}
              </span>
              <span className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-sm font-bold">
                Ver detalhes do {p.nome}
                <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-black transition group-hover:translate-x-1"><LuArrowRight aria-hidden /></span>
              </span>
            </Link>
          ))}
        </div>

        <div className="mt-10">
          <span className="relative inline-block">
            <span aria-hidden className="lp-onda absolute inset-0 rounded-full border-2 border-white opacity-0" />
            <Link to="/planos" className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full bg-white px-9 py-4 text-lg font-bold text-black shadow-xl shadow-emerald-400/30 transition hover:scale-105">
              <span aria-hidden className="lp-brilho absolute inset-y-0 left-0 w-16 -translate-x-full bg-emerald-300/40" />
              <span className="relative">Ver planos e preços</span>
              <LuArrowRight aria-hidden className="relative h-5 w-5 transition group-hover:translate-x-1" />
            </Link>
            <motion.span aria-hidden className="pointer-events-none absolute -bottom-6 right-4" animate={parado ? {} : { y: [8, -2, 8], x: [6, 0, 6] }} transition={{ duration: 1.6, repeat: Infinity }}>
              <LuPointer className="h-9 w-9 fill-emerald-950 text-white drop-shadow-lg" />
            </motion.span>
          </span>
        </div>
        <p className="mt-9"><Link to="/cadastro" className="text-sm font-semibold underline underline-offset-4">{trialCampaign.cta}</Link></p>
      </div>
    </motion.section>
  );
};
