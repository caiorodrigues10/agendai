import React, { useEffect, useRef } from 'react';
import { SuccessCheck } from '../../components/ui/SuccessCheck';

interface SubscriptionSuccessProps {
  planName: string;
  price: string;
  cycle: 'MONTHLY' | 'YEARLY';
  trial: boolean;
  onContinue: () => void;
}

const COLORS = ['bg-accent', 'bg-success', 'bg-warning'];
const PIECES = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  const distance = i % 2 ? 76 : 112;
  return {
    color: COLORS[i % COLORS.length],
    style: {
      '--x': `${Math.round(Math.cos(angle) * distance)}px`,
      '--y': `${Math.round(Math.sin(angle) * distance)}px`,
      '--r': `${i * 47}deg`,
    } as React.CSSProperties,
  };
});

/** Tela exibida quando o pagamento ou o cadastro do cartão é confirmado. */
export const SubscriptionSuccess: React.FC<SubscriptionSuccessProps> = ({
  planName,
  price,
  cycle,
  trial,
  onContinue,
}) => {
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Leva o foco (e a rolagem) ao título: no celular o botão de pagar fica no fim do formulário.
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <div className="sub-success-card overflow-hidden rounded-3xl border border-success/40 bg-surface px-6 py-10 text-center">
      <div className="relative mx-auto w-20">
        <SuccessCheck />
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-10">
          {PIECES.map((piece, i) => (
            <span key={i} className={`sub-success__piece ${piece.color}`} style={piece.style} />
          ))}
        </div>
      </div>

      <h1 ref={titleRef} tabIndex={-1} className="sub-success__rise sub-success__title text-2xl font-bold">
        {trial ? 'Trial liberado!' : 'Assinatura ativa!'}
      </h1>
      <p className="sub-success__rise mt-2 text-sm text-text-secondary">
        {trial
          ? 'Você tem 30 dias de Pro. A cobrança só acontece depois do trial.'
          : 'Pagamento confirmado. Seu plano já está valendo.'}
      </p>

      <dl className="sub-success__rise sub-success__rise--late mx-auto my-6 flex max-w-xs items-center justify-between gap-4 rounded-2xl border border-dashed border-border-strong bg-bg px-4 py-3 text-left">
        <div className="min-w-0">
          <dt className="text-xs text-text-muted">Plano</dt>
          <dd className="truncate font-bold">{planName}</dd>
        </div>
        <div className="shrink-0 text-right">
          <dt className="text-xs text-text-muted">{cycle === 'YEARLY' ? 'Por ano' : 'Por mês'}</dt>
          <dd className="font-bold text-accent">{price}</dd>
        </div>
      </dl>

      <button
        type="button"
        onClick={onContinue}
        className="sub-success__rise sub-success__rise--late w-full max-w-xs rounded-xl bg-accent px-6 py-3 text-sm font-bold text-accent-fg transition-colors hover:bg-accent-hover"
      >
        Ir para o painel
      </button>
    </div>
  );
};
