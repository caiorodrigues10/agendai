import React from 'react';
import { motion } from 'framer-motion';
import { Conversas } from './Conversas';
import { Plataforma } from './Plataforma';

export const banner = (slug: string) => `/categorias/${slug}-banner.webp`;
export const logo = (slug: string) => `/categorias/${slug}-logo.webp`;

export const Vitrine: React.FC<{ slugs: readonly (readonly [string, string])[] }> = ({ slugs }) => {
  const comLogo = slugs.filter(([slug]) => slug !== 'advocacia');
  const meio = Math.ceil(comLogo.length / 2);
  const fileiras = [comLogo.slice(0, meio), comLogo.slice(meio)];

  return (
    <>
      <Plataforma />

      <Conversas />

      <section className="mt-32">
        <h2 className="text-3xl font-bold">Sua logo na frente do cliente</h2>
        <p className="mt-2 text-neutral-400">Exemplos de logo para cada tipo de negócio.</p>
        <div className="mt-8 space-y-4 overflow-hidden py-2 [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
          {fileiras.map((fileira, f) => (
            <motion.div key={f} className="flex w-max" animate={{ x: f === 0 ? ['0%', '-50%'] : ['-50%', '0%'] }} transition={{ duration: 30, ease: 'linear', repeat: Infinity }}>
              {[...fileira, ...fileira].map(([slug, nome], i) => (
                <img key={`${slug}-${i}`} src={logo(slug)} alt={i < fileira.length ? `Logo de exemplo: ${nome}` : ''} className="mr-4 h-28 w-44 shrink-0 rounded-2xl object-cover sm:h-36 sm:w-56" />
              ))}
            </motion.div>
          ))}
        </div>
      </section>
    </>
  );
};
