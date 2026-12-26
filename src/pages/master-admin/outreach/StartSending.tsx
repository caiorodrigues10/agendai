import React, { useState } from 'react';
import { autoSend } from './autoSend';
import { useCategories } from './useCategories';
import { card, primary, type TabProps } from './shared';

export function StartSending({ busy, run }: Pick<TabProps, 'busy' | 'run'>) {
  const { active } = useCategories();
  const [result, setResult] = useState('');
  return (
    <div className={card}>
      <h2 className="text-lg font-bold">Ligar o envio</h2>
      <p className="text-sm">Envia a mensagem de <strong>{active.name}</strong> para os contatos novos dessa categoria.</p>
      <button type="button" className={primary} disabled={busy} onClick={() => void run(async () => { setResult(await autoSend(active.id)); })}>Ligar envio</button>
      {result && <p role="status" className="text-sm">{result}</p>}
    </div>
  );
}
