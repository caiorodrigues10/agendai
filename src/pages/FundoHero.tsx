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

export const FundoHero: React.FC = () => {
  const parado = useReducedMotion();

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -bottom-10 -top-28 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden [mask-image:linear-gradient(to_bottom,black_65%,transparent)]"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_40%_55%_at_72%_45%,rgba(52,211,153,0.16),transparent_70%)]" />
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
