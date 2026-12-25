import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { LuCircleCheck, LuMapPin, LuMessageCircle, LuMousePointer2 } from 'react-icons/lu';
import { catalogo } from './catalogo';

// Reprodução do fluxo real: página pública do produto e painel "Reservas". Dados fictícios.
const etapas = ['Cliente reserva', 'Aviso de retirada', 'Localização', 'Loja entrega'];
const endereco = 'Rua das Flores, 120, Centro';
// duração de cada quadro, em ms
const tempos = [1800, 900, 3000, 3200, 1600, 1500, 2600];
const etapaDoQuadro = [0, 0, 1, 2, 3, 3, 3];

// Preços fictícios, um por categoria, na ordem do catálogo.
const precos = [35, 28, 22, 49, 45, 32, 30, 55, 40];

/** Cada rodada usa a próxima categoria; ao dar a volta, o próximo produto dela. */
function produtoDaRodada(rodada: number) {
  const c = rodada % catalogo.length;
  const [categoria, produtos] = catalogo[c];
  const [nome, src] = produtos[(Math.floor(rodada / catalogo.length) + (c === 0 ? 1 : 0)) % produtos.length];
  return { nome, src, preco: `R$ ${precos[c] ?? 35},00`, loja: `${categoria} Exemplo` };
}

type Produto = ReturnType<typeof produtoDaRodada>;

const entra = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 } };

const Toque = () => (
  <motion.span
    aria-hidden
    className="absolute -bottom-2 right-4 text-white drop-shadow-lg"
    initial={{ opacity: 0, x: 40, y: 30 }}
    animate={{ opacity: 1, x: 0, y: 0, scale: [1, 1, 0.8, 1] }}
    transition={{ duration: 0.9 }}
  >
    <LuMousePointer2 className="h-6 w-6 fill-black" />
  </motion.span>
);

const Mapa = ({ loja }: { loja: string }) => (
  <motion.div {...entra} className="space-y-3">
    <div className="relative h-56 overflow-hidden rounded-xl bg-[#1b2327] bg-[linear-gradient(90deg,transparent_46px,#2c383d_46px,#2c383d_56px,transparent_56px),linear-gradient(transparent_46px,#2c383d_46px,#2c383d_56px,transparent_56px)] bg-[length:64px_64px]">
      <svg viewBox="0 0 240 220" className="absolute inset-0 h-full w-full" aria-hidden>
        <motion.path
          d="M51 200V115H179V51"
          fill="none"
          stroke="#34d399"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.6 }}
        />
        <circle cx="51" cy="200" r="7" fill="#38bdf8" />
        <motion.g initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4 }}>
          <path d="M179 56c-9-11-14-18-14-25a14 14 0 1 1 28 0c0 7-5 14-14 25z" fill="#34d399" />
          <circle cx="179" cy="31" r="5" fill="#0a0a0a" />
        </motion.g>
      </svg>
    </div>
    <p className="font-bold">{loja}</p>
    <p className="text-neutral-400">{endereco}</p>
  </motion.div>
);

const Cliente = ({ q, produto }: { q: number; produto: Produto }) => (
  <div className="mx-auto w-full max-w-[280px] rounded-[2.6rem] border border-white/20 bg-neutral-800 p-2">
    <div className="h-[500px] overflow-hidden rounded-[2.1rem] bg-neutral-950 p-4 text-xs">
      <p className="pb-3 pt-1 text-center font-semibold text-neutral-400">Celular do cliente</p>
      {q < 2 && (
        <motion.div {...entra} className="space-y-3">
          <img src={produto.src} alt="" className="h-40 w-full rounded-xl bg-white object-contain" />
          <p className="text-sm font-bold">{produto.nome} · {produto.preco}</p>
          {['João Silva', '(11) 90000-0000', 'Quantidade: 1'].map(campo => (
            <p key={campo} className="rounded-lg border border-white/15 px-3 py-2">{campo}</p>
          ))}
          <div className="relative">
            <motion.p animate={{ scale: q === 1 ? 0.96 : 1 }} className="rounded-xl bg-emerald-400 py-3 text-center font-bold text-black">
              {q === 1 ? 'Reservando...' : 'Reservar produto'}
            </motion.p>
            {q === 0 && <Toque />}
          </div>
        </motion.div>
      )}
      {q === 2 && (
        <motion.div {...entra} className="space-y-3 rounded-2xl border border-emerald-400/30 bg-white/5 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-emerald-400">
            <LuCircleCheck className="h-5 w-5 shrink-0" /> Reserva confirmada
          </p>
          <p className="leading-relaxed">
            Produto reservado em {produto.loja}! Vá até {endereco} para fazer a retirada. Sua
            reserva fica separada até 26/12/2026, 18:00.
          </p>
          <p className="flex justify-between rounded-lg border border-white/15 px-3 py-2">
            <span>1× {produto.nome}</span>
            <b>{produto.preco}</b>
          </p>
          <div className="relative">
            <p className="flex items-center justify-center gap-2 rounded-xl border border-white/15 py-3 font-bold">
              <LuMapPin /> Ver no mapa
            </p>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }}>
              <Toque />
            </motion.div>
          </div>
          <p className="flex items-center justify-center gap-2 rounded-xl border border-white/15 py-3 font-bold">
            <LuMessageCircle /> Falar no WhatsApp
          </p>
        </motion.div>
      )}
      {q > 2 && <Mapa loja={produto.loja} />}
    </div>
  </div>
);

