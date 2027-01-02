import React from 'react';
import { LuCheck as Check } from 'react-icons/lu';

/** 2.5 = modalidades: só existe para salão de beleza, entre o segmento e o negócio. */
export type RegisterStep = 1 | 2 | 2.5 | 3;

export interface RegisterStepItem {
  step: RegisterStep;
  label: string;
}

/** Rótulos curtos do wizard de cadastro (3 passos). */
export const REGISTER_STEPS: RegisterStepItem[] = [
  { step: 1, label: 'Seus dados' },
  { step: 2, label: 'Segmento' },
  { step: 3, label: 'Seu negócio' },
];

export const REGISTER_STEPS_WITH_AREAS: RegisterStepItem[] = [
  REGISTER_STEPS[0],
  REGISTER_STEPS[1],
  { step: 2.5, label: 'Serviços' },
  REGISTER_STEPS[2],
];

interface RegisterStepperProps {
  current: RegisterStep;
  steps?: RegisterStepItem[];
  /** Só etapas já concluídas podem ser clicadas (voltar); nunca pula para frente. */
  onStepClick?: (step: RegisterStep) => void;
}

/**
 * Indicador de progresso do cadastro: bolinha com check na etapa concluída,
 * verde no passo atual, "Etapa X de 3" para leitores de tela. Sem pular para
 * frente — o clique só existe em passos concluídos.
 */
export const RegisterStepper: React.FC<RegisterStepperProps> = ({
  current,
  steps = REGISTER_STEPS,
  onStepClick,
}) => {
  const position = steps.findIndex(item => item.step === current);
  const progress = position / (steps.length - 1);
  const inset = 50 / steps.length;
  const compact = steps.length > 3;

  return (
    <nav aria-label="Etapas do cadastro" className="relative mb-6 w-full px-2">
      <div aria-hidden className="absolute top-4 h-px bg-border" style={{ left: `${inset}%`, right: `${inset}%` }} />
      <div
        aria-hidden
        className="absolute top-4 h-px bg-accent transition-all duration-500"
        style={{ left: `${inset}%`, width: `${(100 - inset * 2) * progress}%` }}
      />
      <ol className="relative flex flex-wrap items-start justify-between">
        {steps.map((item, index) => {
          const complete = current > item.step;
          const active = current === item.step;
          const clickable = complete && !!onStepClick;
          const body = (
            <>
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-black transition-all ${
                  active || complete
                    ? 'border-accent bg-accent text-accent-fg shadow-[0_0_20px_color-mix(in_srgb,var(--ag-accent)_28%,transparent)]'
                    : 'border-border bg-bg text-text-muted'
                }`}
              >
                {complete ? <Check size={14} /> : index + 1}
              </div>
              <span
                className={`max-w-full break-words text-center font-bold uppercase ${
                  compact ? 'text-[10px] sm:text-xs sm:tracking-wider' : 'text-xs tracking-wider'
                } ${
                  active ? 'text-text-primary' : 'text-text-muted'
                }`}
              >
                {item.label}
              </span>
            </>
          );

          return (
            <li
              key={item.step}
              aria-current={active ? 'step' : undefined}
              className="flex min-w-0 flex-1 flex-col items-center gap-2"
            >
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onStepClick?.(item.step)}
                  className="flex min-w-0 max-w-full flex-col items-center gap-2 rounded-lg px-0.5 py-1 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 cursor-pointer"
                >
                  {body}
                </button>
              ) : (
                <div className="flex min-w-0 max-w-full flex-col items-center gap-2 px-0.5 py-1">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-center text-xs font-bold uppercase tracking-wider text-text-muted">
        Etapa {position + 1} de {steps.length}
      </p>
    </nav>
  );
};
