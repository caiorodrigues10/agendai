import React, { createContext, useContext, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { LuBell, LuCheck, LuTrendingUp } from 'react-icons/lu';

/** Cenas animadas do painel de marca. Só dados de demonstração, sem API. */

/** Nas páginas de beleza as cenas mostram clientes e serviços de salão. */
export const CenasRosa = createContext(false);

/** Avança de 0 até `total - 1` e recomeça. Com movimento reduzido, fica no fim. */
function usePasso(total: number, ms: number) {
  const parado = useReducedMotion();
  const [passo, setPasso] = useState(0);
  useEffect(() => {
    if (parado) return;
    const t = window.setInterval(() => setPasso((p) => (p + 1) % total), ms);
    return () => window.clearInterval(t);
  }, [parado, total, ms]);
  return parado ? total - 1 : passo;
}

const entrada = {
  initial: { opacity: 0, y: 18, scale: 0.94 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, scale: 0.94 },
};
const vidro = 'rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-2xl shadow-black/40';

const CHAT = [
  { t: 'agenda', meu: true },
  { t: 'Hoje: 09:00 Ana · 10:30 Júlia · 14:00 Marcos' },
  { t: 'faturamento de hoje', meu: true },
  { t: 'Faturamento de hoje: R$\u00a0750,00 em 12 atendimentos.' },
  { t: 'chamar próximo', meu: true },
  { t: '📣 Lucas está em atendimento.' },
];

function Conversa() {
  const chat = useContext(CenasRosa) ? CHAT_ROSA : CHAT;
  const passo = usePasso(chat.length + 2, 1300);
  return (
    <div className={`${vidro} flex h-full flex-col overflow-hidden`}>
      <div className="flex items-center gap-2 border-b border-white/10 bg-white/5 px-4 py-2.5">
        <img src={chat === CHAT_ROSA ? '/bot-agendaja-rosa.webp' : '/bot-agendaja.webp'} alt="" className="h-8 w-8 rounded-full object-cover" />
        <div>
          <p className="text-xs font-bold">Bot AgendaJá</p>
          <p className="text-[11px] text-emerald-400">online</p>
        </div>
      </div>
      <div className="flex flex-1 flex-col justify-end gap-2 overflow-hidden p-3 text-xs">
        <AnimatePresence initial={false}>
          {chat.slice(0, passo + 1).map((m) => (
            <motion.p
              layout
              key={m.t}
              {...entrada}
              className={`max-w-[80%] shrink-0 rounded-2xl px-3 py-2 ${m.meu ? 'self-end rounded-tr-sm bg-[#005c4b]' : 'self-start rounded-tl-sm bg-[#202c33]'}`}
            >
              {m.t}
            </motion.p>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

const CHAT_ROSA = CHAT.map((m, i) =>
  i === 1 ? { t: 'Hoje: 09:00 Ana · 10:30 Júlia · 14:00 Camila' }
  : i === 5 ? { t: '💅 Larissa está em atendimento.' }
  : m,
);

const DIAS = [42, 58, 47, 72, 63, 92, 80];
const AVISOS = ['Pix recebido · R$\u00a080,00', 'Fiado pago · R$\u00a050,00', 'Despesa lançada · R$\u00a030,00'];
const FORMAS = [
  ['Pix', 'R$\u00a0320', 'w-[43%]'],
  ['Cartão', 'R$\u00a0250', 'w-[33%]'],
  ['Dinheiro', 'R$\u00a0180', 'w-[24%]'],
];

function Financas() {
  const aviso = usePasso(AVISOS.length, 2200);
  return (
    <div className="flex h-full flex-col gap-3">
      <div className={`${vidro} flex-1 p-4`}>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-neutral-400">Faturamento de hoje</p>
            <p className="text-3xl font-black tabular-nums">R$&nbsp;750,00</p>
          </div>
          <LuTrendingUp aria-hidden className="h-6 w-6 text-emerald-400" />
        </div>
        <div aria-hidden className="mt-3 flex h-12 items-end gap-2 [@media(min-height:800px)]:h-20">
          {DIAS.map((h, i) => (
            <motion.span
              key={i}
              initial={{ height: 0 }}
              animate={{ height: `${h}%` }}
              transition={{ delay: 0.3 + i * 0.09, type: 'spring', bounce: 0.3 }}
              className={`flex-1 rounded-t-md ${i === DIAS.length - 1 ? 'bg-emerald-400' : 'bg-emerald-400/35'}`}
            />
          ))}
        </div>
        <div className="mt-3 space-y-1.5">
          {FORMAS.map(([nome, valor, largura], i) => (
            <div key={nome} className="flex items-center gap-2 text-[11px]">
              <span className="w-14 text-neutral-400">{nome}</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <motion.span
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.8 + i * 0.15, duration: 0.6 }}
                  className={`block h-full origin-left rounded-full bg-emerald-400 ${largura}`}
                />
              </span>
              <span className="w-12 text-right tabular-nums">{valor}</span>
            </div>
          ))}
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.p key={aviso} {...entrada} className={`${vidro} flex items-center gap-2 px-4 py-2.5 text-xs font-semibold`}>
          <LuCheck aria-hidden className="h-4 w-4 text-emerald-400" />
          {AVISOS[aviso]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

const PESSOAS = [
  ['Mariana C.', 'Coloração'],
  ['Rafael S.', 'Corte + barba'],
  ['Júlia A.', 'Escova'],
  ['Pedro L.', 'Barba'],
  ['Bianca S.', 'Corte'],
];
const PESSOAS_ROSA = [
  ['Mariana C.', 'Coloração'],
  ['Larissa S.', 'Unhas em gel'],
  ['Júlia A.', 'Escova'],
  ['Camila L.', 'Extensão de cílios'],
  ['Bianca S.', 'Pé e mão'],
];
const SITUACAO = ['Na cadeira', 'É o próximo', '~20 min', '~35 min'];

function Fila() {
  const pessoas = useContext(CenasRosa) ? PESSOAS_ROSA : PESSOAS;
  const volta = usePasso(pessoas.length, 2200);
  return (
    <div className={`${vidro} h-full overflow-hidden p-4`}>
      <p className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-neutral-300">
        <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
        Fila ao vivo
      </p>
      <ul className="space-y-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {SITUACAO.map((situacao, i) => {
            const [nome, servico] = pessoas[(volta + i) % pessoas.length]!;
            return (
              <motion.li
                layout
                key={nome}
                {...entrada}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${i === 0 ? 'border-emerald-400/40 bg-emerald-400/10' : 'border-white/5 bg-white/5'}`}
              >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-xs font-bold">{nome!.charAt(0)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold">{nome}</span>
                  <span className="block truncate text-[11px] text-neutral-400">{servico}</span>
                </span>
                <span className={`text-[11px] font-bold ${i === 0 ? 'text-emerald-300' : 'text-neutral-400'}`}>{situacao}</span>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}

const HORARIOS = [
  ['09:00', 'Mariana', 'Coloração'],
  ['10:30', 'Rafael', 'Corte + barba'],
  ['11:15', 'Júlia', 'Escova'],
  ['13:40', 'Pedro', 'Barboterapia'],
];

const HORARIOS_ROSA = [
  ['09:00', 'Mariana', 'Coloração'],
  ['10:30', 'Larissa', 'Unhas em gel'],
  ['11:15', 'Júlia', 'Escova'],
  ['13:40', 'Camila', 'Extensão de cílios'],
];

function Agenda() {
  const horarios = useContext(CenasRosa) ? HORARIOS_ROSA : HORARIOS;
  const passo = usePasso(HORARIOS.length + 3, 1100);
  return (
    <div className="relative flex h-full flex-col gap-2">
      {horarios.map(([hora, nome, servico], i) => (
        <motion.div
          key={hora}
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 + i * 0.18 }}
          className={`${vidro} flex flex-1 items-center gap-3 px-4`}
        >
          <span className="w-11 text-sm font-black tabular-nums text-emerald-400">{hora}</span>
          <span className="min-w-0 flex-1 truncate text-xs font-semibold">
            {nome} <span className="font-normal text-neutral-400">· {servico}</span>
          </span>
          <span className={`flex items-center gap-1 text-[11px] font-bold ${i < passo ? 'text-emerald-300' : 'text-amber-300'}`}>
            {i < passo && <LuCheck aria-hidden className="h-3 w-3" />}
            {i < passo ? 'Confirmado' : 'Aguardando'}
          </span>
        </motion.div>
      ))}
      <AnimatePresence>
        {passo > HORARIOS.length && (
          <motion.p {...entrada} className="absolute -bottom-3 right-3 flex items-center gap-2 rounded-xl bg-emerald-400 px-3 py-2 text-xs font-bold text-black shadow-xl">
            <LuBell aria-hidden className="h-4 w-4" />
            Lembretes enviados
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

export const CENAS = [
  { nome: 'Agenda', titulo: 'Agenda cheia,', destaque: 'sem confusão.', texto: 'Horários, confirmações e lembretes em um só lugar.', Cena: Agenda },
  { nome: 'WhatsApp', titulo: 'Seu salão', destaque: 'no WhatsApp.', texto: 'Pergunte pela agenda, pelo caixa ou chame o próximo da fila.', Cena: Conversa },
  { nome: 'Finanças', titulo: 'Seu dinheiro,', destaque: 'organizado.', texto: 'Faturamento, despesas, fiado e fechamento de caixa.', Cena: Financas },
  { nome: 'Fila', titulo: 'Seu salão,', destaque: 'no controle.', texto: 'A fila anda na tela enquanto você atende.', Cena: Fila },
] as const;
