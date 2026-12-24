import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useReducedMotion } from 'framer-motion';

// Valores de demonstração: [dia, parte do Rafael, parte do Marcos]
const semana = [['Seg', 240, 180], ['Ter', 300, 260], ['Qua', 350, 260], ['Qui', 420, 280], ['Sex', 540, 440], ['Sáb', 480, 360]] as const;
const TAXA = 0.4;
const maior = Math.max(...semana.map(([, r, m]) => r + m));
const total = semana.reduce((s, [, r, m]) => s + r + m, 0);
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const caixa = 'rounded-3xl border border-white/10 bg-neutral-900 p-5';

// Conta do valor anterior até o novo
const Valor: React.FC<{ ate: number; visivel: boolean }> = ({ ate, visivel }) => {
  const parado = useReducedMotion();
  const atual = useRef(0);
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!visivel) return;
    const controle = animate(atual.current, ate, {
      duration: parado ? 0 : 0.9, ease: 'easeOut',
      onUpdate: (n) => { atual.current = n; setV(n); },
    });
    return () => controle.stop();
  }, [ate, visivel, parado]);
  return <span className="tabular-nums">{reais(v)}</span>;
};

// Cada bloco anima quando ele mesmo aparece na tela
const useVisto = () => {
  const ref = useRef<HTMLDivElement>(null);
  return [ref, useInView(ref, { once: true, amount: 0.5 })] as const;
};

export const Financeiro: React.FC = () => {
  const [dia, setDia] = useState(semana.length - 1);
  const [resumoRef, resumo] = useVisto();
  const [barrasRef, barras] = useVisto();
  const [equipeRef, equipeVista] = useVisto();
  const [nome, rafael, marcos] = semana[dia];
  const entrou = rafael + marcos;
  const comissoes = entrou * TAXA;
  const salao = entrou - comissoes;

  return (
    <section id="financeiro" className="mt-24 scroll-mt-24">
      <h2 className="text-3xl font-bold">O dinheiro do dia, sem fazer conta</h2>
      <p className="mt-2 text-neutral-400">Toque em um dia e veja para onde o dinheiro vai.</p>

      <div ref={barrasRef} className={`${caixa} mt-8`}>
        <p className="flex justify-between text-sm"><span className="font-semibold">Semana</span><Valor ate={total} visivel={barras} /></p>
        <div className="mt-4 flex h-52 gap-1.5 sm:gap-3">
          {semana.map(([d, r, m], i) => (
            <button key={d} type="button" aria-pressed={i === dia} aria-label={`${d}: ${reais(r + m)}`} onClick={() => setDia(i)}
              className="flex flex-1 flex-col items-center gap-2 rounded-xl focus-visible:outline focus-visible:outline-2">
              <span className="flex w-full flex-1 flex-col items-center justify-end">
                <span className={`mb-1 text-[11px] tabular-nums sm:text-sm ${i === dia ? 'font-bold text-emerald-300' : 'text-neutral-400'}`}>{r + m}</span>
                <motion.span className={`block w-full rounded-t-lg transition-colors ${i === dia ? 'bg-emerald-400' : 'bg-white/20'}`}
                  initial={{ height: 0 }} animate={{ height: barras ? `${((r + m) / maior) * 85}%` : 0 }}
                  transition={{ type: 'spring', stiffness: 80, damping: 14, delay: i * 0.1 }} />
              </span>
              <span className={`text-xs ${i === dia ? 'font-bold text-white' : 'text-neutral-500'}`}>{d}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-neutral-500">Valores das barras em reais.</p>
      </div>

      <div ref={resumoRef} className={`${caixa} mt-4`} aria-live="polite">
        <div className="grid grid-cols-1 gap-3 text-center sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
          {([[`Entrou (${nome})`, entrou, ''], ['Comissões', comissoes, 'text-amber-300'], ['Fica no salão', salao, 'text-emerald-300']] as const).map(([rotulo, v, cor], i) => (
            <React.Fragment key={i}>
              {i > 0 && <span aria-hidden className="text-2xl text-neutral-500">{i === 1 ? '−' : '='}</span>}
              <p><span className="block text-sm text-neutral-400">{rotulo}</span><span className={`text-3xl font-bold ${cor}`}><Valor ate={v} visivel={resumo} /></span></p>
            </React.Fragment>
          ))}
        </div>
        <div aria-hidden className="mt-5 flex h-4 overflow-hidden rounded-full bg-white/10">
          <motion.div className="bg-amber-300" initial={{ width: 0 }} animate={{ width: resumo ? `${TAXA * 100}%` : 0 }} transition={{ duration: 1 }} />
          <motion.div className="bg-emerald-400" initial={{ width: 0 }} animate={{ width: resumo ? `${(1 - TAXA) * 100}%` : 0 }} transition={{ duration: 1, delay: 0.6 }} />
        </div>
      </div>

      <div ref={equipeRef} className={`${caixa} mt-4`}>
        <p className="text-sm font-semibold">Comissão por profissional ({TAXA * 100}%)</p>
        {([['Rafael', rafael], ['Marcos', marcos]] as const).map(([p, fez]) => (
          <div key={p} className="mt-4">
            <p className="flex justify-between gap-3 text-sm"><span>{p} atendeu {reais(fez)}</span><span className="text-amber-300">recebe <Valor ate={fez * TAXA} visivel={equipeVista} /></span></p>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/10">
              <motion.div className="h-full rounded-full bg-amber-300" initial={{ width: 0 }} animate={{ width: equipeVista ? `${(fez / entrou) * 100}%` : 0 }} transition={{ duration: 0.8 }} />
            </div>
          </div>
        ))}
        <p className="mt-5 text-xs text-neutral-500">Dados de demonstração.</p>
      </div>
    </section>
  );
};
