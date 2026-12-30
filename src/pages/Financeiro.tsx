import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { Janela } from './PainelDemo';

// Reprodução das telas de Financeiro e Relatórios do painel, com dados de demonstração
const cartao = 'rounded-2xl border border-white/10 bg-[#1b1f1d] p-3 sm:p-4';
const rotulo = 'text-[11px] font-semibold uppercase tracking-wide text-[#8b9990]';
const verde = 'text-[#61c267]';
const vermelho = 'text-[#e87972]';
const laranja = 'text-[#e9a23b]';

type Numero = [string, string, string?, string?];
const Numeros: React.FC<{ itens: Numero[]; colunas: string }> = ({ itens, colunas }) => (
  <div className={`grid gap-2 sm:gap-3 ${colunas}`}>
    {itens.map(([nome, valor, cor = 'text-white', nota], i) => (
      <motion.div key={nome} className={cartao} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02, duration: 0.18 }}>
        <p className={rotulo}>{nome}</p>
        <p className={`mt-1 whitespace-nowrap text-sm font-bold tabular-nums min-[360px]:text-base min-[400px]:text-lg sm:text-2xl ${cor}`}>{valor}</p>
        {nota && <p className="mt-1 text-xs text-[#8b9990]">{nota}</p>}
      </motion.div>
    ))}
  </div>
);

const Quadro: React.FC<{ titulo: string; linhas: [string, string, string?][] }> = ({ titulo, linhas }) => (
  <div className={cartao}>
    <p className={rotulo}>{titulo}</p>
    {linhas.map(([nome, valor, cor = 'text-white']) => (
      <p key={nome} className="mt-2 flex justify-between gap-3 text-sm"><span className="text-neutral-300">{nome}</span><span className={`whitespace-nowrap font-bold tabular-nums ${cor}`}>{valor}</span></p>
    ))}
  </div>
);

const Resumo = () => (
  <div className="space-y-3">
    <Numeros colunas="grid-cols-2 lg:grid-cols-4" itens={[
      ['Despesas pendentes', 'R$ 0,00', verde, '24 lançamento(s) no total'], ['Fiado em aberto', 'R$ 280,69', vermelho, '4 devedor(es)'],
      ['Fiado vencido', 'R$ 152,00', vermelho, '2 fiado(s) vencido(s)'], ['Despesas pagas', 'R$ 46.620,00', verde],
    ]} />
    <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-3 sm:p-4">
      <p className="flex justify-between gap-3"><span className={rotulo}>Caixa do dia</span><span className="text-xs font-semibold text-emerald-400">Registrar movimentação</span></p>
      <div className="mt-3"><Numeros colunas="grid-cols-2" itens={[['Saldo do dia', 'R$ 0,00'], ['Movimentações', '0']]} /></div>
    </div>
    <div className="grid gap-3 md:grid-cols-3">
      <Quadro titulo="Despesas" linhas={[['Total', 'R$ 46.620,00'], ['Pagas', 'R$ 46.620,00', verde], ['Pendentes', 'R$ 0,00'], ['Variável (12)', 'R$ 7.140,00'], ['Fixa (12)', 'R$ 39.480,00']]} />
      <Quadro titulo="Recebimentos de fiado" linhas={[['Em aberto', 'R$ 280,69', vermelho], ['Já recebido', 'R$ 30,40', verde], ['Devedores', '4'], ['Vencidos', '2', vermelho]]} />
      <Quadro titulo="Produtos e pacotes" linhas={[['Receita de produtos', 'R$ 680,00'], ['Custo dos produtos', 'R$ 421,60'], ['Margem bruta', 'R$ 258,40', verde], ['Pacotes vendidos', '10'], ['Recebido de pacotes', 'R$ 3.800,00', verde]]} />
    </div>
  </div>
);

const Barras: React.FC<{ titulo: string; cor: string; dados: [string, number][] }> = ({ titulo, cor, dados }) => {
  const maior = Math.max(...dados.map(([, v]) => v));
  return (
    <figure className={cartao}>
      <figcaption className="text-sm font-bold">{titulo}</figcaption>
      <div className="mt-3 flex h-40 items-end gap-1 sm:gap-2">
        {dados.map(([nome, v], i) => (
          <div key={nome} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
            <motion.span className={`w-full max-w-10 rounded-t-md ${cor}`} initial={{ height: 0 }} animate={{ height: `${(v / maior) * 85}%` }} transition={{ delay: i * 0.02, duration: 0.25 }} />
            <span className="text-[10px] text-neutral-500">{nome}</span>
          </div>
        ))}
      </div>
    </figure>
  );
};

