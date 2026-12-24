import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { LuScissors } from 'react-icons/lu';

const DURACAO = 6000;
const abas = [
  { titulo: 'Fila ao vivo', texto: 'Tempo de espera e tamanho da fila num olhar.' },
  { titulo: 'Na cadeira', texto: 'Finalize o atendimento e o próximo já aparece.' },
  { titulo: 'Comissões', texto: 'Quanto entrou e quanto cabe a cada profissional.' },
  { titulo: 'Horário de pico', texto: 'Veja quando o movimento é mais forte.' },
];
const clientes = [['Ana Martins', 'Corte + barba'], ['Lucas Costa', 'Corte'], ['Bianca Souza', 'Barba'], ['Pedro Lima', 'Corte + barba']];
const mola = { type: 'spring' as const, stiffness: 260, damping: 26 };
const cartao = 'rounded-2xl border border-white/10 bg-white/5 p-3 sm:p-4';

// passo avança sozinho para a tela parecer em uso
const usePasso = (ms: number) => {
  const parado = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (parado) return;
    const t = setInterval(() => setN((v) => v + 1), ms);
    return () => clearInterval(t);
  }, [ms, parado]);
  return n;
};

const Fila: React.FC = () => {
  const n = usePasso(1800);
  const fila = [0, 1, 2].map((i) => ({ id: n + i, c: clientes[(n + i) % clientes.length] }));
  return (
    <>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[['Na fila', '3'], ['Espera', '18 min'], ['Atendidos', String(9 + n)]].map(([r, v]) => (
          <div key={r} className={cartao}>
            <p className="text-xs text-neutral-400">{r}</p>
            <motion.p key={v} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-lg font-bold sm:text-2xl">{v}</motion.p>
          </div>
        ))}
      </div>
      <ul className="mt-3 space-y-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {fila.map(({ id, c: [nome, servico] }, i) => (
            <motion.li layout key={id} initial={{ opacity: 0, x: 60, scale: 0.95 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: -60, scale: 0.95 }} transition={mola}
              className={`flex items-center gap-3 rounded-2xl border p-3 ${i === 0 ? 'border-emerald-400/60 bg-emerald-400/10' : 'border-white/10 bg-white/5'}`}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-400 text-sm font-bold text-black">{nome[0]}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{nome}</span><span className="block text-xs text-neutral-400">{servico}</span></span>
              <span className="text-xs font-semibold text-emerald-300">{i === 0 ? 'Na cadeira' : `${i * 18} min`}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </>
  );
};

const Cadeira: React.FC = () => {
  const n = usePasso(3000);
  const [nome, servico] = clientes[n % clientes.length];
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <div className="relative h-36 w-36 sm:h-44 sm:w-44">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="9" />
          <motion.circle key={n} cx="60" cy="60" r="52" fill="none" stroke="#34d399" strokeWidth="9" strokeLinecap="round" initial={{ pathLength: 0.02 }} animate={{ pathLength: 1 }} transition={{ duration: 2.8, ease: 'linear' }} />
        </svg>
        <span className="absolute inset-0 grid place-items-center"><LuScissors aria-hidden className="h-10 w-10 text-emerald-300" /></span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={n} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
          <p className="mt-4 text-xl font-bold">{nome}</p>
          <p className="text-sm text-neutral-400">{servico} · com Rafael</p>
        </motion.div>
      </AnimatePresence>
      <p className="mt-4 rounded-full bg-emerald-400 px-5 py-2 text-sm font-semibold text-black">Finalizar atendimento</p>
    </div>
  );
};

const Comissoes: React.FC = () => (
  <div className="flex h-full flex-col justify-center gap-3">
    <div className={cartao}><p className="text-xs text-neutral-400">Entrou hoje</p><p className="text-3xl font-bold">R$ 840</p></div>
    {([['Rafael', 'R$ 480', 'R$ 192', '57%'], ['Marcos', 'R$ 360', 'R$ 144', '43%']] as const).map(([p, fez, recebe, largura], i) => (
      <motion.div key={p} className={cartao} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ ...mola, delay: 0.2 + i * 0.2 }}>
        <p className="flex justify-between text-sm"><span>{p} · {fez}</span><span className="font-semibold text-emerald-300">recebe {recebe}</span></p>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-full rounded-full bg-emerald-400" initial={{ width: 0 }} animate={{ width: largura }} transition={{ duration: 1.2, delay: 0.4 + i * 0.2 }} />
        </div>
      </motion.div>
    ))}
  </div>
);

