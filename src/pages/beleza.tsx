import React from 'react';
import { useLocation } from 'react-router-dom';
import { LuBrush, LuFlower2, LuHeart, LuScissors, LuSparkles } from 'react-icons/lu';

export const ROTA_BELEZA = '/beleza';
export const useBeleza = () => useLocation().pathname === ROTA_BELEZA;

export const categoriasBeleza = [
  ['cabeleireiro', 'Cabeleireiro', 'Corte + escova'],
  ['manicure', 'Manicure', 'Unhas em gel'],
  ['pedicure', 'Pedicure', 'Spa dos pés'],
] as const;

const icones = [LuScissors, LuSparkles, LuHeart, LuFlower2, LuBrush];

export const FundoBeleza: React.FC = () => (
  <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
    <div className="lp-aurora absolute -inset-1/4" />
    {Array.from({ length: 14 }, (_, i) => {
      const Icone = icones[i % icones.length];
      return (
        <Icone key={i} className="lp-sobe absolute text-emerald-300"
          style={{ left: `${(i * 37) % 97}%`, width: 16 + (i % 4) * 8, height: 16 + (i % 4) * 8, animationDuration: `${16 + (i % 5) * 4}s`, animationDelay: `-${i * 2.3}s` }} />
      );
    })}
  </div>
);

const esmaltes = [['Vermelho clássico', '#c8102e'], ['Rosa chiclete', '#ff5fa2'], ['Nude', '#d9a08b'], ['Vinho', '#6d1030'], ['Coral', '#ff6f61'], ['Pink neon', '#ff1f8f'], ['Francesinha', '#f8e1e4'], ['Ameixa', '#5b2a4e']] as const;

/** Cartela de esmaltes que desliza pela página. */
export const Cartela: React.FC = () => (
  <section className="mt-32">
    <h2 className="text-3xl font-bold">Do corte à esmaltação, tudo com hora marcada</h2>
    <p className="mt-2 text-neutral-400">A cliente escolhe o serviço, a profissional e o horário pelo seu link.</p>
    <div className="mt-8 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
      <ul className="lp-faixa flex w-max py-4">
        {[...esmaltes, ...esmaltes, ...esmaltes, ...esmaltes].map(([nome, cor], i) => (
          <li key={i} aria-hidden={i >= esmaltes.length} className="mr-6 w-24 text-center text-xs text-neutral-300">
            <span className="lp-unha mx-auto block h-36 w-20" style={{ backgroundColor: cor }} />
            <span className="mt-3 block">{nome}</span>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
