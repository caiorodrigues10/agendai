import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type Funnel as Data, type MinLevel } from '../../../infra/adminOutreachApi';
import { input } from './shared';

export const LEVEL_LABEL: Record<number, string> = { 3: 'Certeira', 2: 'Provável', 1: 'Sem confirmação', 0: 'Fechado' };

interface Props {
  channel?: string;
  canManage: boolean;
  level?: number;
  onLevel: (level?: number) => void;
}

/** Quantos contatos novos há em cada nível e quais recebem mensagem. */
export function Funnel({ channel, canManage, level, onLevel }: Props) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.resolve(api.funnel?.(channel)).then((d) => active && d && setData(d)).catch(() => active && setError('Não foi possível carregar o funil.'));
    return () => { active = false; };
  }, [channel]);

  if (!data) return error ? <p role="alert" className="text-sm text-text-muted">{error}</p> : null;

  const steps = [[3, data.counts.certeira], [2, data.counts.provavel], [1, data.counts.semConfirmacao], [0, data.counts.fechado]];
  const save = (min: MinLevel) => {
    setError('');
    api.saveFunnel(min, channel).then(setData).catch(() => setError('Não foi possível salvar o nível.'));
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map(([score, total]) => (
          <button key={score} type="button" aria-pressed={level === score} className={`rounded-xl border p-3 text-left ${level === score ? 'border-accent bg-surface-2' : 'border-border'}`} onClick={() => onLevel(level === score ? undefined : score)}>
            <strong className="block text-2xl">{total}</strong>
            <span className="text-xs text-text-muted">{LEVEL_LABEL[score]}</span>
          </button>
        ))}
      </div>
      <label className="block text-sm">
        Quem recebe mensagem (vale para todas as categorias)
        <select className={input} disabled={!canManage} value={data.minLevel} onChange={(e) => save(Number(e.target.value) as MinLevel)}>
          <option value={3}>Só certeiras</option>
          <option value={2}>Certeiras e prováveis</option>
          <option value={1}>Todos, menos fechados</option>
        </select>
      </label>
      {error && <p role="alert" className="text-sm text-text-muted">{error}</p>}
    </div>
  );
}