const Painel = ({ q, produto }: { q: number; produto: Produto }) => {
  const retirada = q === 6;
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 text-sm">
      <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3" aria-hidden>
        <span className="h-3 w-3 rounded-full bg-red-400" />
        <span className="h-3 w-3 rounded-full bg-yellow-400" />
        <span className="h-3 w-3 rounded-full bg-emerald-400" />
        <span className="ml-auto text-xs text-neutral-500">Painel da loja</span>
      </div>
      <div className="relative min-h-[20rem] space-y-4 p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <p className="text-lg font-bold">Reservas</p>
          <p className="text-xs font-bold text-neutral-400">{q < 2 ? 0 : 1} reserva(s)</p>
        </div>
        {q < 2 ? (
          <p className="rounded-xl border-2 border-dashed border-white/10 px-4 py-10 text-center text-neutral-500">
            Nenhuma reserva de produto ainda.
          </p>
        ) : (
          <motion.div {...entra} className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">1× {produto.nome}</p>
                <p className="text-xs text-neutral-400">João Silva · (11) 90000-0000</p>
                <p className="mt-1 text-xs text-neutral-500">{produto.preco} · Retirada até 26/12/2026, 18:00</p>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${retirada ? 'bg-emerald-400/15 text-emerald-400' : 'bg-amber-400/15 text-amber-300'}`}>
                {retirada ? 'Retirada' : 'Aguardando retirada'}
              </span>
            </div>
            {!retirada && (
              <div className="mt-3 flex gap-2 text-xs font-bold">
                <div className="relative">
                  <p className="rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-emerald-400">
                    Marcar como retirada
                  </p>
                  {q === 4 && <Toque />}
                </div>
                <p className="rounded-lg border border-white/10 px-3 py-2 text-neutral-400">Cancelar</p>
              </div>
            )}
          </motion.div>
        )}
        {q === 5 && (
          <motion.div {...entra} className="absolute inset-x-6 bottom-6 rounded-xl border border-white/15 bg-neutral-900 p-4 shadow-2xl">
            <p className="font-bold">Confirmar retirada?</p>
            <div className="relative mt-3 ml-auto w-fit">
              <p className="rounded-lg bg-emerald-400 px-4 py-2 text-xs font-bold text-black">Confirmar retirada</p>
              <Toque />
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export const ReservaDemo: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const visivel = useInView(ref, { amount: 0.3 });
  const parado = useReducedMotion();
  const [passo, setPasso] = useState(0);
  const quadro = passo % tempos.length;
  const produto = produtoDaRodada(Math.floor(passo / tempos.length));
  const q = parado ? 3 : quadro;

  useEffect(() => {
    if (parado || !visivel) return;
    const t = window.setTimeout(() => setPasso(v => v + 1), tempos[quadro]);
    return () => window.clearTimeout(t);
  }, [passo, quadro, visivel, parado]);

  return (
    <div ref={ref} className="mt-20">
      <h3 className="text-2xl font-bold">O cliente reserva e retira no balcão</h3>
      <p className="mt-1 text-neutral-400">Demonstração com dados fictícios.</p>
      <ol className="mt-6 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {etapas.map((nome, i) => (
          <li key={nome} className={`border-t-2 pt-2 font-semibold transition-colors ${i <= etapaDoQuadro[q] ? 'border-emerald-400 text-white' : 'border-white/10 text-neutral-500'}`}>
            {nome}
          </li>
        ))}
      </ol>
      <div className="mt-8 grid items-center gap-8 lg:grid-cols-[280px_1fr]">
        <Cliente q={q} produto={produto} />
        <Painel q={q} produto={produto} />
      </div>
    </div>
  );
};
