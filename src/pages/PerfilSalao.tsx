import { useBeleza } from './beleza';
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { banner, logo } from './Vitrine';

const cores = [['Verde', '#2CB58A'], ['Dourado', '#D4A63A'], ['Rosa', '#E86A9A'], ['Azul', '#4A8CF7'], ['Roxo', '#9B6CF0'], ['Vermelho', '#E5564B']] as const;
const fundos = [['Escuro', '#0F1110', '#1B1F1D', '#F2F5F3'], ['Claro', '#F4F5F4', '#FFFFFF', '#141816']] as const;
const artes = [['barbearia', 'Barbearia', 'Corte + barba'], ['manicure', 'Studio de unhas', 'Unhas em gel'], ['spa', 'Espaço spa', 'Massagem relaxante'], ['petshop', 'Pet shop', 'Banho e tosa'], ['tatuagem', 'Estúdio de tattoo', 'Sessão de tattoo']] as const;
const artesBeleza = [['cabeleireiro', 'Salão de cabelo', 'Corte + escova'], ['manicure', 'Studio de unhas', 'Unhas em gel'], ['pedicure', 'Espaço dos pés', 'Spa dos pés']] as const;
const mola = { type: 'spring' as const, stiffness: 220, damping: 22 };

export const PerfilSalao: React.FC = () => {
  const beleza = useBeleza();
  const lista: readonly (readonly [string, string, string])[] = beleza ? artesBeleza : artes;
  const ref = useRef<HTMLElement>(null);
  const visivel = useInView(ref, { amount: 0.25 });
  const parado = useReducedMotion();
  const [{ cor, fundo, arte }, setTema] = useState({ cor: beleza ? 2 : 1, fundo: 0, arte: 0 });
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || parado || !visivel) return;
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      setTema((v) => n % 3 === 1 ? { ...v, cor: (v.cor + 1) % cores.length } : n % 3 === 2 ? { ...v, arte: (v.arte + 1) % lista.length } : { ...v, fundo: 1 - v.fundo });
    }, 1800);
    return () => clearInterval(t);
  }, [auto, parado, visivel, lista.length]);
  const mudar = (parte: Partial<{ cor: number; fundo: number; arte: number }>) => { setAuto(false); setTema((v) => ({ ...v, ...parte })); };

  const destaque = cores[cor][1];
  const [, bg, superficie, texto] = fundos[fundo];
  const [slug, nome, servico] = lista[arte];
  const botao = (ativo: boolean) => `rounded-full border px-4 py-2 text-sm transition ${ativo ? 'border-white bg-white font-semibold text-black' : 'border-white/20 text-neutral-400'}`;

  return (
    <section ref={ref} className="mt-24 grid items-center gap-10 lg:grid-cols-2">
      <motion.div initial={{ opacity: 0, x: -40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
        <h2 className="text-3xl font-bold sm:text-5xl">Um link seu, com a cara do seu salão</h2>
        <p className="mt-3 text-neutral-400">Troque cor, banner e logo e veja na hora como o cliente enxerga.</p>
        <p className="mt-7 text-sm font-semibold">Cor do tema</p>
        <div className="mt-3 flex flex-wrap gap-3">
          {cores.map(([n, c], i) => (
            <motion.button key={c} type="button" aria-label={n} aria-pressed={i === cor} onClick={() => mudar({ cor: i })} animate={{ scale: i === cor ? 1.2 : 1 }} whileTap={{ scale: 0.9 }}
              className={`h-10 w-10 rounded-full border-4 ${i === cor ? 'border-white' : 'border-transparent'}`} style={{ backgroundColor: c }} />
          ))}
        </div>
        <p className="mt-7 text-sm font-semibold">Fundo</p>
        <div className="mt-3 flex gap-2">{fundos.map(([n], i) => <button key={n} type="button" aria-pressed={i === fundo} className={botao(i === fundo)} onClick={() => mudar({ fundo: i })}>{n}</button>)}</div>
        <p className="mt-7 text-sm font-semibold">Banner e logo</p>
        <div className="mt-3 flex flex-wrap gap-3">
          {lista.map(([s, n], i) => (
            <motion.button key={s} type="button" aria-label={n} aria-pressed={i === arte} onClick={() => mudar({ arte: i })} whileHover={{ y: -4 }} whileTap={{ scale: 0.9 }}
              className={`h-14 w-14 overflow-hidden rounded-2xl border-2 ${i === arte ? 'border-white' : 'border-transparent opacity-60'}`}>
              <img src={logo(s)} alt="" loading="lazy" className="h-full w-full object-cover" />
            </motion.button>
          ))}
        </div>
      </motion.div>

      <motion.div className="relative mx-auto w-full max-w-sm" initial={{ opacity: 0, y: 60, rotateY: -20 }} whileInView={{ opacity: 1, y: 0, rotateY: 0 }} viewport={{ once: true }} transition={{ duration: 0.9 }} style={{ transformPerspective: 1100 }}>
        <div aria-hidden className="absolute -inset-10 opacity-50" style={{ background: `radial-gradient(closest-side, ${destaque}, transparent)` }} />
        <motion.div className="relative overflow-hidden rounded-[2rem] border border-white/15 pb-5 shadow-2xl" initial={false} animate={{ backgroundColor: bg, color: texto }} transition={{ duration: 0.6 }}>
          <div className="relative h-40 overflow-hidden">
            <AnimatePresence initial={false}>
              <motion.img key={slug} src={banner(slug)} alt={`Banner de ${nome}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover"
                initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: 'circle(100% at 50% 50%)' }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} />
            </AnimatePresence>
          </div>
          <motion.img key={slug} src={logo(slug)} alt="" loading="lazy" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0, borderColor: destaque }} transition={mola}
            className="relative mx-auto -mt-10 h-20 w-20 rounded-full border-4 object-cover" />
          <p className="mt-2 text-center text-lg font-bold">{nome}</p>
          <p className="text-center text-xs opacity-60">★ 4,9 · Aberto agora</p>
          <div className="mt-4 space-y-2 px-5">
            {[servico, 'Combo da casa'].map((s, i) => (
              <motion.p key={s} initial={false} animate={{ backgroundColor: superficie }} className="flex justify-between rounded-2xl p-3 text-sm">
                <span>{s}</span><motion.b animate={{ color: destaque }}>R$ {60 + i * 30}</motion.b>
              </motion.p>
            ))}
            <motion.p animate={{ backgroundColor: destaque }} className="rounded-2xl py-3 text-center text-sm font-bold text-black">Agendar horário</motion.p>
          </div>
        </motion.div>
        <p className="mt-3 text-center text-xs text-neutral-500">Prévia ilustrativa.</p>
      </motion.div>
    </section>
  );
};