const horas = [['9h', 30], ['10h', 48], ['11h', 62], ['13h', 40], ['14h', 55], ['15h', 58], ['16h', 72], ['17h', 90], ['18h', 100], ['19h', 66]] as const;
const Pico: React.FC = () => (
  <div className="flex h-full flex-col">
    <div className={cartao}><p className="text-xs text-neutral-400">Horário mais movimentado</p><p className="text-3xl font-bold text-emerald-300">18h</p></div>
    <div className="mt-3 flex min-h-0 flex-1 gap-1.5">
      {horas.map(([h, v], i) => (
        <div key={h} className="flex flex-1 flex-col items-center gap-1">
          <div className="flex w-full flex-1 items-end">
            <motion.div className={`w-full rounded-full ${v === 100 ? 'bg-emerald-400 shadow-lg shadow-emerald-400/50' : 'bg-gradient-to-t from-white/10 to-white/30'}`} initial={{ height: 0 }} animate={{ height: `${v}%` }} transition={{ ...mola, delay: i * 0.07 }} />
          </div>
          <span className="text-[10px] text-neutral-500">{h}</span>
        </div>
      ))}
    </div>
  </div>
);

const telas = [Fila, Cadeira, Comissoes, Pico];

export const Plataforma: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const visivel = useInView(ref, { amount: 0.4 });
  const parado = useReducedMotion();
  const [ativo, setAtivo] = useState(0);
  const Tela = telas[ativo];

  return (
    <section ref={ref} className="mt-24">
      <div className="text-center">
        <h2 className="text-3xl font-bold sm:text-5xl">Por dentro da plataforma</h2>
        <p className="mt-3 text-neutral-400">{abas[ativo].texto}</p>
      </div>

      <div role="group" aria-label="Telas da plataforma" className="mt-8 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {abas.map((a, i) => (
          <button key={a.titulo} type="button" aria-pressed={i === ativo} onClick={() => setAtivo(i)}
            className="relative overflow-hidden rounded-2xl border border-white/10 px-3 py-3 text-sm font-semibold">
            {i === ativo && <motion.span layoutId="aba-ativa" className="absolute inset-0 bg-white/10" transition={mola} />}
            <span className={`relative ${i === ativo ? 'text-white' : 'text-neutral-500'}`}>{a.titulo}</span>
            {i === ativo && visivel && !parado && (
              <motion.span key={ativo} className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-emerald-400" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
                transition={{ duration: DURACAO / 1000, ease: 'linear' }} onAnimationComplete={() => setAtivo((v) => (v + 1) % abas.length)} />
            )}
          </button>
        ))}
      </div>

      <motion.div className="relative mx-auto mt-6 max-w-2xl" initial={parado ? false : { opacity: 0, y: 60, rotateX: 18 }} whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
        viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} style={{ transformPerspective: 1200 }}>
        <div aria-hidden className="absolute -inset-6 rounded-[3rem] bg-emerald-500/20 blur-3xl" />
        <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-neutral-950 shadow-2xl">
          <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
            {['bg-red-400', 'bg-amber-300', 'bg-emerald-400'].map((c) => <span key={c} className={`h-2.5 w-2.5 rounded-full ${c}`} />)}
            <span className="ml-auto text-xs text-neutral-500">Demonstração</span>
          </div>
          <div className="h-[24rem] overflow-hidden p-3 sm:p-5">
            <AnimatePresence mode="wait">
              <motion.div key={ativo} className="h-full" initial={{ opacity: 0, scale: 0.96, filter: 'blur(8px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }} transition={{ duration: 0.35 }}>
                {visivel && <Tela />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </section>
  );
};
