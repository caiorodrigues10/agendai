import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { LuMousePointer2 } from 'react-icons/lu';
import { Janela } from './PainelDemo';

// Capturas do próprio painel com dados de exemplo (public/painel)
// y = posição do item no menu capturado, em % da altura da imagem
const telas = [
  { nome: 'Agendamentos', arquivo: 'agendamentos', segundos: 10, y: 10.5, texto: 'A fila ao vivo e os horários marcados.' },
  { nome: 'Agenda', arquivo: 'agenda', segundos: 7, y: 18.2, texto: 'Os horários do dia, por profissional.' },
  { nome: 'Clientes', arquivo: 'clientes', segundos: 6, y: 26, texto: 'Cadastro, pacotes e histórico de cada cliente.' },
  { nome: 'Serviços', arquivo: 'servicos', segundos: 6, y: 41.5, texto: 'Preços e duração de cada serviço.' },
  { nome: 'Financeiro', arquivo: 'financeiro', segundos: 6, y: 54.4, texto: 'Caixa do dia, despesas e fiado.' },
];
type Tela = (typeof telas)[number];
const ALTURA_ITEM = 7.2;

// A captura sobe devagar, como quem rola a tela do painel
const Captura: React.FC<{ tela: Tela; rodando: boolean; parado: boolean }> = ({ tela, rodando, parado }) => {
  const caixa = useRef<HTMLDivElement>(null);
  const [distancia, setDistancia] = useState(0);
  const medir = (img: HTMLImageElement) => setDistancia(Math.max(0, img.offsetHeight - (caixa.current?.clientHeight ?? 0)));

  return (
    <motion.div ref={caixa} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
      className={`absolute inset-0 ${parado ? 'overflow-y-auto' : 'overflow-hidden'}`}>
      <motion.picture className="block" initial={{ y: 0 }} animate={{ y: rodando ? -distancia : 0 }}
        transition={{ delay: 1.2, duration: tela.segundos - 2.4, ease: 'easeInOut' }}>
        <source media="(min-width: 768px)" srcSet={`/painel/${tela.arquivo}.webp`} />
        <img src={`/painel/${tela.arquivo}-celular.webp`} alt={`Tela ${tela.nome} do painel, com dados de exemplo`}
          loading="lazy" className="w-full" onLoad={(e) => medir(e.currentTarget)} />
      </motion.picture>
    </motion.div>
  );
};

export const Plataforma: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const visivel = useInView(ref, { amount: 0.4 });
  const parado = useReducedMotion();
  const [ativo, setAtivo] = useState(0);
  const tela = telas[ativo];
  const rodando = visivel && !parado;
  const barra = rodando && (
    <motion.span key={ativo} className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-emerald-400" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
      transition={{ duration: tela.segundos, ease: 'linear' }} />
  );

  // uma só troca automática, para o computador e o celular
  useEffect(() => {
    if (!rodando) return;
    const t = setTimeout(() => setAtivo((v) => (v + 1) % telas.length), tela.segundos * 1000);
    return () => clearTimeout(t);
  }, [rodando, ativo, tela.segundos]);

  return (
    <section ref={ref} className="mt-24">
      <h2 className="text-center text-3xl font-bold sm:text-5xl">O dia inteiro em uma tela</h2>
      <p aria-live="off" className="mt-3 text-center text-neutral-400">{tela.texto}</p>
      <div className="mt-10">
        <Janela endereco="agendaja.dev.br/app">
          <div className="bg-[#0f1110]">
            <div role="group" aria-label="Telas da plataforma" className="flex gap-1 overflow-x-auto border-b border-white/10 p-3 md:hidden">
              {telas.map((t, i) => (
                <button key={t.nome} type="button" aria-pressed={i === ativo} onClick={() => setAtivo(i)}
                  className={`relative min-h-11 shrink-0 overflow-hidden rounded-xl px-3 text-sm ${i === ativo ? 'bg-emerald-400/15 font-semibold text-emerald-300' : 'text-neutral-400'}`}>
                  {t.nome}{i === ativo && barra}
                </button>
              ))}
            </div>
            <picture>
              <source media="(min-width: 768px)" srcSet="/painel/topo.webp" />
              <img src="/painel/topo-celular.webp" alt="" loading="lazy" className="w-full" />
            </picture>
            <div className="flex h-[34rem] md:aspect-[1280/697] md:h-auto">
              <div className="relative hidden h-full w-[23.125%] shrink-0 md:block">
                <img src={`/painel/menu-${tela.arquivo}.webp`} alt="" className="w-full" />
                {telas.map((t, i) => (
                  <button key={t.nome} type="button" aria-label={t.nome} aria-pressed={i === ativo} onClick={() => setAtivo(i)}
                    style={{ top: `${t.y}%`, height: `${ALTURA_ITEM}%` }}
                    className="absolute left-[15%] w-[72%] overflow-hidden rounded-xl hover:bg-white/5">
                    {i === ativo && barra}
                  </button>
                ))}
                <motion.span aria-hidden className="pointer-events-none absolute left-[80%]" initial={false} animate={{ top: `${tela.y + 2.5}%` }} transition={{ duration: 0.5, ease: 'easeInOut' }}>
                  <LuMousePointer2 className="h-5 w-5 fill-black text-white" />
                </motion.span>
              </div>
              <div className="relative min-w-0 flex-1 overflow-hidden">
                <AnimatePresence initial={false}><Captura key={tela.nome} tela={tela} rodando={rodando} parado={Boolean(parado)} /></AnimatePresence>
              </div>
            </div>
          </div>
        </Janela>
      </div>
    </section>
  );
};
