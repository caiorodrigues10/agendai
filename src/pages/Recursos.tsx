import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { LuCalendarDays, LuMessageCircle, LuStar, LuTag, LuUsers, LuWallet } from 'react-icons/lu';

interface Recurso { nome: string; texto: string; linhas: [string, string][] }
const icones = [LuUsers, LuCalendarDays, LuMessageCircle, LuWallet, LuStar, LuTag];
// resumo e gráfico de demonstração, na mesma ordem dos recursos
const paineis: { numeros: [string, string][]; grafico: string; barras: number[] }[] = [
  { numeros: [['Na fila', '3'], ['Espera média', '18 min'], ['Atendidos hoje', '9']], grafico: 'Movimento da fila na semana', barras: [40, 55, 48, 62, 80, 100, 35] },
  { numeros: [['Marcados hoje', '3'], ['Confirmados', '1'], ['Com sinal pago', '1']], grafico: 'Horários marcados na semana', barras: [50, 60, 45, 70, 90, 100, 30] },
  { numeros: [['Você pergunta', 'por texto'], ['O robô responde', 'na hora'], ['Onde', 'WhatsApp']], grafico: 'Mensagens na semana', barras: [30, 45, 55, 50, 75, 95, 40] },
  { numeros: [['Entrou hoje', 'R$ 840'], ['Comissões', 'R$ 336'], ['Fica no caixa', 'R$ 504']], grafico: 'Entradas na semana', barras: [45, 50, 62, 58, 84, 100, 38] },
  { numeros: [['Cliente', 'Ana'], ['Visitas', '7'], ['Programa', 'Pontos']], grafico: 'Retornos na semana', barras: [35, 40, 60, 55, 70, 88, 25] },
  { numeros: [['Combos', 'na página'], ['Promoções', 'na página'], ['Produtos', 'na vitrine']], grafico: 'Visitas à página na semana', barras: [42, 38, 52, 66, 78, 100, 60] },
];
const dias = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const caixa = 'rounded-2xl border border-white/10 bg-white/5 p-4';

export const Recursos: React.FC<{ recursos: Recurso[] }> = ({ recursos }) => {
  const ref = useRef<HTMLElement>(null);
  const visivel = useInView(ref, { amount: 0.3 });
  const parado = useReducedMotion();
  const [ativo, setAtivo] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || parado || !visivel) return;
    const t = setInterval(() => setAtivo((v) => (v + 1) % recursos.length), 6000);
    return () => clearInterval(t);
  }, [auto, parado, visivel, recursos.length]);
  const r = recursos[ativo];
  const painel = paineis[ativo];

  return (
    <section ref={ref} id="recursos" className="mt-32 scroll-mt-24">
      <h2 className="text-center text-3xl font-bold sm:text-5xl">O que você faz no AgendaJá</h2>
      <p className="mt-3 text-center text-neutral-400">Escolha uma função para ver como ela aparece no painel.</p>

      <div className="mt-10 grid overflow-hidden rounded-3xl border border-white/15 bg-neutral-950 lg:grid-cols-[15rem_1fr]">
        <div role="group" aria-label="Funções" className="grid grid-cols-2 content-start gap-1 border-b border-white/10 p-3 sm:grid-cols-3 lg:grid-cols-1 lg:border-b-0 lg:border-r">
          {recursos.map((item, i) => {
            const Icone = icones[i];
            return (
              <button key={item.nome} type="button" aria-pressed={i === ativo} onClick={() => { setAtivo(i); setAuto(false); }}
                className={`relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-3 text-left text-sm ${i === ativo ? 'font-semibold text-white' : 'text-neutral-400 hover:text-white'}`}>
                {i === ativo && <motion.span layoutId="recurso-ativo" className="absolute inset-0 rounded-xl bg-emerald-400/15" />}
                <Icone aria-hidden className={`relative h-5 w-5 shrink-0 ${i === ativo ? 'text-emerald-300' : ''}`} />
                <span className="relative">{item.nome}</span>
              </button>
            );
          })}
        </div>

        <div className="min-h-[34rem] p-4 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div key={r.nome} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }}>
              <h3 className="text-2xl font-bold">{r.nome}</h3>
              <p className="mt-1 text-neutral-400">{r.texto}</p>
              <dl className="mt-5 grid gap-3 sm:grid-cols-3">
                {painel.numeros.map(([rotulo, valor]) => (
                  <div key={rotulo} className={caixa}>
                    <dt className="text-xs text-neutral-400">{rotulo}</dt>
                    <dd className="mt-1 text-xl font-bold">{valor}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <ul className={`${caixa} space-y-2`}>
                  {r.linhas.map(([a, b], j) => (
                    <motion.li key={a + b} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + j * 0.15 }}
                      className="flex justify-between gap-3 rounded-xl bg-white/5 px-3 py-3 text-sm">
                      <span>{a}</span><span className="text-right text-emerald-300">{b}</span>
                    </motion.li>
                  ))}
                </ul>
                <figure className={`${caixa} flex flex-col`}>
                  <figcaption className="text-xs text-neutral-400">{painel.grafico}</figcaption>
                  <div className="mt-3 flex h-36 flex-1 gap-2">
                    {painel.barras.map((v, i) => (
                      <div key={dias[i]} className="flex flex-1 flex-col items-center gap-1">
                        <div className="flex w-full flex-1 items-end">
                          <motion.div className={`w-full rounded-t-md ${v === Math.max(...painel.barras) ? 'bg-emerald-400' : 'bg-white/20'}`}
                            initial={{ height: 0 }} animate={{ height: `${v}%` }} transition={{ duration: 0.6, delay: i * 0.06 }} />
                        </div>
                        <span className="text-[10px] text-neutral-500">{dias[i]}</span>
                      </div>
                    ))}
                  </div>
                </figure>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-neutral-500">Dados de demonstração.</p>
    </section>
  );
};
