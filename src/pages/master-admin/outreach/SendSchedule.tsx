import { useState } from 'react';
import { adminOutreachApi as api } from '../../../infra/adminOutreachApi';
import { card, input, primary, type TabProps } from './shared';

const DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const hours = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

interface Schedule {
  windowStartHour: number;
  windowEndHour: number;
  sendDays?: number[];
}

/** Horário e dias em que as campanhas enviam. */
export function SendSchedule({ limits, canManage, busy, run }: Omit<TabProps, 'ask'> & { limits: Schedule }) {
  // Só guarda o que foi mexido, para a atualização automática não apagar a edição.
  const [draft, setDraft] = useState<Schedule | null>(null);
  const value = draft ?? limits;
  const days = value.sendDays ?? [1, 2, 3, 4, 5];
  const change = (patch: Partial<Schedule>) => setDraft({ ...value, sendDays: days, ...patch });
  const valid = value.windowEndHour > value.windowStartHour && days.length > 0;
  const save = () => run(async () => {
    await api.saveSchedule({ windowStartHour: value.windowStartHour, windowEndHour: value.windowEndHour, sendDays: days });
    setDraft(null);
  }, 'Horário de envio salvo.');

  return (
    <section className={card} aria-label="Horário das campanhas">
      <h2 className="text-lg font-bold">Horário de envio</h2>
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
      {canManage && <button type="button" className={primary} disabled={busy || !draft || !valid} onClick={save}>Salvar horário</button>}
      <p className="text-xs text-text-muted">Horário de Brasília. Vale para as campanhas; o envio manual sai a qualquer hora.</p>
    </section>
  );
}
