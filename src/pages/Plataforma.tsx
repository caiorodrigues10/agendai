import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { LuCalendarDays, LuListOrdered, LuMousePointer2, LuUsers, LuWallet } from 'react-icons/lu';
import { Janela } from './PainelDemo';

interface Linha { titulo: string; detalhe: string; status: string }
interface Tela { nome: string; texto: string; icone: React.ElementType; numeros: [string, string][]; linhas: Linha[]; acao: string }

const telas: Tela[] = [
  { nome: 'Fila', texto: 'Veja quem está na cadeira, quem espera e há quanto tempo.', icone: LuListOrdered, acao: 'Adicionar cliente',
    numeros: [['Espera', '18 min'], ['Na fila', '3'], ['Atendidos', '9']],
    linhas: [{ titulo: 'Ana Martins', detalhe: 'Corte + barba', status: 'Na cadeira' }, { titulo: 'Lucas Costa', detalhe: 'Corte', status: 'Aguardando' }, { titulo: 'Bianca Souza', detalhe: 'Barba', status: 'Aguardando' }] },
  { nome: 'Agenda', texto: 'Os horários do dia, por profissional.', icone: LuCalendarDays, acao: 'Novo horário',
    numeros: [['Marcados', '3'], ['Confirmados', '2'], ['Horários livres', '6']],
    linhas: [{ titulo: '09:00 · Rafael', detalhe: 'Corte', status: 'Confirmado' }, { titulo: '10:30 · Júlia', detalhe: 'Corte + barba', status: 'Sinal pago' }, { titulo: '14:00 · Marcos', detalhe: 'Barba', status: 'Aguardando' }] },
  { nome: 'Financeiro', texto: 'Quanto entrou hoje e quanto cabe a cada profissional.', icone: LuWallet, acao: 'Fechar caixa',
    numeros: [['Entrou hoje', 'R$ 840'], ['Comissões', 'R$ 336'], ['Fica no caixa', 'R$ 504']],
    linhas: [{ titulo: 'Rafael', detalhe: 'Atendeu R$ 480', status: 'Recebe R$ 192' }, { titulo: 'Marcos', detalhe: 'Atendeu R$ 360', status: 'Recebe R$ 144' }] },
  { nome: 'Clientes', texto: 'O histórico de cada cliente e quem costuma voltar.', icone: LuUsers, acao: 'Novo cliente',
    numeros: [['Clientes', '128'], ['Voltaram no mês', '74'], ['Novos no mês', '19']],
    linhas: [{ titulo: 'Ana Martins', detalhe: '7 visitas', status: 'Fidelidade' }, { titulo: 'Pedro Lima', detalhe: '4 visitas', status: 'Frequente' }, { titulo: 'Bianca Souza', detalhe: '1 visita', status: 'Nova' }] },
];

const Conteudo: React.FC<{ tela: Tela }> = ({ tela }) => (
  <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
    <div className="flex items-center justify-between gap-3">
      <h3 className="text-xl font-bold">{tela.nome}</h3>
      <span className="rounded-xl bg-emerald-400 px-3 py-2 text-xs font-semibold text-black">{tela.acao}</span>
    </div>
    <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
      {tela.numeros.map(([rotulo, valor]) => (
        <div key={rotulo} className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="text-xs text-neutral-400">{rotulo}</p>
          <p className="mt-1 text-lg font-bold sm:text-2xl">{valor}</p>
        </div>
      ))}
    </div>
    <ul className="mt-3 space-y-2">
      {tela.linhas.map((l, i) => (
        <motion.li key={l.titulo} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.25 }}
          className={`flex items-center justify-between gap-3 rounded-2xl border p-3 ${i === 0 ? 'border-emerald-400/50 bg-emerald-400/10' : 'border-white/10 bg-white/5'}`}>
          <span><span className="block text-sm font-semibold">{l.titulo}</span><span className="block text-xs text-neutral-400">{l.detalhe}</span></span>
          <span className="text-right text-xs font-semibold text-emerald-300">{l.status}</span>
        </motion.li>
      ))}
    </ul>
  </motion.div>
);

export const Plataforma: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const visivel = useInView(ref, { amount: 0.4 });
  const parado = useReducedMotion();
  const [ativo, setAtivo] = useState(0);
  const tela = telas[ativo];

  return (
    <section ref={ref} className="mt-24">
      <h2 className="text-center text-3xl font-bold sm:text-5xl">Por dentro da plataforma</h2>
      <p aria-live="off" className="mt-3 text-center text-neutral-400">{tela.texto}</p>
      <div className="mt-10">
        <Janela endereco="agendaja.dev.br/app">
          <div className="grid md:grid-cols-[13rem_1fr]">
            <div role="group" aria-label="Telas da plataforma" className="flex gap-1 overflow-x-auto border-b border-white/10 p-3 md:flex-col md:border-b-0 md:border-r">
              {telas.map((t, i) => (
                <button key={t.nome} type="button" aria-pressed={i === ativo} onClick={() => setAtivo(i)}
                  className={`relative flex min-h-11 shrink-0 items-center gap-3 overflow-hidden rounded-xl px-3 py-3 text-sm ${i === ativo ? 'bg-emerald-400/15 font-semibold text-emerald-300' : 'text-neutral-400 hover:text-white'}`}>
                  <t.icone aria-hidden className="h-5 w-5" />
                  {t.nome}
                  {i === ativo && (
                    <>
                      <motion.span layoutId="ponteiro" aria-hidden className="ml-auto hidden md:block"><LuMousePointer2 className="h-4 w-4 text-white" /></motion.span>
                      {visivel && !parado && (
                        <motion.span key={ativo} className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-emerald-400" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
                          transition={{ duration: 5, ease: 'linear' }} onAnimationComplete={() => setAtivo((v) => (v + 1) % telas.length)} />
                      )}
                    </>
                  )}
                </button>
              ))}
            </div>
            <div className="min-h-[27rem] overflow-hidden p-4 sm:p-6">
              <AnimatePresence mode="wait"><Conteudo key={tela.nome} tela={tela} /></AnimatePresence>
            </div>
          </div>
        </Janela>
      </div>
    </section>
  );
};
