import React from 'react';
import { adminOutreachApi as api } from '../../../infra/adminOutreachApi';
import { input, secondary, type TabProps } from './shared';
import { useCategories } from './useCategories';

/** Uma aba por número: o principal e cada categoria com número próprio. */
export function NumberTabs({ canManage, busy, ask, onChannel }: Omit<TabProps, 'run'> & { onChannel: (channel: string) => void }) {
  const { list, channel } = useCategories();
  const own = list.filter((c) => c.ownNumber);
  const available = list.filter((c) => !c.ownNumber && c.id !== 'global');
  const current = list.find((c) => c.id === channel);
  const tab = (selected: boolean) =>
    `min-h-11 shrink-0 snap-start border-b-2 px-4 text-sm font-bold transition-colors ${selected ? 'border-accent' : 'border-transparent text-text-muted'}`;

  const add = (id: string) => {
    const name = list.find((c) => c.id === id)?.name ?? id;
    ask({
      title: `Número próprio para ${name}?`,
      message: 'A categoria ganha conexão, fila e cota diária separadas. Depois, conecte um chip diferente na aba dela.',
      run: async () => { await api.addNumber(id); onChannel(id); },
    });
  };
  const remove = () => ask({
    title: `Remover o número de ${current?.name}?`,
    message: 'O número é desconectado e a categoria volta para o principal. Contatos, mensagens e histórico continuam salvos.',
    run: async () => { await api.removeNumber(channel); onChannel(''); },
  });

  return (
    <div className="space-y-2">
      <nav aria-label="Números de divulgação" className="flex snap-x overflow-x-auto overscroll-x-contain border-b border-border">
        <button type="button" className={tab(!channel)} aria-current={!channel ? 'page' : undefined} onClick={() => onChannel('')}>Número principal</button>
        {own.map((c) => (
          <button key={c.id} type="button" className={tab(channel === c.id)} aria-current={channel === c.id ? 'page' : undefined} onClick={() => onChannel(c.id)}>
            {c.name}{c.running ? ' (enviando)' : ''}
          </button>
        ))}
      </nav>
      {canManage && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          {channel && <button type="button" className={secondary} disabled={busy} onClick={remove}>Voltar a usar o número principal</button>}
          <select className={`${input} sm:max-w-xs`} aria-label="Adicionar número para uma categoria" value="" disabled={busy} onChange={(e) => add(e.target.value)}>
            <option value="" disabled>Adicionar número para…</option>
            {available.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
    </div>
  );
}
