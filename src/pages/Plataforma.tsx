import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { LuCalendarDays, LuChartColumn, LuContact, LuHouse, LuLink, LuListOrdered, LuMegaphone, LuMousePointer2, LuReceipt, LuScissors, LuSettings, LuShoppingBag, LuUsers, LuWallet } from 'react-icons/lu';
import { Janela } from './PainelDemo';

interface Linha { titulo: string; detalhe: string; status: string }
interface Tela { nome: string; texto: string; icone: React.ElementType; numeros: [string, string][]; linhas: Linha[]; acao: string; barras?: number[] }

const telas: Tela[] = [
  { nome: 'Hoje', texto: 'O resumo do dia: fila, agenda e dinheiro num só lugar.', icone: LuHouse, acao: 'Adicionar cliente', barras: [45, 50, 62, 58, 84, 100, 38],
    numeros: [['Na fila', '3'], ['Espera', '18 min'], ['Marcados hoje', '3'], ['Entrou hoje', 'R$ 840']],
    linhas: [{ titulo: 'Ana Martins', detalhe: 'Corte + barba', status: 'Na cadeira' }, { titulo: '14:00 · Marcos', detalhe: 'Barba', status: 'Próximo horário' }] },
  { nome: 'Agendamentos', texto: 'Veja quem está na cadeira, quem espera e há quanto tempo.', icone: LuListOrdered, acao: 'Adicionar cliente',
    numeros: [['Espera', '18 min'], ['Na fila', '3'], ['Atendidos', '9']],
    linhas: [{ titulo: 'Ana Martins', detalhe: 'Corte + barba', status: 'Na cadeira' }, { titulo: 'Lucas Costa', detalhe: 'Corte', status: 'Aguardando' }, { titulo: 'Bianca Souza', detalhe: 'Barba', status: 'Aguardando' }] },
  { nome: 'Agenda', texto: 'Os horários do dia, por profissional.', icone: LuCalendarDays, acao: 'Novo horário',
    numeros: [['Marcados', '3'], ['Confirmados', '2'], ['Horários livres', '6']],
    linhas: [{ titulo: '09:00 · Rafael', detalhe: 'Corte', status: 'Confirmado' }, { titulo: '10:30 · Júlia', detalhe: 'Corte + barba', status: 'Sinal pago' }, { titulo: '14:00 · Marcos', detalhe: 'Barba', status: 'Aguardando' }] },
  { nome: 'Financeiro', texto: 'Quanto entrou hoje e quanto cabe a cada profissional.', icone: LuWallet, acao: 'Fechar caixa', barras: [45, 50, 62, 58, 84, 100, 38],
    numeros: [['Total bruto', 'R$ 840'], ['Comissões', 'R$ 336'], ['Profissionais', '2'], ['Despesas', 'R$ 120'], ['Fiado aberto', 'R$ 90'], ['Fiado vencido', 'R$ 0'], ['Clientes', '18'], ['Ticket médio', 'R$ 46,67']],
    linhas: [{ titulo: 'Rafael', detalhe: 'Atendeu R$ 480', status: 'Recebe R$ 192' }, { titulo: 'Marcos', detalhe: 'Atendeu R$ 360', status: 'Recebe R$ 144' }] },
  { nome: 'Clientes', texto: 'O histórico de cada cliente e quem costuma voltar.', icone: LuUsers, acao: 'Novo cliente',
    numeros: [['Clientes', '128'], ['Voltaram no mês', '74'], ['Novos no mês', '19']],
    linhas: [{ titulo: 'Ana Martins', detalhe: '7 visitas', status: 'Fidelidade' }, { titulo: 'Pedro Lima', detalhe: '4 visitas', status: 'Frequente' }, { titulo: 'Bianca Souza', detalhe: '1 visita', status: 'Nova' }] },
];

// mesmo agrupamento do menu do aplicativo
const menu: [string, [string, React.ElementType][]][] = [
  ['Atendimento', [['Hoje', LuHouse], ['Agendamentos', LuListOrdered], ['Agenda', LuCalendarDays], ['Clientes', LuContact], ['Produtos', LuShoppingBag], ['Serviços', LuScissors]]],
  ['Dinheiro', [['Financeiro', LuWallet], ['Notas fiscais', LuReceipt], ['Relatórios', LuChartColumn]]],
  ['Meu negócio', [['Equipe', LuUsers]]],
  ['Divulgação', [['Promoções', LuMegaphone], ['Minha página', LuLink]]],
  ['Conta', [['Configurações', LuSettings]]],
];

const Conteudo: React.FC<{ tela: Tela }> = ({ tela }) => (
  <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.15 }}>
    <div className="flex items-center justify-between gap-3">
      <h3 className="text-xl font-bold">{tela.nome}</h3>
      <span className="rounded-xl bg-emerald-400 px-3 py-2 text-xs font-semibold text-black">{tela.acao}</span>
    </div>
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
      {tela.numeros.map(([rotulo, valor]) => (
        <div key={rotulo} className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="text-xs text-neutral-400">{rotulo}</p>
          <p className="mt-1 text-lg font-bold sm:text-2xl">{valor}</p>
        </div>
      ))}
    </div>
    {tela.barras && (
      <figure className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
        <figcaption className="text-xs text-neutral-400">Entradas na semana</figcaption>
        <div className="mt-2 flex h-28 items-end gap-2">
          {tela.barras.map((v, i) => (
            <motion.div key={i} className={`flex-1 rounded-t-md ${v === 100 ? 'bg-emerald-400' : 'bg-white/20'}`} initial={{ height: 0 }} animate={{ height: `${v}%` }} transition={{ duration: 0.4, delay: i * 0.04 }} />
          ))}
        </div>
      </figure>
    )}
    <ul className="mt-3 space-y-2">
      {tela.linhas.map((l, i) => (
        <motion.li key={l.titulo} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.08 }}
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
              {menu.map(([grupo, itens]) => (
                <div key={grupo} className="contents">
                  <p className="hidden px-3 pt-3 text-xs text-neutral-500 md:block">{grupo}</p>
                  {itens.map(([nome, Icone]) => {
                    const i = telas.findIndex((t) => t.nome === nome);
                    const marcado = i === ativo;
                    if (i < 0) return <span key={nome} className="hidden items-center gap-3 px-3 py-2 text-sm text-neutral-600 md:flex"><Icone aria-hidden className="h-4 w-4" />{nome}</span>;
                    return (
                      <button key={nome} type="button" aria-pressed={marcado} onClick={() => setAtivo(i)}
                        className={`relative flex min-h-11 shrink-0 items-center gap-3 overflow-hidden rounded-xl px-3 py-2 text-sm md:min-h-9 ${marcado ? 'bg-emerald-400/15 font-semibold text-emerald-300' : 'text-neutral-400 hover:text-white'}`}>
                        <Icone aria-hidden className="h-4 w-4" />
                        {nome}
                        {marcado && <motion.span layoutId="ponteiro" aria-hidden className="ml-auto hidden md:block"><LuMousePointer2 className="h-4 w-4 text-white" /></motion.span>}
                        {marcado && visivel && !parado && (
                          <motion.span key={ativo} className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-emerald-400" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
                            transition={{ duration: 3, ease: 'linear' }} onAnimationComplete={() => setAtivo((v) => (v + 1) % telas.length)} />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="min-h-[38rem] overflow-hidden p-4 sm:p-6">
              <AnimatePresence mode="wait"><Conteudo key={tela.nome} tela={tela} /></AnimatePresence>
            </div>
          </div>
        </Janela>
      </div>
    </section>
  );
};