const Relatorios = () => (
  <div className="space-y-3">
    <Numeros colunas="grid-cols-2 lg:grid-cols-4" itens={[
      ['Faturamento', 'R$ 10.851', verde], ['Lucro líquido', 'R$ 3.021', verde], ['Ticket médio', 'R$ 57'], ['Atendimentos', '192'],
      ['Espera média', '20 min'], ['Clientes únicos', '27'], ['Retorno', '70.37%'], ['Cancel. agenda', '17.76%', laranja],
    ]} />
    <Numeros colunas="grid-cols-3" itens={[['Despesas', 'R$ 7.830'], ['Fiado aberto', 'R$ 281'], ['Fiado vencido', 'R$ 152', laranja]]} />
    <div className="grid gap-3 md:grid-cols-2">
      <Barras titulo="Volume por dia" cor="bg-[#5ab18c]" dados={[['Dom', 0], ['Seg', 94], ['Ter', 127], ['Qua', 152], ['Qui', 164], ['Sex', 168], ['Sáb', 82]]} />
      <Barras titulo="Pico por horário" cor="bg-[#64d0ea]" dados={[['07h', 0], ['08h', 0], ['09h', 173], ['10h', 16], ['11h', 127], ['12h', 37], ['13h', 66], ['14h', 140], ['15h', 0], ['16h', 127], ['17h', 57], ['18h', 45]]} />
    </div>
  </div>
);

// [dia, concluídos, em aberto, cancelados, faltas]
const dias = [
  [21, 2, 0, 1, 1], [23, 2, 0, 0, 0], [24, 0, 1, 1, 0], [25, 2, 0, 0, 0], [26, 2, 0, 0, 0], [27, 2, 0, 0, 0], [28, 4, 0, 0, 0], [30, 1, 0, 1, 0],
  [1, 8, 2, 2, 0], [2, 7, 1, 4, 0], [3, 9, 1, 1, 1], [4, 9, 1, 2, 0], [5, 1, 1, 3, 1], [7, 7, 0, 4, 1], [8, 10, 0, 1, 1], [9, 11, 0, 1, 0], [10, 8, 0, 4, 0],
  [11, 6, 1, 5, 0], [12, 4, 1, 1, 0], [13, 0, 0, 0, 0], [14, 8, 1, 2, 1], [15, 9, 1, 2, 0], [16, 11, 0, 1, 0], [17, 9, 2, 1, 0], [18, 11, 0, 0, 1], [19, 2, 2, 0, 0], [20, 0, 8, 0, 0],
];
const situacoes = [['Concluídos', 'bg-[#3f7d46]'], ['Em aberto', 'bg-[#cb7c2f]'], ['Cancelados', 'bg-[#94504e]'], ['Faltas', 'bg-[#747b77]']];

