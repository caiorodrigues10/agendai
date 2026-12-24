import React from 'react';
import { card } from './shared';

// Texto e imagem que o back-end envia sozinho (módulo outreach). Se mudarem lá, atualize aqui.
export function ReadyKit() {
  return (
    <section className={card}>
      <h2 className="text-lg font-bold">O que o sistema envia sozinho</h2>
      <h3 className="text-sm font-bold">Anexada junto com a sua mensagem</h3>
      <img src="/divulgacao/apresentacao.png" alt="Imagem de apresentação" loading="lazy" className="h-48 self-start rounded-xl border border-border" />
      <h3 className="text-sm font-bold">Para quem demonstrar interesse, uma única vez</h3>
      <p className="rounded-2xl bg-surface-2 p-3 text-sm">Que bom! 😊 Olha mais um pouco do AgendaJá. O primeiro mês é grátis, depois é só R$ 15 por mês: https://agendaja.dev.br/</p>
    </section>
  );
}
