import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useReducedMotion } from 'framer-motion';

// Valores de demonstração
const semana = [['Seg', 420], ['Ter', 560], ['Qua', 610], ['Qui', 700], ['Sex', 980], ['Sáb', 840]] as const;
const equipe = [['Rafael', 480, 192], ['Marcos', 360, 144]] as const;
const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const caixa = 'rounded-3xl border border-white/10 bg-neutral-900 p-5';

const Valor: React.FC<{ ate: number; visivel: boolean }> = ({ ate, visivel }) => {
  const parado = useReducedMotion();
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!visivel) { setV(0); return; }
    if (parado) { setV(ate); return; }
    const controle = animate(0, ate, { duration: 1.6, ease: 'easeOut', onUpdate: setV });
    return () => controle.stop();
  }, [ate, visivel, parado]);
  return <span className="tabular-nums">{reais(v)}</span>;
};

export const Financeiro: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const visivel = useInView(ref, { amount: 0.25 });
  const maior = Math.max(...semana.map(([, v]) => v));
  const total = semana.reduce((s, [, v]) => s + v, 0);
  const cresce = (largura: string, atraso: number) => ({
    initial: { width: '0%' }, animate: { width: visivel ? largura : '0%' }, transition: { duration: 1, delay: atraso },
  });

  return (
    <section ref={ref} id="financeiro" className="mt-24 scroll-mt-24">
      <h2 className="text-3xl font-bold">O dinheiro do dia, sem fazer conta</h2>
      <p className="mt-2 text-neutral-400">Faturamento, comissões e saldo em uma tela.</p>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {([['Entradas de hoje', 840], ['Comissões', 336], ['Saldo do salão', 504]] as const).map(([rotulo, v], i) => (
          <motion.div key={rotulo} className={caixa} initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: visivel ? 1 : 0, y: visivel ? 0 : 24 }} transition={{ delay: i * 0.15 }}>
            <p className="text-sm text-neutral-400">{rotulo}</p>
            <p className={`mt-1 text-3xl font-bold ${i === 2 ? 'text-emerald-300' : ''}`}><Valor ate={v} visivel={visivel} /></p>
          </motion.div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className={caixa}>
          <p className="flex justify-between text-sm"><span className="font-semibold">Semana</span><Valor ate={total} visivel={visivel} /></p>
          <div className="mt-4 flex h-48 gap-2">
            {semana.map(([dia, v], i) => (
              <div key={dia} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex w-full flex-1 items-end">
                  <motion.div title={reais(v)} className={`w-full rounded-t-lg ${i === semana.length - 1 ? 'bg-emerald-400' : 'bg-white/20'}`}
                    initial={{ height: '0%' }} animate={{ height: visivel ? `${(v / maior) * 100}%` : '0%' }}
                    transition={{ type: 'spring', stiffness: 80, damping: 14, delay: i * 0.1 }} />
                </div>
                <span className="text-xs text-neutral-500">{dia}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={caixa}>
          <p className="text-sm font-semibold">Comissão por profissional (40%)</p>
          {equipe.map(([nome, produziu, comissao], i) => (
            <div key={nome} className="mt-5">
              <p className="flex justify-between text-sm"><span>{nome} · {reais(produziu)}</span><span className="text-emerald-300"><Valor ate={comissao} visivel={visivel} /></span></p>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/10">
                <motion.div className="h-full rounded-full bg-emerald-400" {...cresce(`${(produziu / 840) * 100}%`, i * 0.25)} />
              </div>
            </div>
          ))}
          <p className="mt-6 text-xs text-neutral-500">Dados de demonstração.</p>
        </div>
      </div>
    </section>
  );
};
