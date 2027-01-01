import { useBeleza } from './beleza';
import React, { useRef } from 'react';
import { useInView } from 'framer-motion';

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
  'left-[52%] top-10 h-96 w-96 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-emerald-500)_30%,transparent),transparent)]',
  'left-[68%] top-56 h-80 w-80 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-emerald-500)_25%,transparent),transparent)]',
  'left-[8%] top-72 h-72 w-72 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-emerald-500)_25%,transparent),transparent)]',
];

export const FundoHero: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const visivel = useInView(ref);
  const beleza = useBeleza();

  return (
    <div
      ref={ref}
      aria-hidden
      data-pausado={!visivel}
      className="data-[pausado=true]:[&_*]:![animation-play-state:paused] pointer-events-none absolute -bottom-10 -top-28 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden [mask-image:linear-gradient(to_bottom,black_65%,transparent)]"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_40%_55%_at_72%_45%,color-mix(in_srgb,var(--color-emerald-500)_16%,transparent),transparent_70%)]" />
      {brilhos.map((classe, i) => (
        <div
          key={classe}
          className={`lp-deriva absolute rounded-full ${classe}`}
          style={{ '--t': `${10 + i * 3}s`, '--x': i % 2 ? '-60px' : '60px', '--y': i % 2 ? '40px' : '-40px' } as React.CSSProperties}
        />
      ))}
      {[420, 600, 800].map((lado, i) => (
        <span
          key={lado}
          className="lp-pulso absolute left-[calc(50%+270px)] top-[25rem] rounded-full border border-emerald-400/20"
          style={{ width: lado, height: lado, marginLeft: -lado / 2, marginTop: -lado / 2, animationDelay: `${i * 0.8}s` }}
        />
      ))}
      {avisos.map((aviso, i) => (
        <div
          key={aviso.titulo}
          className={`lp-flutua absolute hidden rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm lg:block ${aviso.posicao}`}
          style={{ '--t': `${4 + i}s` } as React.CSSProperties}
        >
          <p className="font-semibold text-emerald-300">{aviso.titulo}</p>
          <p className="text-neutral-300">{beleza ? aviso.texto.replace('Lucas', 'Carla') : aviso.texto}</p>
        </div>
      ))}
      <div className="absolute inset-0 [mask-image:radial-gradient(ellipse_75%_70%_at_65%_40%,black,transparent)]">
        <div
          className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.08)_1px,transparent_1px)]"
          style={{ backgroundSize: `${CELULA}px ${CELULA}px`, backgroundPosition: 'center top' }}
        />
        {horarios.map(([coluna, linha], i) => (
          <span
            key={`${coluna}:${linha}`}
            className="lp-acende absolute bg-emerald-400/15"
            style={{
              width: CELULA - 1,
              height: CELULA - 1,
              left: `calc(50% + ${coluna * CELULA - CELULA / 2 + 1}px)`,
              top: linha * CELULA + 1,
              animationDelay: `${i * 1.3}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
};
