import React from 'react';

export const Janela: React.FC<{ endereco: string; children: React.ReactNode }> = ({ endereco, children }) => (
  <div className="overflow-hidden rounded-3xl border border-white/15 bg-neutral-950 shadow-2xl shadow-emerald-500/20">
    <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
      {['bg-red-400', 'bg-amber-300', 'bg-emerald-400'].map((c) => <span key={c} className={`h-2.5 w-2.5 rounded-full ${c}`} />)}
      <span className="mx-auto rounded-lg bg-white/5 px-4 py-1 text-xs text-neutral-400">{endereco}</span>
      <span className="text-xs text-neutral-500">Demonstração</span>
    </div>
    {children}
  </div>
);
