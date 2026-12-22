import React, { useState } from 'react';

const OPTIONS = [
  {
    icon: '🗓️',
    tab: 'Bot AgendaJá',
    from: 'Dono e equipe',
    to: 'Número do AgendaJá',
    message: 'agenda de hoje',
    reply: 'Aqui está a agenda de hoje.',
    note: 'Para cuidar do salão: ver a agenda e marcar horários.',
  },
  {
    icon: '🔐',
    tab: 'Bot do salão',
    from: 'Dono + 1 número',
    to: 'Número do salão',
    message: 'menu',
    reply: 'Escolha o que quer fazer.',
    note: 'Gestão no número do próprio salão. O segundo número só vê e marca a agenda.',
  },
  {
    icon: '💬',
    tab: 'Clientes',
    from: 'Seu cliente',
    to: 'Número do salão',
    message: 'quero agendar',
    reply: 'Claro! Vamos marcar seu horário.',
    note: 'Atendimento automático. Precisa do atendente de IA ligado, que você liga nesta mesma aba.',
  },
];

const QUESTIONS = [
  [
    'Posso conectar o meu próprio número como número do salão?',
    'Pode. Os clientes passam a agendar nele. Com o atendente de IA ligado, ele também pode responder contatos pessoais.',
  ],
  [
    'Conectei o meu número. Como faço a gestão?',
    'Cadastre-o como número do dono, ligue o bot e escreva "menu" na conversa consigo mesmo no WhatsApp.',
  ],
  [
    'O cliente consegue ver dados do salão?',
    'O bot de gestão só responde aos números cadastrados. Os demais caem no atendimento de clientes.',
  ],
];

const ANIMATION = `
@media (prefers-reduced-motion: no-preference) {
  .wa-step { animation: wa-in .4s ease-out both; }
  .wa-2 { animation-delay: .5s; }
  .wa-3 { animation-delay: 1.3s; }
}
@keyframes wa-in { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
`;

export const WhatsAppGuideCard: React.FC = () => {
  const [selected, setSelected] = useState(0);
  const option = OPTIONS[selected];

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <style>{ANIMATION}</style>
      <h3 className="mb-1 text-lg font-bold text-text-primary">Qual WhatsApp faz o quê?</h3>
      <p className="mb-3 text-sm text-text-secondary">Toque em uma opção e veja como funciona.</p>

      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map((item, index) => (
          <button
            key={item.tab}
            type="button"
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
            className={`rounded-xl border p-2 text-xs font-bold text-text-primary transition-colors ${
              index === selected ? 'border-accent bg-accent/10' : 'border-border'
            }`}
          >
            <span aria-hidden="true" className="block text-2xl">{item.icon}</span>
            {item.tab}
          </button>
        ))}
      </div>

      {/* a key reinicia a animação a cada troca de opção */}
      <div key={option.tab} className="mt-4">
        <div className="wa-step mb-3 flex items-center justify-center gap-2 text-center text-xs font-bold text-text-primary">
          <span className="rounded-full border border-border px-3 py-1">{option.from}</span>
          <span className="text-text-muted">escreve para</span>
          <span className="rounded-full border border-accent px-3 py-1">{option.to}</span>
        </div>
        <div className="mx-auto flex max-w-xs flex-col gap-2 rounded-2xl bg-bg p-3 text-sm">
          <p className="wa-step wa-2 self-end rounded-2xl bg-accent px-3 py-2 text-accent-fg">{option.message}</p>
          <p className="wa-step wa-3 self-start rounded-2xl bg-surface px-3 py-2 text-text-primary">{option.reply}</p>
        </div>
        <p className="mt-3 text-sm text-text-secondary">{option.note}</p>
      </div>

      <h4 className="mb-2 mt-4 text-sm font-bold text-text-primary">Dúvidas comuns</h4>
      {QUESTIONS.map(([question, answer]) => (
        <details key={question} className="border-t border-border py-2 text-sm">
          <summary className="cursor-pointer font-semibold text-text-primary">{question}</summary>
          <p className="mt-1 text-text-secondary">{answer}</p>
        </details>
      ))}
    </section>
  );
};
