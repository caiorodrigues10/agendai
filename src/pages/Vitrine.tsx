import React, { useRef } from 'react';
import { useInView } from 'framer-motion';
import { Conversas } from './Conversas';

export const banner = (slug: string) => `/categorias/${slug}-banner.webp`;
export const logo = (slug: string) => `/categorias/${slug}-logo.webp`;

export const Vitrine: React.FC<{ slugs: readonly (readonly [string, string])[] }> = ({ slugs }) => {
  const faixas = useRef<HTMLDivElement>(null);
  const visivel = useInView(faixas);
  const comLogo = slugs.filter(([slug]) => slug !== 'advocacia');
  const meio = Math.ceil(comLogo.length / 2);
  const fileiras = [comLogo.slice(0, meio), comLogo.slice(meio)];

  return (
    <>

      <Conversas />

      <section className="mt-32">
        <h2 className="text-3xl font-bold">Agenda Já serve para qualquer negócio</h2>
        <p className="mt-2 text-neutral-400">Barbearia, pet shop, clínica, lava jato e muito mais, com a sua logo na frente do cliente.</p>
        <div ref={faixas} data-pausado={!visivel} className="data-[pausado=true]:[&_*]:![animation-play-state:paused] mt-8 space-y-4 overflow-hidden py-2 [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
          {fileiras.map((fileira, f) => (
            <div key={f} className="lp-faixa flex w-max" style={{ animationDirection: f === 0 ? 'normal' : 'reverse' }}>
              {[...fileira, ...fileira].map(([slug, nome], i) => (
                <img key={`${slug}-${i}`} src={logo(slug)} loading="lazy" decoding="async" alt={i < fileira.length ? `Logo de exemplo: ${nome}` : ''} className="mr-4 h-28 w-44 shrink-0 rounded-2xl object-cover sm:h-36 sm:w-56" />
              ))}
            </div>
          ))}
        </div>
      </section>
    </>
  );
};
