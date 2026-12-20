import { useEffect, useState } from 'react';
import {
  getAppointmentReport,
  type AppointmentReport,
  type ReportAppointment,
  type ReportCondition,
  type ReportPeriod,
} from '../../../infra/appointmentReportApi';
import { SmartSelect } from '../../../components/ui/SmartSelect';

const conditions: Record<ReportCondition, string> = {
  rain: 'Chuva',
  sun: 'Sol',
  other: 'Outras condições',
  unknown: 'Clima sem registro',
};

const statuses: Record<ReportAppointment['status'], { label: string; tone: string }> = {
  CONFIRMED: { label: 'Confirmado', tone: 'bg-[#d97706]' },
  CHECKED_IN: { label: 'Check-in feito', tone: 'bg-[#d97706]' },
  COMPLETED: { label: 'Concluído', tone: 'bg-success' },
  CANCELLED: { label: 'Cancelado', tone: 'bg-danger' },
  NO_SHOW: { label: 'Faltou', tone: 'bg-text-secondary' },
};

const utc = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', { ...options, timeZone: 'UTC' });
const longDate = utc({ weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = utc({ day: '2-digit', month: '2-digit' });
const numberFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const periods: ReportPeriod[] = [7, 30, 90];
const control = 'min-h-11 max-w-full rounded-xl border border-border bg-bg px-3 text-sm text-text-primary';
const card = 'min-w-0 rounded-2xl border border-border bg-bg p-3 sm:p-5';
const plural = (count: number) => `${count} ${count === 1 ? 'agendamento' : 'agendamentos'}`;

const weekdayName = utc({ weekday: 'long' });
const rowDate = utc({ weekday: 'short', day: '2-digit', month: '2-digit' });
const sum = (list: { appointments: unknown[] }[]) => list.reduce((total, day) => total + day.appointments.length, 0);

interface Row { key: string; label: string; value: number; text: string; active?: boolean; onClick?: () => void }

function Rows({ title, rows }: { title: string; rows: Row[] }) {
  const highest = Math.max(1, ...rows.map(row => row.value));
  return (
    <div className="min-w-0">
      <h4 className="mb-2 text-sm font-bold text-text-primary">{title}</h4>
      <ul className="space-y-1">
        {rows.map(row => {
          const content = (
            <>
              <span className="w-24 shrink-0 text-left capitalize text-text-primary">{row.label}</span>
              <span aria-hidden="true" className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-surface">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${(row.value / highest) * 100}%` }} />
              </span>
              <span className="w-28 shrink-0 text-right text-text-secondary">{row.text}</span>
            </>
          );
          const style = `flex w-full items-center gap-3 rounded-lg px-2 text-sm ${row.active ? 'bg-surface' : ''}`;
          return (
            <li key={row.key}>
              {row.onClick
                ? <button type="button" aria-pressed={row.active} className={`${style} min-h-11 hover:bg-surface`} onClick={row.onClick}>{content}</button>
                : <div className={`${style} min-h-9`}>{content}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AppointmentReportPanel({ barbershopId }: { barbershopId: string }) {
  const [period, setPeriod] = useState<ReportPeriod>(30);
  const [filter, setFilter] = useState<ReportCondition | ''>('');
  const [service, setService] = useState('');
  const [selected, setSelected] = useState('');
  const [view, setView] = useState<'simple' | 'chart'>('simple');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; report: AppointmentReport | null }>();
  const requestKey = `${barbershopId}:${period}:${attempt}`;

  useEffect(() => {
    let current = true;
    void getAppointmentReport(barbershopId, period).then(
      report => { if (current) setResult({ key: requestKey, report }); },
      () => { if (current) setResult({ key: requestKey, report: null }); },
    );
    return () => { current = false; };
  }, [barbershopId, period, requestKey]);

  const report = result?.key === requestKey ? result.report : undefined;
  const services = new Map(report?.days.flatMap(day =>
    day.appointments.map(({ service }) => [service.id, service.name] as const),
  ));
  const activeService = services.has(service) ? service : '';
  // Do mais recente para o mais antigo; o gráfico inverte a direção na tela.
  const days = (report?.days ?? [])
    .map(day => ({
      ...day,
      appointments: activeService
        ? day.appointments.filter(item => item.service.id === activeService)
        : day.appointments,
    }))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const appointments = days.flatMap(day => day.appointments);
  const count = (...list: ReportAppointment['status'][]) =>
    appointments.filter(item => list.includes(item.status)).length;
  const summary = [
    { label: 'Concluídos', value: count('COMPLETED'), tone: 'bg-success' },
    { label: 'Em aberto', value: count('CONFIRMED', 'CHECKED_IN'), tone: 'bg-[#d97706]' },
    { label: 'Cancelados', value: count('CANCELLED'), tone: 'bg-danger' },
    { label: 'Faltas', value: count('NO_SHOW'), tone: 'bg-text-secondary' },
  ];
  const percent = (value: number) => (appointments.length ? Math.round((value / appointments.length) * 100) : 0);

  const recorded = days.filter(day => day.condition !== 'unknown').length;
  const activeFilter = recorded > 0 ? filter : '';
  const chart = days.filter(day => !activeFilter || day.condition === activeFilter);
  const highest = Math.max(1, ...chart.map(day => day.appointments.length));
  const current = chart.find(day => day.date === selected)
    ?? chart.find(day => day.appointments.length > 0)
    ?? chart[0];

  const busy = chart.filter(day => day.appointments.length > 0);
  const average = busy.length ? sum(busy) / busy.length : 0;
  const best = busy.reduce<(typeof busy)[number] | undefined>(
    (top, day) => (!top || day.appointments.length > top.appointments.length ? day : top), undefined);
  // Semana começa na segunda; a média considera só os dias com agendamentos.
  const weekdays = [1, 2, 3, 4, 5, 6, 0].flatMap(number => {
    const matching = busy.filter(day => new Date(day.date).getUTCDay() === number);
    if (!matching.length) return [];
    const label = weekdayName.format(new Date(matching[0].date)).replace('-feira', '');
    return [{ label, value: sum(matching) / matching.length }];
  });
  const ranked = [...weekdays].sort((a, b) => b.value - a.value);
  const hasContrast = ranked.length > 1 && ranked[0].value > ranked[ranked.length - 1].value;
  // Compara os 7 dias antes do mais recente (hoje ainda não acabou) com os 7 anteriores.
  const latest = days.length ? new Date(days[0].date).getTime() : 0;
  const week = (from: number, to: number) => sum(days.filter(day => {
    const age = Math.round((latest - new Date(day.date).getTime()) / 86_400_000);
    return age >= from && age <= to;
  }));
  const lastWeek = week(1, 7);
  const previousWeek = week(8, 14);
  const difference = lastWeek - previousWeek;
  const hours = new Map<string, number>();
  chart.forEach(day => day.appointments.forEach(item => {
    const hour = item.time.slice(0, 2);
    hours.set(hour, (hours.get(hour) ?? 0) + 1);
  }));

  const groups = (Object.keys(conditions) as ReportCondition[])
    .filter(condition => condition !== 'unknown')
    .map(condition => {
      const matching = days.filter(day => day.condition === condition);
      const total = matching.reduce((sum, day) => sum + day.appointments.length, 0);
      return { condition, days: matching.length, average: matching.length ? total / matching.length : 0 };
    })
    .filter(group => group.days > 0);

  return (
    <section
      className="min-w-0 space-y-4 sm:rounded-2xl sm:border sm:border-border sm:bg-surface sm:p-6"
      aria-labelledby="appointment-report-title"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="appointment-report-title" className="text-xl font-bold text-text-primary">Agenda e desempenho</h2>
        <div className="flex flex-wrap items-center gap-2">
          {report && (
            <SmartSelect
              aria-label="Serviço"
              className="w-full sm:w-64"
              searchable={false}
              clearable={false}
              value={activeService}
              onChange={value => setService(value ?? '')}
              options={[
                { value: '', label: 'Todos os serviços' },
                ...[...services].sort(([, a], [, b]) => a.localeCompare(b, 'pt-BR')).map(([value, label]) => ({ value, label })),
              ]}
            />
          )}
          <div role="group" aria-label="Período" className="flex rounded-xl border border-border bg-bg p-1">
            {periods.map(value => (
              <button
                key={value}
                type="button"
                aria-pressed={period === value}
                className={`min-h-9 rounded-lg px-3 text-sm ${period === value ? 'bg-accent font-bold text-accent-fg' : 'text-text-secondary hover:text-text-primary'}`}
                onClick={() => { setPeriod(value); setSelected(''); }}
              >
                {value} dias
              </button>
            ))}
          </div>
        </div>
      </header>

      {report === undefined && <p role="status" className="text-text-secondary">Carregando agendamentos…</p>}
      {report === null && (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p className="text-text-secondary">Não foi possível carregar o relatório.</p>
          <button type="button" className={control} onClick={() => setAttempt(attempt + 1)}>Tentar novamente</button>
        </div>
      )}

      {report && (
        <>
          <div className={card}>
            <p className="flex items-baseline gap-2">
              <strong className="text-4xl font-bold text-text-primary">{appointments.length}</strong>
              <span className="text-sm text-text-secondary">agendamentos nos últimos {period} dias</span>
            </p>
            <div aria-hidden="true" className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-surface">
              {summary.filter(item => item.value > 0).map(item => (
                <div key={item.label} className={item.tone} style={{ flexGrow: item.value }} />
              ))}
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {summary.map(item => (
                <div key={item.label}>
                  <dt className="flex items-center gap-2 text-sm text-text-secondary">
                    <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${item.tone}`} />
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-text-primary">
                    <strong className="text-2xl">{item.value}</strong>
                    <span className="ml-2 text-sm text-text-secondary">{percent(item.value)}%</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className={card}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-text-primary">Movimento por dia</h3>
                <p className="text-sm text-text-secondary">Toque em um dia para ver os horários dele.</p>
              </div>
              <div role="group" aria-label="Forma de ver" className="flex rounded-xl border border-border bg-bg p-1">
                {([['simple', 'Resumo'], ['chart', 'Gráfico']] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={view === value}
                    className={`min-h-9 rounded-lg px-4 text-sm ${view === value ? 'bg-accent font-bold text-accent-fg' : 'text-text-secondary hover:text-text-primary'}`}
                    onClick={() => setView(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {recorded > 0 && (
                <SmartSelect<ReportCondition | ''>
                  aria-label="Clima"
                  className="w-full sm:w-56"
                  searchable={false}
                  clearable={false}
                  value={filter}
                  onChange={value => setFilter(value ?? '')}
                  options={[
                    { value: '', label: 'Qualquer clima' },
                    ...(Object.keys(conditions) as ReportCondition[]).map(value => ({ value, label: conditions[value] })),
                  ]}
                />
              )}
            </div>
            {chart.length === 0 ? (
              <p className="mt-4 text-sm text-text-secondary">Nenhum dia com esse clima. Escolha outro no filtro.</p>
            ) : view === 'simple' ? (
              <div className="mt-4 space-y-5">
                <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    {
                      label: 'Dia mais movimentado',
                      value: hasContrast ? ranked[0].label : 'Sem destaque',
                      hint: hasContrast ? `Média de ${numberFormat.format(ranked[0].value)} por dia` : 'Os dias estão parecidos',
                    },
                    {
                      label: 'Dia mais tranquilo',
                      value: hasContrast ? ranked[ranked.length - 1].label : 'Sem destaque',
                      hint: hasContrast ? 'Bom dia para uma promoção' : 'Os dias estão parecidos',
                    },
                    {
                      label: 'Média por dia',
                      value: String(Math.round(average)),
                      hint: 'Agendamentos em dias com agenda',
                    },
                    ...(period > 7 && !activeFilter ? [{
                      label: 'Últimos 7 dias',
                      value: String(lastWeek),
                      hint: difference === 0
                        ? 'Igual aos 7 dias anteriores'
                        : `${difference > 0 ? '▲' : '▼'} ${Math.abs(difference)} a ${difference > 0 ? 'mais' : 'menos'} que os 7 anteriores`,
                    }] : []),
                  ].map(item => (
                    <div key={item.label} className="rounded-xl bg-surface p-4">
                      <dt className="text-sm text-text-secondary">{item.label}</dt>
                      <dd className="mt-2 text-2xl font-bold text-text-primary first-letter:uppercase">{item.value}</dd>
                      <dd className="mt-1 text-xs leading-relaxed text-text-secondary">{item.hint}</dd>
                    </div>
                  ))}
                </dl>
                <Rows
                  title="Últimos dias"
                  rows={chart.slice(0, 7).map(day => ({
                    key: String(day.date),
                    label: rowDate.format(new Date(day.date)),
                    value: day.appointments.length,
                    text: day.appointments.length ? plural(day.appointments.length) : 'Nenhum',
                    active: day.date === current?.date,
                    onClick: () => setSelected(day.date),
                  }))}
                />
              </div>
            ) : (
              <>
                <dl className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
                  {[
                    ['Média/dia', numberFormat.format(average), 'Média por dia com agenda'],
                    ['Recorde', best ? `${best.appointments.length} em ${shortDate.format(new Date(best.date))}` : '0', 'Recorde em um dia'],
                    ['Dias vazios', String(chart.length - busy.length), 'Dias sem agendamentos'],
                    ['Total', String(sum(chart)), 'Total no gráfico'],
                  ].map(([label, value, fullLabel]) => (
                    <div key={label} className="rounded-xl bg-surface p-3" title={fullLabel}>
                      <dt className="text-sm text-text-secondary">
                        {label}
                        <span className="sr-only"> ({fullLabel})</span>
                      </dt>
                      <dd className="text-xl font-bold text-text-primary">{value}</dd>
                    </div>
                  ))}
                </dl>
                <ul className="mt-4 flex flex-wrap gap-4 text-xs text-text-secondary">
                  {summary.map(item => (
                    <li key={item.label} className="flex items-center gap-2">
                      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${item.tone}`} />{item.label}
                    </li>
                  ))}
                </ul>
                <div className="-mx-1 mt-2 flex flex-row-reverse gap-1 overflow-x-auto px-2 pb-2 [-webkit-mask-image:linear-gradient(to_right,transparent,#000_1.25rem)] [mask-image:linear-gradient(to_right,transparent,#000_1.25rem)] sm:mx-0 sm:px-0 sm:[-webkit-mask-image:none] sm:[mask-image:none]">
                  {chart.map(day => {
                    const active = day.date === current?.date;
                    const total = day.appointments.length;
                    const date = new Date(day.date);
                    return (
                      <button
                        key={day.date}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${longDate.format(date)}: ${plural(total)}`}
                        title={`${shortDate.format(date)}: ${plural(total)}`}
                        className={`flex min-w-7 max-w-16 flex-1 flex-col items-center rounded-lg py-1 ${active ? 'bg-surface' : 'hover:bg-surface'}`}
                        onClick={() => setSelected(day.date)}
                      >
                        <span className={`text-xs ${active ? 'font-bold text-text-primary' : 'text-text-secondary'}`}>{total}</span>
                        <span className="flex h-32 w-full items-end px-0.5">
                          <span
                            className={`flex w-full flex-col-reverse overflow-hidden rounded-t-md bg-border ${active ? '' : 'opacity-60'}`}
                            style={{ height: total ? `${(total / highest) * 100}%` : '2px' }}
                          >
                            {([
                              ['bg-success', ['COMPLETED']],
                              ['bg-[#d97706]', ['CONFIRMED', 'CHECKED_IN']],
                              ['bg-danger', ['CANCELLED']],
                              ['bg-text-secondary', ['NO_SHOW']],
                            ] as [string, ReportAppointment['status'][]][]).map(([tone, list]) => (
                              <span key={tone} className={tone} style={{ flexGrow: day.appointments.filter(item => list.includes(item.status)).length }} />
                            ))}
                          </span>
                        </span>
                        <span className={`mt-1 text-xs ${active ? 'font-bold text-text-primary' : 'text-text-secondary'}`}>{date.getUTCDate()}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-5 grid gap-6 lg:grid-cols-2">
                  <Rows
                    title="Média por dia da semana"
                    rows={weekdays.map(day => ({ key: day.label, label: day.label, value: day.value, text: numberFormat.format(day.value) }))}
                  />
                  <Rows
                    title="Horários mais procurados"
                    rows={[...hours].sort(([a], [b]) => a.localeCompare(b)).map(([hour, value]) => ({
                      key: hour, label: `${hour}h`, value, text: plural(value),
                    }))}
                  />
                </div>
              </>
            )}
          </div>

          {current && (
            <div className={card} aria-live="polite">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-bold text-text-primary first-letter:uppercase">{longDate.format(new Date(current.date))}</h3>
                <p className="text-sm text-text-secondary">
                  {plural(current.appointments.length)}
                  {current.condition !== 'unknown' && `, ${conditions[current.condition].toLowerCase()}`}
                  {current.condition === 'rain' && current.precipitationMm !== null && ` (${numberFormat.format(current.precipitationMm)} mm)`}
                </p>
              </div>
              {current.appointments.length === 0 ? (
                <p className="mt-3 text-sm text-text-secondary">Nenhum horário marcado neste dia.</p>
              ) : (
                <ul className="mt-3 grid gap-2 lg:grid-cols-2">
                  {[...current.appointments].sort((a, b) => a.time.localeCompare(b.time)).map(item => (
                    <li key={item.id} className="flex items-center gap-3 rounded-xl bg-surface p-3 text-sm">
                      <span className="w-12 shrink-0 font-bold text-text-primary">{item.time}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-text-primary">{item.customerName}</p>
                        <p className="truncate text-text-secondary">{item.service.name}</p>
                      </div>
                      <span className="flex shrink-0 items-center gap-2 text-xs text-text-secondary">
                        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${statuses[item.status].tone}`} />
                        {statuses[item.status].label}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {groups.length > 0 && (
            <div className={card}>
              <h3 className="font-bold text-text-primary">Média por dia conforme o clima</h3>
              <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-3">
                {groups.map(group => (
                  <div key={group.condition}>
                    <dt className="text-sm text-text-secondary">{conditions[group.condition]}</dt>
                    <dd className="text-2xl font-bold text-text-primary">{numberFormat.format(group.average)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </>
      )}
    </section>
  );
}