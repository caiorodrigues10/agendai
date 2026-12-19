import React, { useState } from 'react';
import { LuChevronLeft as ChevronLeft, LuChevronRight as ChevronRight } from 'react-icons/lu';
import { toLocalISO } from '../../components/ui/ThemedCalendar';
import './BookingCalendar.css';

const WEEKDAYS = [
  { short: 'D', full: 'domingo' },
  { short: 'S', full: 'segunda-feira' },
  { short: 'T', full: 'terça-feira' },
  { short: 'Q', full: 'quarta-feira' },
  { short: 'Q', full: 'quinta-feira' },
  { short: 'S', full: 'sexta-feira' },
  { short: 'S', full: 'sábado' },
];

interface BookingCalendarProps {
  /** Primeiro dia permitido (YYYY-MM-DD). Dias anteriores aparecem esmaecidos. */
  min: string;
  /** Último dia permitido (YYYY-MM-DD). */
  max: string;
  /** true quando o salão não abre naquele dia. */
  isDayClosed: (date: Date) => boolean;
  onSelect: (isoDate: string) => void;
}

const parse = (iso: string) => new Date(`${iso}T12:00:00`);
const monthIndex = (d: Date) => d.getFullYear() * 12 + d.getMonth();

export const BookingCalendar: React.FC<BookingCalendarProps> = ({
  min,
  max,
  isDayClosed,
  onSelect,
}) => {
  const minDate = parse(min);
  const maxDate = parse(max);
  const [cursor, setCursor] = useState(() => monthIndex(minDate));
  const [direction, setDirection] = useState<'next' | 'prev'>('next');

  const year = Math.floor(cursor / 12);
  const month = cursor % 12;
  const leading = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const canPrev = cursor > monthIndex(minDate);
  const canNext = cursor < monthIndex(maxDate);
  const rawMonthLabel = new Date(year, month, 1).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });
  const monthLabel = rawMonthLabel.charAt(0).toUpperCase() + rawMonthLabel.slice(1);
  const today = toLocalISO(new Date());

  const go = (step: 1 | -1) => {
    setDirection(step === 1 ? 'next' : 'prev');
    setCursor(current => current + step);
  };

  const navButton =
    'flex h-11 w-11 items-center justify-center rounded-full border border-border text-text-primary transition-[transform,background-color,opacity] hover:bg-surface-2 active:scale-90 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus';

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p
          className="text-lg font-extrabold tracking-tight text-text-primary"
          aria-live="polite"
        >
          {monthLabel}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className={navButton}
            onClick={() => go(-1)}
            disabled={!canPrev}
            aria-label="Mês anterior"
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={navButton}
            onClick={() => go(1)}
            disabled={!canNext}
            aria-label="Próximo mês"
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mb-1 grid grid-cols-7 text-center" aria-hidden="true">
        {WEEKDAYS.map((day, index) => (
          <span key={index} className="py-1 text-xs font-bold text-text-muted">
            {day.short}
          </span>
        ))}
      </div>

      <div key={cursor} data-dir={direction} className="bc-grid grid grid-cols-7 gap-y-1">
        {Array.from({ length: leading }, (_, index) => (
          <span key={`blank-${index}`} aria-hidden="true" />
        ))}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const dayNumber = index + 1;
          const date = new Date(year, month, dayNumber, 12);
          const iso = toLocalISO(date);
          const isPast = iso < min;
          const isBeyond = iso > max;
          const isClosed = !isPast && !isBeyond && isDayClosed(date);
          const disabled = isPast || isBeyond || isClosed;
          const isToday = iso === today;

          let tone = 'text-text-primary hover:bg-surface-2 active:scale-90';
          if (isPast || isBeyond) tone = 'cursor-not-allowed text-text-muted opacity-30';
          else if (isClosed) tone = 'cursor-not-allowed text-text-muted opacity-60 line-through';
          const ring = isToday ? ' bg-selection ring-2 ring-border-strong' : '';

          return (
            <button
              key={iso}
              type="button"
              disabled={disabled}
              data-calendar-day={iso}
              aria-label={`${WEEKDAYS[date.getDay()].full}, ${dayNumber} de ${date.toLocaleDateString('pt-BR', { month: 'long' })}${isClosed ? ', fechado' : ''}${isToday ? ', hoje' : ''}`}
              onClick={() => onSelect(iso)}
              style={{ animationDelay: `${Math.min(index, 31) * 9}ms` }}
              className={`bc-pop mx-auto flex aspect-square w-full max-w-12 items-center justify-center rounded-full text-sm font-bold transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${tone}${ring}`}
            >
              {dayNumber}
            </button>
          );
        })}
      </div>
    </div>
  );
};
