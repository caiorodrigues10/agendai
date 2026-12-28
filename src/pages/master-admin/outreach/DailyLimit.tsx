import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type CategoryLimit } from '../../../infra/adminOutreachApi';
import { card, input, primary, type TabProps } from './shared';
import { useCategories } from './useCategories';

/** Quantas mensagens cada categoria pode enviar por dia. */
export function DailyLimit({ canManage, busy, run }: Omit<TabProps, 'ask'>) {
  const { list, channel, active } = useCategories();
  const [chosen, setChosen] = useState('');
  const category = channel || chosen || active.id;
  const [info, setInfo] = useState<(CategoryLimit & { category: string }) | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [typedNumber, setTypedNumber] = useState<string | null>(null);

  useEffect(() => {
    if (!category) return;
    let current = true;
    const load = () => {
      if (document.hidden) return;
      api.categoryLimit(category)
        .then((data) => { if (current) { setInfo({ ...data, category }); setFailed(false); } })
        .catch(() => { if (current) setFailed(true); });
    };
    load();
    const timer = window.setInterval(load, 15_000);
    return () => { current = false; window.clearInterval(timer); };
  }, [category]);

  if (!category) return null;
  const data = info?.category === category ? info : null;
  const value = typed ?? (data?.limit ?? '').toString();
  const max = data ? Math.min(data.limit ?? data.numberLimit, data.numberLimit) : 0;
  const percent = data ? (max ? Math.min(100, (data.sentToday / max) * 100) : 100) : 0;
  const save = () => run(async () => {
    const saved = await api.saveCategoryLimit(category, value === '' ? null : Number(value));
    setInfo({ ...saved, category });
    setTyped(null);
  }, 'Limite diário salvo.');

  const numberValue = typedNumber ?? String(data?.numberLimit ?? '');
  const saveNumber = () => run(async () => {
    const saved = await api.saveNumberLimit(category, Number(numberValue));
    setInfo({ ...saved, category });
    setTypedNumber(null);
  }, 'Limite do número salvo.');

  return (
    <section className={card} aria-label="Limite diário por categoria">
      <h2 className="text-lg font-bold">Limite por dia</h2>
      {!channel && (
        <select className={input} aria-label="Categoria do limite" value={category} onChange={(e) => { setChosen(e.target.value); setTyped(null); }}>
          {list.filter((c) => !c.ownNumber).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      )}
      {failed && <p role="alert" className="text-sm text-danger">Não foi possível consultar o limite.</p>}
      {data && (
        <>
          <p className="text-sm"><strong className="text-2xl tabular-nums">{data.sentToday}</strong> de {max} enviadas hoje</p>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
            <div className="h-full rounded-full bg-accent transition-[width] duration-700 ease-out" style={{ width: `${percent}%` }} />
          </div>
          {canManage && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <input className={input} type="number" inputMode="numeric" min={0} max={1000} aria-label="Mensagens por dia nesta categoria" placeholder="Sem limite próprio" value={value} onChange={(e) => setTyped(e.target.value)} />
              <button type="button" className={primary} disabled={busy || typed === null || !/^\d{0,4}$/.test(value) || Number(value) > 1000} onClick={save}>Salvar limite</button>
            </div>
          )}
          <p className="text-xs text-text-muted">
            Vazio usa só o limite do número ({data.numberLimit} por dia), que continua valendo como teto. Zero não envia.
          </p>
          {canManage && (
            <>
              <p className="text-sm font-semibold">Limite do número (teto das campanhas)</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input className={input} type="number" inputMode="numeric" min={0} max={1000} aria-label="Limite do número por dia" value={numberValue} onChange={(e) => setTypedNumber(e.target.value)} />
                <button type="button" className={primary} disabled={busy || typedNumber === null || !/^\d{1,4}$/.test(numberValue) || Number(numberValue) > 1000} onClick={saveNumber}>Salvar teto</button>
              </div>
              <p className="text-xs text-text-muted">Vale para cada número. O envio manual não é barrado por ele.</p>
            </>
          )}
        </>
      )}
    </section>
  );
}
