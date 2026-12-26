import React from 'react';
import type { OutreachOverview } from '../../../infra/adminOutreachApi';

export type Step = 'connect' | 'contacts' | 'campaigns' | 'messages';

export function Guide({ overview, onGo }: { overview: OutreachOverview; onGo: (step: Step) => void }) {
  const { dailyLimit, windowStartHour, windowEndHour } = overview.limits;
  const steps: { title: string; text: string; go?: Step; action?: string; done?: boolean }[] = [
    { title: 'Conecte o WhatsApp de divulgação', text: 'Use um chip só para isso. Se a tela já mostrar “Número conectado”, toque em “Reativar o recebimento de respostas”.', go: 'connect', action: 'Abrir conexão', done: overview.instance.state === 'open' },
    { title: 'Coloque os contatos', text: 'Digite um por um ou envie planilhas (.xlsx, .csv) ou contatos do celular (.vcf). Use só quem tem algum vínculo ou interesse.', go: 'contacts', action: 'Abrir contatos', done: Object.values(overview.leads).some((n) => (n ?? 0) > 0) },
    { title: 'Teste com o seu número', text: 'Em Campanhas, abra Testar mensagem. O teste usa o conteúdo salvo da categoria ativa.', go: 'campaigns', action: 'Abrir campanhas' },
    { title: 'Envie a lista', text: `Na importação, confira a categoria e a opção de começar a enviar. O limite é de ${dailyLimit} por dia, das ${windowStartHour}h às ${windowEndHour}h nos dias indicados no topo.` },
    { title: 'Troque de categoria', text: 'Em Mensagens, selecione a categoria e confirme a ativação. As outras categorias ficarão em espera.', go: 'messages', action: 'Abrir mensagens' },
    { title: 'Acompanhe e responda', text: 'Quem responder aparece como “Respondeu”. Continue a conversa pelo WhatsApp do chip.', go: 'contacts', action: 'Ver respostas' },
  ];

  return (
    <details className="rounded-2xl border border-border px-3">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">Como usar (passo a passo)</summary>
      <div className="space-y-4 pb-3">
        <p className="text-sm text-text-muted"><strong>Contato</strong> é quem recebe. <strong>Categoria</strong> é o ramo, como Barbearia, e define textos e fotos. <strong>Campanha</strong> é o envio para os contatos de uma categoria.</p>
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
      </div>
    </details>
  );
}
