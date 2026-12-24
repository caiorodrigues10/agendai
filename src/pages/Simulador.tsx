import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { banner, logo } from './Vitrine';

const etapas = ['Serviço', 'Profissional', 'Horário', 'Seus dados', 'Confirmar', 'Pronto'];

export const Simulador = ({ slug, nome, servico }: { slug: string; nome: string; servico: string }) => {
  const ref = useRef<HTMLDivElement>(null);
  const visivel = useInView(ref, { amount: 0.3 });
  const parado = useReducedMotion();
  const [t, setT] = useState(0); // dois tempos por etapa: mostrar e tocar
  const fim = (etapas.length - 1) * 2;
  const etapa = parado ? etapas.length - 1 : Math.floor(t / 2);
  const tocou = t % 2 === 1;

  useEffect(() => {
    if (parado || !visivel) return;
    const id = window.setTimeout(() => {
      setT(t < fim ? t + 1 : 0);
    }, t === fim ? 3500 : etapa === 3 && !tocou ? 1800 : 900);
    return () => window.clearTimeout(id);
  }, [t, visivel, parado, fim, etapa, tocou]);

  const opcao = (texto: string, escolhida = false, detalhe = '') => (
    <motion.div key={texto} animate={{ scale: escolhida && tocou ? [1, 0.95, 1] : 1 }}
      className={`relative flex items-center justify-between rounded-2xl border p-3 text-sm transition-colors ${escolhida && tocou ? 'border-emerald-500 bg-emerald-50' : 'border-neutral-200'}`}>
      <span className="font-semibold">{texto}</span>
      <span className="text-neutral-500">{detalhe}</span>
      {escolhida && tocou && <motion.span aria-hidden className="absolute right-8 h-10 w-10 rounded-full bg-emerald-500/40" initial={{ scale: 0, opacity: 1 }} animate={{ scale: 2, opacity: 0 }} transition={{ duration: 0.7 }} />}
    </motion.div>
  );
  const digitado = (texto: string) => (
    <p className="h-12 rounded-2xl border border-neutral-200 p-3 text-sm">
      {texto.split('').map((c, i) => (
        <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 + i * 0.07 }}>{c}</motion.span>
      ))}
    </p>
  );
  const botao = (texto: string) => (
    <motion.p animate={{ scale: tocou ? [1, 0.93, 1] : 1 }} className="rounded-full bg-neutral-900 py-3 text-center text-sm font-semibold text-white">{texto}</motion.p>
  );

  const telas = [
    <>{opcao(servico, true, '45 min')}{opcao(slug === 'barbearia' ? 'Só o corte' : 'Outro serviço', false, '30 min')}</>,
    <>{opcao('Rafael', true, '★ 4,9')}{opcao('Marcos', false, '★ 4,8')}</>,
    <>
      <div className="grid grid-cols-5 gap-1 text-center text-xs">
        {['Seg 4', 'Ter 5', 'Qua 6', 'Qui 7', 'Sex 8'].map((d) => <span key={d} className={`rounded-xl py-2 ${d === 'Sex 8' ? 'bg-neutral-900 text-white' : 'bg-neutral-100'}`}>{d}</span>)}
      </div>
      {opcao('14:00')}{opcao('15:00', true)}{opcao('16:30')}
    </>,
    <>{digitado('Lucas Costa')}{digitado('(11) 90000-0000')}{botao('Continuar')}</>,
    <>{opcao(servico, false, 'Rafael')}{opcao('Sexta, 8', false, '15:00')}{opcao('Lucas Costa')}{botao('Confirmar horário')}</>,
    <div className="space-y-3 text-center">
      <motion.p initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring' }} className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-500 text-4xl text-white">✓</motion.p>
      <p className="text-lg font-bold">Horário reservado!</p>
      <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }} className="rounded-2xl bg-neutral-900 p-3 text-left text-sm text-white">
        <p className="text-emerald-400">Na agenda do dono</p>
        <p className="font-semibold">15:00 Lucas Costa</p>
        <p className="text-neutral-400">{servico} com Rafael</p>
      </motion.div>
    </div>,
  ];

  return (
    <div ref={ref} className="bg-white text-neutral-900">
      <div className="relative aspect-[16/7] overflow-hidden"><img src={banner(slug)} alt={nome} className="h-full w-full object-cover" /></div>
      <div className="p-5">
        <div className="flex items-center gap-3">
          <img src={logo(slug)} alt="" className="h-12 w-12 rounded-full object-cover" />
          <div>
            <p className="text-sm text-neutral-500">Simulação: {nome}</p>
            <p className="font-bold">{etapas[etapa]}</p>
          </div>
        </div>
        <div className="my-4 flex gap-1">
          {etapas.map((e, i) => <span key={e} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= etapa ? 'bg-emerald-500' : 'bg-neutral-200'}`} />)}
        </div>
        <div className="h-[250px]">
          <AnimatePresence mode="wait">
            <motion.div key={etapa} className="space-y-2" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }}>
              {telas[etapa]}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
