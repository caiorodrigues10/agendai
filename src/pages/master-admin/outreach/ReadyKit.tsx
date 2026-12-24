import React from 'react';
import { card } from './shared';

// Textos e imagens que o back-end envia sozinho (módulo outreach). Se mudarem lá, atualize aqui.
export const READY_MESSAGE =
  '{Olá|Oi} {{nome}}! Aqui é do AgendaJá, um app de agendamento e gestão para salões e barbearias. Seus clientes marcam pelo link e você acompanha a agenda pelo celular. O primeiro mês é grátis. Quer conhecer? {{link}}';

const images = (numbers: number[]) => (
  <div className="flex gap-2 overflow-x-auto">
    {numbers.map((n) => (
      <img key={n} src={`/divulgacao/${n}.jpg`} alt={`Imagem de apresentação ${n}`} loading="lazy" className="h-48 rounded-xl border border-border" />
    ))}
  </div>
);

export function ReadyKit() {
  return (
    <section className={card}>
      <h2 className="text-lg font-bold">O que o sistema envia sozinho</h2>
      <h3 className="text-sm font-bold">Junto com a sua mensagem (quando não há link de imagem)</h3>
      {images([1])}
      <h3 className="text-sm font-bold">Para quem demonstrar interesse, uma única vez</h3>
      <p className="rounded-2xl bg-surface-2 p-3 text-sm">Que bom! 😊 Olha mais um pouco do AgendaJá. O primeiro mês é grátis, depois é só R$ 15 por mês: (link do site)</p>
      {images([2, 3, 4])}
      <h3 className="text-sm font-bold">No fim da sua mensagem</h3>
      <p className="text-sm text-text-muted">Um aviso para responder SAIR. Quem responder é bloqueado na hora e recebe a confirmação.</p>
    </section>
  );
}
