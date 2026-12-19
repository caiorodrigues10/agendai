import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LuChevronLeft as ChevronLeft, LuChevronRight as ChevronRight } from 'react-icons/lu';
import './BookingCalendar.css';

export interface DayCard {
  iso: string;
  top: string;
  day: string;
  month: string;
}

interface DayCarouselProps {
  cards: DayCard[];
  onPick: (iso: string) => void;
}

/** Carrossel dos próximos dias abertos: setas, pontos, bordas esmaecidas e arrastar com o dedo. */
export const DayCarousel: React.FC<DayCarouselProps> = ({ cards, onPick }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState({ start: true, end: true, page: 0, pages: 1 });

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const width = el.clientWidth || 1;
    setState({
      start: el.scrollLeft <= 2,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
      page: Math.round(el.scrollLeft / width),
      pages: Math.max(1, Math.ceil(el.scrollWidth / width - 0.05)),
    });
  }, []);

  useEffect(() => {
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [update, cards.length]);

  const move = (direction: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: reduce ? 'auto' : 'smooth' });
  };

  const fadeLeft = state.start ? 'black' : 'transparent';
  const fadeRight = state.end ? 'black' : 'transparent';
  const mask = `linear-gradient(to right, ${fadeLeft} 0, black 28px, black calc(100% - 28px), ${fadeRight} 100%)`;

  const arrow =
    'flex h-10 w-10 items-center justify-center rounded-full border border-border text-text-primary transition-[transform,background-color,opacity] hover:bg-surface-2 active:scale-90 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus';

  return (
    <div>
      <div className="mb-3 mt-7 flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-text-primary">Próximos dias abertos</p>
        <div className="flex gap-2">
          <button
            type="button"
            className={arrow}
            onClick={() => move(-1)}
            disabled={state.start}
            aria-label="Dias anteriores"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={arrow}
            onClick={() => move(1)}
            disabled={state.end}
            aria-label="Próximos dias"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        onScroll={update}
        className="bc-no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto py-1"
        style={{ WebkitMaskImage: mask, maskImage: mask }}
      >
        {cards.map((card, index) => (
          <button
            key={card.iso}
            type="button"
            data-day-card={card.iso}
            onClick={() => onPick(card.iso)}
            style={{ animationDelay: `${index * 40}ms` }}
            className="bc-pop flex w-[4.75rem] shrink-0 snap-start cursor-pointer flex-col items-center rounded-2xl border border-border bg-bg px-2 py-3 text-center transition-[transform,border-color,background-color] duration-150 hover:-translate-y-0.5 hover:border-accent-active-border hover:bg-surface-2 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus @min-[640px]:w-24"
          >
            <span className="text-xs font-bold capitalize text-text-secondary">{card.top}</span>
            <span className="my-0.5 text-3xl font-extrabold leading-none text-text-primary">
              {card.day}
            </span>
            <span className="text-xs capitalize text-text-muted">{card.month}</span>
          </button>
        ))}
      </div>

      {state.pages > 1 && (
        <div className="mt-3 flex justify-center gap-1.5" aria-hidden="true">
          {Array.from({ length: state.pages }, (_, index) => (
            <span
              key={index}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                index === state.page ? 'w-5 bg-text-primary' : 'w-1.5 bg-border-strong'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
