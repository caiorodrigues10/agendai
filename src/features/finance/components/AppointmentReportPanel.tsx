import { useEffect, useState } from 'react';
import {
  getAppointmentReport,
  type AppointmentReport,
  type ReportAppointment,
  type ReportCondition,
  type ReportPeriod,
} from '../../../infra/appointmentReportApi';

const conditions: Record<ReportCondition, string> = {
  rain: 'Chuva',
  sun: 'Sol',
  other: 'Outras condições',
  unknown: 'Clima sem registro',
};

const statuses: Record<ReportAppointment['status'], string> = {
  CONFIRMED: 'Confirmado',
  CHECKED_IN: 'Check-in feito',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
  NO_SHOW: 'Faltou',
};

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' });
const numberFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const control = 'min-h-11 max-w-full rounded-lg border border-border bg-bg px-3 text-text-primary';
const section = 'min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-6';

export function AppointmentReportPanel({ barbershopId }: { barbershopId: string }) {
  const [period, setPeriod] = useState<ReportPeriod>(30);
  const [filter, setFilter] = useState<ReportCondition | ''>('');
  const [service, setService] = useState('');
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
  const days = report?.days.map(day => ({
    ...day,
    appointments: activeService
      ? day.appointments.filter(item => item.service.id === activeService)
      : day.appointments,
  })) ?? [];
  const appointments = days.flatMap(day => day.appointments);
  const totals = [
    ['Agendados', appointments.length],
    ['Concluídos', appointments.filter(item => item.status === 'COMPLETED').length],
    ['Cancelados', appointments.filter(item => item.status === 'CANCELLED').length],
    ['Faltas', appointments.filter(item => item.status === 'NO_SHOW').length],
  ] as const;
  const groups = (Object.keys(conditions) as ReportCondition[]).map(condition => {
    const matching = days.filter(day => day.condition === condition);
    const total = matching.reduce((sum, day) => sum + day.appointments.length, 0);
    return { condition, days: matching.length, total, average: matching.length ? total / matching.length : null };
  });
  const highestAverage = Math.max(1, ...groups.map(group => group.average ?? 0));
  const visible = days.filter(day => !filter || day.condition === filter);
  const recorded = days.filter(day => day.condition !== 'unknown').length;

  return (
    <section className={section} aria-labelledby="appointment-report-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="appointment-report-title" className="text-xl font-bold text-text-primary">Agenda e desempenho</h2>
          <p className="mt-1 text-sm text-text-secondary">Consulte os agendamentos por serviço, data e clima registrado.</p>
        </div>
        <label className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
          Período
          <select className={control} value={period} onChange={event => setPeriod(Number(event.target.value) as ReportPeriod)}>
            <option value={7}>Últimos 7 dias</option>
            <option value={30}>Últimos 30 dias</option>
            <option value={90}>Últimos 90 dias</option>
          </select>
        </label>
      </div>
      {report === undefined && <p role="status" className="mt-4 text-text-secondary">Carregando agendamentos…</p>}
      {report === null && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-text-secondary">Não foi possível carregar o relatório.</p>
          <button className={control} onClick={() => setAttempt(attempt + 1)}>Tentar novamente</button>
        </div>
      )}
      {report && (
        <>
          <label className="mt-4 flex flex-wrap items-center gap-2 text-sm text-text-secondary">
            Serviço
            <select className={control} value={activeService} onChange={event => setService(event.target.value)}>
              <option value="">Todos os serviços</option>
              {[...services].sort(([, a], [, b]) => a.localeCompare(b, 'pt-BR')).map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </label>
          <dl className="my-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {totals.map(([label, total]) => (
              <div key={label} className="rounded-xl border border-border bg-bg p-3">
                <dt className="text-sm text-text-secondary">{label}</dt>
                <dd className="text-2xl font-bold text-text-primary">{total}</dd>
              </div>
            ))}
          </dl>
          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <section className={section} aria-labelledby="appointment-weather-title">
              <h3 id="appointment-weather-title" className="font-bold text-text-primary">Agendamentos por clima</h3>
              <p className="mt-1 text-sm text-text-secondary">Histórico de clima disponível em {recorded} de {days.length} dias. A média inclui datas sem agendamentos.</p>
              {recorded === 0 && <p className="mt-2 text-sm text-text-secondary">Ainda não há registros de clima neste período.</p>}
              <ul className="mt-4 space-y-4">
                {groups.map(group => (
                  <li key={group.condition}>
                    <div className="flex flex-wrap justify-between gap-x-2 text-sm text-text-primary">
                      <span>{conditions[group.condition]}</span>
                      <strong>{group.average === null ? 'Sem dias' : `${numberFormat.format(group.average)} por dia`}</strong>
                    </div>
                    <div aria-hidden="true" className="my-1 h-2 overflow-hidden rounded-full bg-bg">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${(group.average ?? 0) / highestAverage * 100}%` }} />
                    </div>
                    <p className="text-sm text-text-secondary">{group.total} agendamentos em {group.days} dia(s)</p>
                  </li>
                ))}
              </ul>
            </section>
            <section className={section} aria-labelledby="appointment-days-title">
              <h3 id="appointment-days-title" className="font-bold text-text-primary">Agenda por dia</h3>
              <label className="my-3 flex flex-wrap items-center gap-2 text-sm text-text-secondary">
                Mostrar dias com
                <select className={control} value={filter} onChange={event => setFilter(event.target.value as ReportCondition | '')}>
                  <option value="">Qualquer condição</option>
                  {Object.entries(conditions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              {visible.length === 0 && <p className="text-sm text-text-secondary">Nenhum dia neste recorte.</p>}
              <div className="space-y-2">
                {visible.map(day => (
                  <details key={day.date} className="rounded-xl border border-border bg-bg">
                    <summary className="min-h-11 cursor-pointer break-words px-3 py-2 text-sm text-text-primary">
                      <strong>{dateFormat.format(new Date(day.date))}</strong>
                      {' · '}{conditions[day.condition]}
                      {day.condition === 'rain' && day.precipitationMm !== null && ` (${numberFormat.format(day.precipitationMm)} mm)`}
                      {' · '}{day.appointments.length} agendado(s)
                    </summary>
                    {day.appointments.length === 0 ? <p className="px-3 pb-3 text-sm text-text-secondary">Sem agendamentos.</p> : (
                      <ul className="divide-y divide-border px-3">
                        {day.appointments.map(item => (
                          <li key={item.id} className="flex flex-wrap justify-between gap-x-3 break-words py-2 text-sm">
                            <div className="min-w-0">
                              <strong className="text-text-primary">{item.customerName}</strong>
                              <p className="text-text-secondary">{item.time} · {item.service.name}</p>
                            </div>
                            <span className="text-text-secondary">{statuses[item.status]}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </details>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </section>
  );
}
