import React from 'react';
import {
  LuCheck as Check,
  LuChevronRight as ChevronRight,
  LuRocket as Rocket,
} from 'react-icons/lu';

interface Props {
  progress: number;
  onNavigate: (tab: string) => void;
}

export const ActivationChecklist: React.FC<Props> = ({ progress, onNavigate }) => {
  return (
    <section className="rounded-xl border border-accent/40 bg-surface p-4" aria-labelledby="activation-title">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent"><Rocket size={20} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Configuração inicial</p>
          <h2 id="activation-title" className="mt-1 font-bold text-text-primary">Seu estabelecimento está {progress}% pronto</h2>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-bg"><div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} /></div>
        </div>
        <button type="button" onClick={() => onNavigate('onboarding')} className="flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-accent px-3 text-xs font-bold text-accent-fg">Continuar <ChevronRight size={15} /></button>
      </div>
      <p className="mt-3 flex items-center gap-1 text-xs text-text-muted"><Check size={14} /> Você pode concluir depois sem perder o progresso.</p>
    </section>
  );
};
