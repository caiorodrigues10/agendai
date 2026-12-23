import React, { useEffect, useState } from 'react';
import { LuBot as Bot } from 'react-icons/lu';

const Bar: React.FC<{ className: string }> = ({ className }) => (
  <div className={`rounded-full bg-surface-2 motion-safe:animate-pulse ${className}`} />
);

/** Esqueleto no formato do painel do assistente, com o robô "digitando". */
export const AssistantLoading: React.FC = () => {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="rounded-2xl border border-accent/30 bg-bg p-5 mb-4" role="status">
      <div className="flex items-end gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-accent-fg">
          <Bot size={22} aria-hidden />
        </div>
        <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-border bg-surface px-4 py-3.5" aria-hidden>
          {[0, 160, 320].map((delay) => (
            <span
              key={delay}
              className="h-2 w-2 rounded-full bg-accent motion-safe:animate-bounce"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </div>
      </div>

      <p className="mt-4 text-base font-bold text-text-primary">Consultando o assistente...</p>
      <p className="mt-1 text-sm text-text-muted">
        {slow
          ? 'Está demorando mais que o normal. O servidor pode estar iniciando.'
          : 'Só um instante.'}
      </p>

      <div className="mt-5 space-y-4" aria-hidden>
        {['w-2/3', 'w-1/2', 'w-3/4'].map((width) => (
          <div key={width} className="flex items-center gap-3">
            <Bar className="h-8 w-8 shrink-0" />
            <div className="flex-1 space-y-2">
              <Bar className="h-3 w-1/3" />
              <Bar className={`h-2.5 ${width}`} />
            </div>
          </div>
        ))}
        <div className="h-12 rounded-xl bg-accent/20 motion-safe:animate-pulse" />
      </div>
    </div>
  );
};
