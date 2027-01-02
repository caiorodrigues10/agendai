import React from 'react';
import { motion, useReducedMotion, type TargetAndTransition } from 'framer-motion';
import { LuCheck as Check } from 'react-icons/lu';
import { AREA_LABELS, type ServiceArea } from '../../../infra/serviceAreasApi';

const SEGMENT_AREA: Record<string, ServiceArea> = {
  HAIR_SALON: 'HAIR',
  NAIL_STUDIO: 'NAILS',
  LASH_BROW_STUDIO: 'LASH',
};

/** A área principal do segmento já vem marcada. */
export const defaultAreas = (segment: string): ServiceArea[] =>
  SEGMENT_AREA[segment] ? [SEGMENT_AREA[segment]] : [];

const OPTIONS: {
  area: ServiceArea;
  description: string;
  motion: TargetAndTransition;
  icon: React.ReactNode;
}[] = [
  {
    area: 'HAIR',
    description: 'Corte, escova, coloração e tratamentos.',
    motion: { rotate: [0, -18, 12, -8, 0] },
    icon: (
      <>
        <circle cx="6" cy="6" r="2.6" />
        <circle cx="6" cy="18" r="2.6" />
        <path d="M8.2 7.6 20 18M8.2 16.4 20 6" />
      </>
    ),
  },
  {
    area: 'NAILS',
    description: 'Unhas das mãos e dos pés, gel e esmaltação.',
    motion: { y: [0, -4, 1, 0] },
    icon: (
      <>
        <path d="M10 3h4v7h-4z" />
        <path d="M8 10h8l1.5 3v6a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-6z" />
        <path d="M9.5 16h5" />
      </>
    ),
  },
  {
    area: 'LASH',
    description: 'Extensão, lifting e design de sobrancelha.',
    motion: { scaleY: [1, 0.15, 1] },
    icon: (
      <>
        <path d="M3 10c4.5 6 13.5 6 18 0" />
        <path d="M5 12.8 3.5 15.5M9 14.4 8.3 17.5M15 14.4l.7 3.1M19 12.8l1.5 2.7" />
      </>
    ),
  },
];

/** Mesmo formato dos cartões de segmento, com o ícone animado ao marcar. */
export const AreaPicker: React.FC<{
  value: ServiceArea[];
  onChange: (areas: ServiceArea[]) => void;
}> = ({ value, onChange }) => {
  const reduceMotion = useReducedMotion();

  const toggle = (area: ServiceArea) =>
    onChange(
      OPTIONS.map(option => option.area).filter(item =>
        item === area ? !value.includes(area) : value.includes(item),
      ),
    );

  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-sm font-bold text-text-primary">Quais serviços você atende?</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        {OPTIONS.map((option, index) => {
          const selected = value.includes(option.area);
          return (
            <motion.button
              key={option.area}
              type="button"
              role="checkbox"
              aria-checked={selected}
              aria-label={AREA_LABELS[option.area]}
              onClick={() => toggle(option.area)}
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              whileTap={reduceMotion ? undefined : { scale: 0.97 }}
              transition={{ delay: reduceMotion ? 0 : index * 0.08, duration: 0.25 }}
              className={`relative flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-4 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus sm:min-h-[168px] sm:flex-col sm:items-start ${
                selected ? 'border-accent bg-accent/10' : 'border-border bg-surface hover:border-accent/40'
              }`}
            >
              <span
                aria-hidden
                className={`flex size-12 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  selected ? 'bg-accent text-accent-fg' : 'bg-accent/10 text-accent'
                }`}
              >
                <motion.svg
                  viewBox="0 0 24 24"
                  width="26"
                  height="26"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  animate={selected && !reduceMotion ? option.motion : { rotate: 0, y: 0, scaleY: 1 }}
                  transition={{ duration: 0.6 }}
                >
                  {option.icon}
                </motion.svg>
              </span>
              <span className="flex min-w-0 flex-col gap-1 pr-6 sm:pr-0">
                <span className="text-sm font-semibold leading-tight text-balance text-text-primary">
                  {AREA_LABELS[option.area]}
                </span>
                <span className="text-xs leading-snug text-text-secondary">{option.description}</span>
              </span>
              <span
                aria-hidden
                className={`absolute right-2.5 top-2.5 flex size-5 items-center justify-center rounded-full border ${
                  selected ? 'border-accent bg-accent text-accent-fg' : 'border-border-strong'
                }`}
              >
                {selected && <Check size={11} strokeWidth={3} />}
              </span>
            </motion.button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-text-muted" aria-live="polite">
        {value.length === 0
          ? 'Marque pelo menos uma opção.'
          : value.length === 1
            ? '1 opção marcada.'
            : `${value.length} opções marcadas.`}
      </p>
    </fieldset>
  );
};
