import React, { useRef, useState } from 'react';
import { motion, useMotionValueEvent, useScroll } from 'framer-motion';

// zoom: ponto da captura que fica em destaque em cada passo
const passos = [
  { titulo: 'Fila ao vivo', texto: 'Tempo de espera e tamanho da fila num olhar.', tela: 'queue', zoom: '0%' },
  { titulo: 'Quem está na cadeira', texto: 'Finalize o atendimento ou devolva para a fila.', tela: 'queue', zoom: '100%' },
  { titulo: 'Comissões', texto: 'Quanto entrou e quanto cabe a cada profissional.', tela: 'reports', zoom: '15%' },
  { titulo: 'Sinais do período', texto: 'Horário de pico, dia mais forte e quem não voltou.', tela: 'reports', zoom: '85%' },
];

export const Plataforma: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const [ativo, setAtivo] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  useMotionValueEvent(scrollYProgress, 'change', (v) => setAtivo(Math.max(0, Math.min(passos.length - 1, Math.floor(v * passos.length)))));
  const passo = passos[ativo];
  // no celular o recorte é maior, para dar para ler
  const celular = window.innerWidth < 1024;
  const x = celular ? '44%' : '100%';

  return (
    <section ref={ref} className="relative mt-24 h-[320svh]">
      <div className="sticky top-16 flex h-[calc(100svh-4rem)] flex-col justify-center gap-6 lg:grid lg:grid-cols-[1fr_1.7fr] lg:content-center lg:items-center lg:gap-10">
        <div>
          <h2 className="text-3xl font-bold">Por dentro da plataforma</h2>
          <ul className="mt-6 flex gap-2 lg:flex-col">
            {passos.map((p, i) => (
              <li key={p.titulo} className={`h-1.5 flex-1 overflow-hidden rounded-full transition-all lg:h-auto lg:rounded-2xl lg:p-4 ${i === ativo ? 'bg-emerald-400 lg:bg-white lg:text-black' : 'bg-white/15 lg:bg-white/5'}`}>
                <span className="hidden font-semibold lg:block">{p.titulo}</span>
              </li>
            ))}
          </ul>
          <motion.div key={passo.titulo} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-4 min-h-[5rem]">
            <p className="text-xl font-semibold lg:hidden">{passo.titulo}</p>
            <p className="text-neutral-400">{passo.texto}</p>
          </motion.div>
        </div>
        <div className="relative aspect-[4/3] max-h-[55svh] w-full overflow-hidden rounded-3xl border border-white/15 bg-neutral-900 shadow-2xl shadow-emerald-500/10">
          {['queue', 'reports'].map((tela) => (
            <motion.img key={tela} src={`/screenshots/${tela}-real.webp`} alt={`Tela da plataforma: ${passo.titulo}`} aria-hidden={tela !== passo.tela}
              className="absolute inset-0 h-full w-full object-cover" style={{ transformOrigin: `${x} ${passo.tela === tela ? passo.zoom : '50%'}`, transition: 'transform-origin .8s ease' }}
              initial={false} animate={{ opacity: tela === passo.tela ? 1 : 0, scale: celular ? 1.8 : 1.25 }} transition={{ duration: 0.6 }} />
          ))}
        </div>
      </div>
    </section>
  );
};
