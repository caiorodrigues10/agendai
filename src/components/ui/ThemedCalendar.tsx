import React from 'react';
import { DayPicker } from 'react-day-picker';
import { ptBR } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import './ThemedCalendar.css';

export function toLocalISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseLocalISO(iso: string): Date {
  return new Date(`${iso}T12:00:00`);
}

interface ThemedCalendarProps {
  value: string;
  month?: Date;
  onMonthChange?: (month: Date) => void;
  min?: string;
  max?: string;
  /** Retorna true para desabilitar o dia (ex.: salão fechado). */
  isDayDisabled?: (date: Date) => boolean;
  /** Esconde os dias anteriores a `min` em vez de mostrá-los apagados. */
  hidePast?: boolean;
  onChange: (isoDate: string) => void;
}

export const ThemedCalendar: React.FC<ThemedCalendarProps> = ({
  value,
  month,
  onMonthChange,
  min,
  max,
  isDayDisabled,
  hidePast = false,
  onChange,
}) => {
  const selected = value ? parseLocalISO(value) : undefined;
  const startMonth = min ? parseLocalISO(min) : undefined;
  const endMonth = max ? parseLocalISO(max) : undefined;

  return (
    <DayPicker
      mode="single"
      required
      locale={ptBR}
      navLayout="around"
      selected={selected}
      defaultMonth={month ? undefined : selected}
      month={month}
      onMonthChange={onMonthChange}
      startMonth={startMonth}
      endMonth={endMonth}
      onSelect={day => {
        if (!day) return;
        onChange(toLocalISO(day));
      }}
      hidden={day => hidePast && Boolean(min) && toLocalISO(day) < (min as string)}
      disabled={day => {
        const iso = toLocalISO(day);
        if (min && iso < min) return true;
        if (max && iso > max) return true;
        return Boolean(isDayDisabled?.(day));
      }}
      className="ag-calendar"
    />
  );
};
