import React, { useState } from 'react';
import { autoSend } from './autoSend';
import { useCategories } from './useCategories';
import { card, primary, type TabProps } from './shared';

export function StartSending({ busy, ask }: Pick<TabProps, 'busy' | 'run' | 'ask'>) {
  const { active } = useCategories();
  const [result, setResult] = useState('');
  if (!active.id || active.running || active.paused || !active.newCount) return null;
  return (
    <div className={card}>
      <h2 className="text-lg font-bold">Nova campanha</h2>
      <p className="text-sm">Envia a mensagem de <strong>{active.name}</strong> para os contatos novos dessa categoria.</p>
      <button type="button" className={primary} disabled={busy || !active.id} onClick={() => ask({
        title: 'Iniciar campanha em ' + active.name + '?',
        message: 'O envio usará a mensagem salva e os contatos novos dessa categoria, respeitando o horário e a cota diária.',
        run: async () => { setResult(await autoSend(active.id)); },
      })}>Iniciar campanha</button>
      {result && <p role="status" className="text-sm">{result}</p>}
    </div>
  );
}
