import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ReservaDemo } from './ReservaDemo';

const catalogo: [string, [string, string][]][] = [["Barbearia", [["Balm para barba", "/produtos/barber-1.webp"], ["Óleo para barba", "/produtos/barber-2.webp"], ["Pomada modeladora", "/produtos/barber-3.webp"], ["Shampoo masculino", "/produtos/barber-4.webp"]]], ["Cílios", [["Escova de cílios", "/produtos/eyelash-1.webp"], ["Escovinha de cílios", "/produtos/eyelash-2.webp"], ["Removedor de cílios", "/produtos/eyelash-3.webp"], ["Sérum para cílios", "/produtos/eyelash-4.webp"]]], ["Manicure", [["Lixa e palito", "/produtos/nails-2.webp"], ["Kit de manutenção", "/produtos/nails-3.webp"], ["Óleo para cutículas", "/produtos/nails-4.webp"]]], ["Maquiagem", [["Máscara de cílios", "/produtos/makeup-1.webp"], ["Primer facial", "/produtos/makeup-2.webp"], ["Batom líquido", "/produtos/makeup-3.webp"], ["Paleta de sombras", "/produtos/makeup-4.webp"]]], ["Spa", [["Óleo corporal", "/produtos/spa-1.webp"], ["Kit de relaxamento", "/produtos/spa-2.webp"], ["Óleo de lavanda", "/produtos/spa-3.webp"], ["Vela aromática", "/produtos/spa-4.webp"]]], ["Pet shop", [["Antipulgas", "/produtos/petshop-1.webp"], ["Condicionador pet", "/produtos/petshop-2.webp"], ["Cortador de unhas", "/produtos/petshop-3.webp"], ["Escova desembaraçadora", "/produtos/petshop-4.webp"], ["Perfume pet", "/produtos/petshop-5.webp"], ["Shampoo pet", "/produtos/petshop-6.webp"]]], ["Lava jato", [["Cera líquida", "/produtos/jet-wash-1.webp"], ["Kit de limpeza interna", "/produtos/jet-wash-2.webp"], ["Pasta de pneu", "/produtos/jet-wash-3.webp"], ["Perfume automotivo", "/produtos/jet-wash-4.webp"]]], ["Mecânica", [["Filtro de ar", "/produtos/mechanics-1.webp"], ["Fluido de freio", "/produtos/mechanics-2.webp"], ["Óleo 5W30", "/produtos/mechanics-3.webp"], ["Limpador de bicos", "/produtos/mechanics-4.webp"]]], ["Tattoo", [["Piercing de titânio", "/produtos/tattoo-1.webp"], ["Pomada cicatrizante", "/produtos/tattoo-2.webp"], ["Protetor solar", "/produtos/tattoo-3.webp"], ["Sabonete líquido", "/produtos/tattoo-4.webp"]]]];

export const Produtos: React.FC = () => {
  const [aba, setAba] = useState(0);
  return (
    <section className="mt-32">
      <h2 className="text-3xl font-bold">O corte acaba, a venda continua</h2>
      <p className="mt-2 text-neutral-400">O cliente reserva o produto pela sua página e retira no balcão.</p>
      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {catalogo.map(([nome], i) => (
          <button key={nome} type="button" aria-pressed={i === aba} onClick={() => setAba(i)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${i === aba ? 'bg-white text-black' : 'bg-white/10 hover:bg-white/20'}`}>
            {nome}
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.ul key={aba} className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4" exit={{ opacity: 0 }}>
          {catalogo[aba][1].map(([nome, src], i) => (
            <motion.li key={src} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
              whileHover={{ y: -8 }} className="overflow-hidden rounded-3xl bg-white text-neutral-900">
              <img src={src} alt={nome} loading="lazy" className="aspect-square w-full object-contain p-2" />
              <p className="px-4 pb-4 text-sm font-semibold">{nome}</p>
            </motion.li>
          ))}
        </motion.ul>
      </AnimatePresence>
      <ReservaDemo />
    </section>
  );
};
