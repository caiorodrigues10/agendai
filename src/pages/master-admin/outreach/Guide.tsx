import React, { useState } from 'react';
import type { OutreachOverview } from '../../../infra/adminOutreachApi';
import { card, secondary } from './shared';

export type Step = 'connect' | 'contacts' | 'campaigns' | 'messages';

export function Guide({ overview, onGo }: { overview: OutreachOverview; onGo: (step: Step) => void }) {
  const [open, setOpen] = useState(() => overview.instance.state !== 'open' || !Object.values(overview.leads).some((n) => (n ?? 0) > 0));
  const { dailyLimit, windowStartHour, windowEndHour } = overview.limits;
  const steps: { title: string; text: string; go?: Step; action?: string; done?: boolean }[] = [
    { title: 'Conecte o WhatsApp de divulgação', text: 'Use um chip só para isso. Se a tela já mostrar “Número conectado”, toque em “Reativar o recebimento de respostas”.', go: 'connect', action: 'Abrir conexão', done: overview.instance.state === 'open' },
    { title: 'Coloque os contatos', text: 'Digite um por um ou envie planilhas (.xlsx, .csv) ou contatos do celular (.vcf). Use só quem tem algum vínculo ou interesse.', go: 'contacts', action: 'Abrir contatos', done: Object.values(overview.leads).some((n) => (n ?? 0) > 0) },
    { title: 'Teste com o seu número', text: 'Com “Começar a enviar” marcado, adicione só o seu número primeiro. A mensagem pronta sai sozinha. Confira se a foto e o texto chegaram.', go: 'contacts', action: 'Testar' },
    { title: 'Envie a lista', text: `Suba a planilha: o cadastro é automático e o envio liga sozinho com o WhatsApp conectado. Saem até ${dailyLimit} por dia, das ${windowStartHour}h às ${windowEndHour}h (por padrão, de segunda a sexta). Novos contatos entram na fila sozinhos.` },
    { title: 'Parar ou trocar a mensagem', text: 'Na aba Enviar você pode pausar o envio. O texto e as fotos são trocados na aba Mensagens.', go: 'campaigns', action: 'Abrir campanhas' },
    { title: 'Acompanhe e responda', text: 'Quem responder aparece como “Respondeu”. Continue a conversa pelo WhatsApp do chip.', go: 'contacts', action: 'Ver respostas' },
  ];

  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Como fazer uma divulgação</h2>
        <button type="button" className={secondary} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Ocultar' : 'Mostrar passo a passo'}</button>
      </div>
      {open && (
        <ol className="space-y-4">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${step.done ? 'bg-accent text-accent-fg' : 'bg-surface-2'}`}>{step.done ? '✓' : i + 1}</span>
              <div className="space-y-1 text-sm">
                <strong className="block text-base">{step.title}</strong>
                <p className="text-text-muted">{step.text}</p>
                {step.go && <button type="button" className="min-h-11 font-bold underline" onClick={() => step.go && onGo(step.go)}>{step.action}</button>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
