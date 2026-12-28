import { useEffect, useState } from 'react';
import { adminOutreachApi as api, type CategorySchedule } from '../../../infra/adminOutreachApi';
import { card, input, primary, type TabProps } from './shared';
import { useCategories } from './useCategories';

const DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const hours = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

type Schedule = Omit<CategorySchedule, 'own'>;

/** Horário e dias em que as campanhas enviam: geral ou de cada categoria. */
export function SendSchedule({ canManage, busy, run }: Omit<TabProps, 'ask'>) {
  const { list, channel } = useCategories();
  const [chosen, setChosen] = useState('');
  // Vazio é o horário geral; na aba de um número próprio, é a categoria dele.
  const category = channel || chosen;
  const [info, setInfo] = useState<(CategorySchedule & { category: string }) | null>(null);
  // Só guarda o que foi mexido, para não perder a edição.
  const [draft, setDraft] = useState<Schedule | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    setDraft(null);
    setFailed(false);
    api.schedule(category)
      .then((data) => { if (current) setInfo({ ...data, category }); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [category]);

  const saved = info?.category === category ? info : null;
  const value = draft ?? saved;
  const days = value?.sendDays ?? [];
  const change = (patch: Partial<Schedule>) => { if (value) setDraft({ ...value, ...patch }); };
  const valid = !!value && value.windowEndHour > value.windowStartHour && days.length > 0;
  const apply = (task: () => Promise<CategorySchedule>, done: string) => run(async () => {
    const data = await task();
    setInfo({ ...data, category });
    setDraft(null);
  }, done);

  return (
    <section className={card} aria-label="Horário das campanhas">
      <h2 className="text-lg font-bold">Horário de envio</h2>
      {!channel && (
        <select className={input} aria-label="Categoria do horário" value={category} onChange={(e) => setChosen(e.target.value)}>
          <option value="">Geral (todas sem horário próprio)</option>
          {list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      )}
      {failed && <p role="alert" className="text-sm text-danger">Não foi possível consultar o horário.</p>}
      {value && saved && (
        <>
      {category && <p className="text-sm text-text-muted">{saved.own ? 'Esta categoria tem horário próprio.' : 'Usando o horário geral.'}</p>}
      <div className="grid grid-cols-2 gap-2">
        {([['Das', 'windowStartHour', hours(0, 23)], ['Até', 'windowEndHour', hours(1, 24)]] as const).map(([label, key, list]) => (
          <label key={key} className="flex flex-col gap-1 text-sm font-semibold">
            {label}
            <select className={input} disabled={!canManage} value={value[key]} onChange={(e) => change({ [key]: Number(e.target.value) })}>
              {list.map((h) => <option key={h} value={h}>{h}h</option>)}
            </select>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Dias de envio">
        {DAYS.map((name, day) => {
          const on = days.includes(day);
          return (
            <button key={name} type="button" aria-pressed={on} disabled={!canManage}
              className={`min-h-11 min-w-11 rounded-xl border px-3 text-sm font-bold ${on ? 'border-accent bg-accent text-accent-fg' : 'border-border text-text-muted'}`}
              onClick={() => change({ sendDays: on ? days.filter((d) => d !== day) : [...days, day].sort() })}>
              {name}
            </button>
          );
        })}
      </div>
      {!valid && <p role="alert" className="text-sm text-danger">Escolha ao menos um dia e um fim depois do início.</p>}
      {canManage && (
        <button type="button" className={primary} disabled={busy || !draft || !valid}
          onClick={() => apply(() => api.saveSchedule(category, { windowStartHour: value.windowStartHour, windowEndHour: value.windowEndHour, sendDays: days }), 'Horário de envio salvo.')}>
          Salvar horário
        </button>
      )}
      {canManage && category && saved.own && (
        <button type="button" className="min-h-11 text-sm font-bold text-text-muted underline" disabled={busy}
          onClick={() => apply(() => api.resetSchedule(category), 'Categoria voltou ao horário geral.')}>
          Usar o horário geral
        </button>
      )}
      <p className="text-xs text-text-muted">Horário de Brasília. Vale para as campanhas; o envio manual sai a qualquer hora.</p>
        </>
      )}
    </section>
  );
}
