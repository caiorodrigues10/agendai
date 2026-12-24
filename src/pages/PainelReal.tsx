import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { LuBell, LuCalendarClock, LuCalendarDays, LuChartColumn, LuChevronDown, LuChevronUp, LuClock, LuContact, LuCreditCard, LuGripVertical, LuMessageCircle, LuPhone, LuReceipt, LuScissors, LuShoppingBag, LuTrash2, LuUserPlus } from 'react-icons/lu';
import { Janela } from './PainelDemo';

// Reprodução da tela "Fila ao vivo" do painel, com dados de demonstração
const menu: [string, [string, React.ElementType][]][] = [
  ['Atendimento', [['Agendamentos', LuCalendarDays], ['Agenda', LuCalendarClock], ['Clientes', LuContact], ['Produtos', LuShoppingBag], ['Serviços', LuScissors]]],
  ['Dinheiro', [['Financeiro', LuCreditCard], ['Notas fiscais', LuReceipt], ['Relatórios', LuChartColumn]]],
  ['Meu negócio', []],
];
const fila = [['Otávio Farias', 'Corte + barba'], ['Lucas Ferreira', 'Barba'], ['Rafael Almeida', 'Barba'], ['Bianca Souza', 'Corte'], ['Pedro Lima', 'Corte + barba']];
const seta = 'grid place-items-center rounded-lg border border-white/10 text-neutral-400';

export const PainelReal: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const visivel = useInView(ref, { amount: 0.3 });
  const parado = useReducedMotion();
  const [volta, setVolta] = useState(0);
  useEffect(() => {
    if (parado || !visivel) return;
    const t = setInterval(() => setVolta((v) => v + 1), 2500);
    return () => clearInterval(t);
  }, [parado, visivel]);
  const cartoes = [0, 1, 2].map((i) => ({ id: volta + i, pessoa: fila[(volta + i) % fila.length] }));

  return (
    <section ref={ref} className="mt-32">
      <h2 className="text-center text-3xl font-bold sm:text-5xl">Quem chegou, quem espera, quem é o próximo</h2>
      <p className="mt-3 text-center text-neutral-400">A fila anda na tela enquanto você atende. Dados de demonstração.</p>
      <div className="mt-10">
        <Janela endereco="agendaja.dev.br/app">
          <div className="flex items-center justify-end gap-3 border-b border-white/10 px-4 py-3 text-xs">
            <span className="rounded-lg bg-emerald-400 px-3 py-2 font-semibold text-black">Plano</span>
            <span className="rounded-lg bg-emerald-400/15 px-2 py-1 font-semibold text-emerald-300">DONO</span>
            <span className="font-semibold">Rafael Monteiro</span>
          </div>
          <div className="grid gap-4 p-3 sm:p-4 md:grid-cols-[14rem_1fr]">
            <aside className="hidden rounded-2xl border border-white/10 bg-white/5 p-3 md:block">
              <p className="px-2 text-sm font-bold">Áreas do salão</p>
              {menu.map(([grupo, itens]) => (
                <div key={grupo}>
                  <p className="px-2 pb-1 pt-4 text-[11px] uppercase tracking-widest text-neutral-500">{grupo}</p>
                  {itens.map(([nome, Icone]) => (
                    <p key={nome} className={`flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm ${nome === 'Agendamentos' ? 'bg-emerald-400/15 font-semibold text-emerald-300' : 'text-neutral-300'}`}>
                      <Icone aria-hidden className="h-4 w-4" />{nome}
                    </p>
                  ))}
                </div>
              ))}
            </aside>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold">Fila ao vivo</h3>
                  <p className="flex items-center gap-2 text-sm text-emerald-400"><motion.span animate={parado ? {} : { opacity: [1, 0.3, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} className="h-2 w-2 rounded-full bg-emerald-400" />Atualizando sozinha</p>
                </div>
                <span className="flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-black"><LuUserPlus aria-hidden />Adicionar cliente</span>
              </div>
              <ul className="mt-3 h-[30rem] space-y-3 overflow-hidden">
                <AnimatePresence mode="popLayout" initial={false}>
                  {cartoes.map(({ id, pessoa: [nome, servico] }, i) => (
                    <motion.li layout key={id} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 80 }} transition={{ duration: 0.35 }} className="flex gap-2">
                      <span aria-hidden className="hidden w-10 grid-rows-[1fr_2fr_1fr] gap-1 sm:grid">
                        <span className={seta}><LuChevronUp /></span><span className={seta}><LuGripVertical /></span><span className={seta}><LuChevronDown /></span>
                      </span>
                      <div className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-white/5 p-3">
                        <div className="flex gap-3">
                          <span className="text-lg font-bold text-neutral-400">#{i + 1}</span>
                          <div className="min-w-0 flex-1 text-xs text-neutral-300">
                            <p className="text-base font-bold text-white">{nome}</p>
                            <p className="flex items-center gap-2"><LuScissors aria-hidden />{servico}</p>
                            <p className="flex items-center gap-2"><LuClock aria-hidden />Esperando há {12 - i * 4} min</p>
                            <p className="flex items-center gap-2"><LuPhone aria-hidden />(11) 90000-000{(id % 9) + 1}</p>
                          </div>
                          <span className="hidden h-fit rounded-full bg-white/5 min-[360px]:block px-2 py-1 text-[10px] font-semibold text-neutral-300">AGUARDANDO</span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-2 text-xs font-semibold">
                          <span className="flex items-center gap-1 px-2 text-red-400"><LuTrash2 aria-hidden />Cancelar</span>
                          <span className="flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2"><LuMessageCircle aria-hidden className="text-emerald-400" />WhatsApp</span>
                          <motion.span animate={i === 0 && !parado ? { scale: [1, 1, 0.9, 1.08] } : { scale: 1 }} transition={{ duration: 2.4, times: [0, 0.75, 0.87, 1] }}
                            className="flex items-center gap-1 rounded-lg bg-emerald-400 px-4 py-2 text-black"><LuBell aria-hidden />Chamar</motion.span>
                        </div>
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </div>
          </div>
        </Janela>
      </div>
    </section>
  );
};