const Linhas: React.FC<{ titulo: string; maior: number; itens: [string, number][] }> = ({ titulo, maior, itens }) => (
  <div className={cartao}>
    <p className="text-sm font-bold">{titulo}</p>
    {itens.map(([nome, v]) => (
      <p key={nome} className="mt-3 flex items-center gap-3 text-sm">
        <span className="w-16 text-neutral-300">{nome}</span>
        <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10"><motion.span className="block h-full rounded-full bg-[#5ab18c]" initial={{ width: 0 }} animate={{ width: `${(v / maior) * 100}%` }} transition={{ duration: 0.3 }} /></span>
        <span className="w-8 text-right tabular-nums text-neutral-300">{v.toLocaleString('pt-BR')}</span>
      </p>
    ))}
  </div>
);

const Movimento = () => (
  <div className="space-y-3">
    <div>
      <h3 className="text-lg font-bold">Movimento por dia</h3>
      <p className="text-sm text-neutral-400">Atendimentos de cada dia e os horários mais procurados.</p>
    </div>
    <Numeros colunas="grid-cols-2 lg:grid-cols-4" itens={[['Média/dia', '8,2'], ['Recorde', '12 em 18/12'], ['Dias vazios', '1'], ['Total', '212']]} />
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-300">
      {situacoes.map(([nome, cor]) => <span key={nome} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${cor}`} />{nome}</span>)}
    </p>
    <div className="flex h-44 items-end gap-1">
      {dias.map(([dia, ...partes], i) => (
        <div key={dia} className={`h-full min-w-0 flex-1 flex-col items-center justify-end gap-1 ${i < 15 ? 'hidden md:flex' : 'flex'}`}>
          <span className="text-[10px] tabular-nums text-neutral-300">{partes.reduce((a, b) => a + b, 0)}</span>
          <motion.span className="flex w-full flex-col-reverse overflow-hidden rounded-t-md" initial={{ height: 0 }} animate={{ height: `${(partes.reduce((a, b) => a + b, 0) / 12) * 72}%` }} transition={{ delay: i * 0.007, duration: 0.25 }}>
            {partes.map((v, s) => <span key={situacoes[s][0]} className={situacoes[s][1]} style={{ flexGrow: v }} />)}
          </motion.span>
          <span className="text-[10px] text-neutral-400">{dia}</span>
        </div>
      ))}
    </div>
    <div className="grid gap-3 md:grid-cols-2">
      <Linhas titulo="Média por dia da semana" maior={9.5} itens={[['Segunda', 7], ['Terça', 9.5], ['Quarta', 9.5], ['Quinta', 9.5], ['Sexta', 9.5]]} />
      <Linhas titulo="Horários mais procurados" maior={50} itens={[['09h', 50], ['10h', 31], ['12h', 34], ['13h', 3], ['14h', 33]]} />
    </div>
  </div>
);

const telas = [
  { nome: 'Financeiro', Tela: Resumo, texto: 'O que entrou, o que saiu e quem ficou devendo.' },
  { nome: 'Relatórios', Tela: Relatorios, texto: 'Descubra quanto sobrou de verdade e quais dias rendem mais.' },
  { nome: 'Movimento', Tela: Movimento, texto: 'Veja quando a casa enche e onde sobra horário para vender.' },
];
const SEGUNDOS = 3.5;

export const Financeiro: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const visivel = useInView(ref, { amount: 0.3 });
  const parado = useReducedMotion();
  const [ativo, setAtivo] = useState(0);
  const { Tela, nome, texto } = telas[ativo];
  const rodando = visivel && !parado;

  useEffect(() => {
    if (!rodando) return;
    const t = setTimeout(() => setAtivo((v) => (v + 1) % telas.length), SEGUNDOS * 1000);
    return () => clearTimeout(t);
  }, [rodando, ativo]);

  return (
    <section ref={ref} id="financeiro" className="mt-24 scroll-mt-24">
      <h2 className="text-3xl font-bold">Feche o caixa sem abrir a calculadora</h2>
      <p className="mt-2 text-neutral-400">{texto}</p>

      <div role="group" aria-label="Telas do financeiro" className="mt-6 flex flex-wrap gap-2">
        {telas.map((t, i) => (
          <button key={t.nome} type="button" aria-pressed={i === ativo} onClick={() => setAtivo(i)}
            className={`relative min-h-11 overflow-hidden rounded-full border px-5 text-sm font-semibold ${i === ativo ? 'border-emerald-400/50 bg-emerald-400/15 text-emerald-300' : 'border-white/10 text-neutral-400 hover:text-white'}`}>
            {t.nome}
            {i === ativo && rodando && (
              <motion.span key={ativo} className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-emerald-400" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: SEGUNDOS, ease: 'linear' }} />
            )}
          </button>
        ))}
      </div>

      <div className="mt-6">
        <Janela endereco="agendaja.dev.br/app">
          <div className="min-h-[40rem] bg-[#0f1110] p-3 sm:p-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={nome} initial={{ opacity: 0, y: parado ? 0 : 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
                <Tela />
              </motion.div>
            </AnimatePresence>
          </div>
        </Janela>
      </div>
      <p className="mt-3 text-xs text-neutral-500">Dados de demonstração.</p>
    </section>
  );
};
