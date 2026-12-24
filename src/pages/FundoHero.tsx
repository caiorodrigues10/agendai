import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const CELULA = 72;
// [coluna a partir do centro, linha]: "horários" que acendem na grade, longe do texto
const horarios = [
  [3, 2],
  [6, 4],
  [2, 9],
  [8, 1],
  [-8, 2],
  [-6, 10],
];

const avisos = [
  { titulo: 'Novo agendamento', texto: 'Lucas, hoje às 09:00', posicao: 'left-[calc(50%-90px)] top-40' },
  { titulo: 'Fila ao vivo', texto: 'Ana é a próxima', posicao: 'left-[calc(50%+450px)] top-72' },
  { titulo: 'Avaliação', texto: '★★★★★', posicao: 'left-[calc(50%-50px)] top-[30rem]' },
];
// brilhos que se movem devagar atrás de tudo
const brilhos = [
  'left-[52%] top-10 h-96 w-96 bg-emerald-500/30',
  'left-[68%] top-56 h-80 w-80 bg-teal-400/25',
  'left-[8%] top-72 h-72 w-72 bg-emerald-700/25',
];

export const FundoHero: React.FC = () => {
  const parado = useReducedMotion();

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -bottom-10 -top-28 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden [mask-image:linear-gradient(to_bottom,black_65%,transparent)]"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_40%_55%_at_72%_45%,rgba(52,211,153,0.16),transparent_70%)]" />
      {brilhos.map((classe, i) => (
        <motion.div
          key={classe}
          className={`absolute rounded-full blur-3xl ${classe}`}
          animate={parado ? undefined : { x: [0, i % 2 ? -60 : 60, 0], y: [0, i % 2 ? 40 : -40, 0] }}
          transition={{ duration: 10 + i * 3, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
      {[420, 600, 800].map((lado, i) => (
        <motion.span
          key={lado}
          className="absolute left-[calc(50%+270px)] top-[25rem] rounded-full border border-emerald-400/20"
          style={{ width: lado, height: lado, marginLeft: -lado / 2, marginTop: -lado / 2 }}
          animate={parado ? undefined : { scale: [1, 1.05, 1], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 5, delay: i * 0.8, repeat: Infinity }}
        />
      ))}
      {avisos.map((aviso, i) => (
        <motion.div
          key={aviso.titulo}
          className={`absolute hidden rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm backdrop-blur lg:block ${aviso.posicao}`}
          animate={parado ? undefined : { y: [0, -12, 0] }}
          transition={{ duration: 4 + i, repeat: Infinity, ease: 'easeInOut' }}
        >
          <p className="font-semibold text-emerald-300">{aviso.titulo}</p>
          <p className="text-neutral-300">{aviso.texto}</p>
        </motion.div>
      ))}
      <div className="absolute inset-0 [mask-image:radial-gradient(ellipse_75%_70%_at_65%_40%,black,transparent)]">
        <div
          className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.08)_1px,transparent_1px)]"
          style={{ backgroundSize: `${CELULA}px ${CELULA}px`, backgroundPosition: 'center top' }}
        />
        {horarios.map(([coluna, linha], i) => (
          <motion.span
            key={`${coluna}:${linha}`}
            className="absolute bg-emerald-400/15"
            style={{
              width: CELULA - 1,
              height: CELULA - 1,
              left: `calc(50% + ${coluna * CELULA - CELULA / 2 + 1}px)`,
              top: linha * CELULA + 1,
            }}
            initial={{ opacity: parado ? 0.6 : 0 }}
            animate={parado ? undefined : { opacity: [0, 1, 0] }}
            transition={{ duration: 5, delay: i * 1.3, repeat: Infinity, repeatDelay: 2 }}
          />
        ))}
      </div>
    </div>
  );
};
