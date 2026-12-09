import { useEffect, useState } from 'react';
import type { PanInfo, Transition, Variants } from 'framer-motion';

/**
 * Presets de movimento compartilhados (menu "Mais", bottom-sheets, toasts…).
 *
 * Mantém o app com **uma** linguagem de animação: as mesmas curvas e molas em
 * todo lugar. `prefers-reduced-motion` continua coberto pelo
 * `<MotionConfig reducedMotion="user">` do App (transformações são
 * desligadas; opacidade permanece) e pela regra global de `styles/base.css`.
 */

/** Desaceleração forte — entradas rápidas que "assentam" (iOS-like). */
export const EASE_OUT: [number, number, number, number] = [0.32, 0.72, 0, 1];
/** Aceleração suave — saídas (o elemento "ganha" velocidade ao sair). */
export const EASE_IN: [number, number, number, number] = [0.4, 0, 0.9, 0.4];

/** Mola da folha inferior: firme, sem quicar demais. */
export const SPRING_SHEET: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 36,
  mass: 0.9,
};

/** Mola curta para indicadores (pílula da aba ativa, ícones). */
export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 34,
  mass: 0.7,
};

/** Mola do feedback de toque (`whileTap`). */
export const SPRING_TAP: Transition = {
  type: 'spring',
  stiffness: 600,
  damping: 30,
};

export const TAP_SCALE = 0.94;

/* ------------------------------------------------------------------ */
/* Backdrop                                                           */
/* ------------------------------------------------------------------ */

export const backdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.22, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.2, ease: 'easeIn' } },
};

/* ------------------------------------------------------------------ */
/* Bottom sheet (mobile)                                              */
/* ------------------------------------------------------------------ */

/**
 * A folha entra por mola e sai por tween curto. Os filhos que declaram
 * `itemVariants` entram em cascata (stagger) — a saída (`exit`) não propaga
 * stagger para os itens, só a folha desce.
 */
export const sheetVariants: Variants = {
  hidden: { y: '100%' },
  visible: {
    y: 0,
    transition: {
      ...SPRING_SHEET,
      when: 'beforeChildren',
      staggerChildren: 0.022,
      delayChildren: 0.06,
    },
  },
  exit: {
    y: '100%',
    transition: { duration: 0.24, ease: EASE_IN },
  },
};

export const sheetItemVariants: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.28, ease: EASE_OUT },
  },
};

/* ------------------------------------------------------------------ */
/* Dialog centrado (desktop) / cartão flutuante                       */
/* ------------------------------------------------------------------ */

export const dialogVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 10 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.22, ease: EASE_OUT },
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    y: 6,
    transition: { duration: 0.16, ease: 'easeIn' },
  },
};

/* ------------------------------------------------------------------ */
/* Arrastar para fechar                                               */
/* ------------------------------------------------------------------ */

/** Distância (px) ou velocidade (px/s) a partir da qual o arraste fecha a folha. */
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 650;

export const shouldDismissSheet = (info: Pick<PanInfo, 'offset' | 'velocity'>): boolean =>
  info.offset.y > DISMISS_DISTANCE || info.velocity.y > DISMISS_VELOCITY;

/** Props de `drag` comuns às folhas: só eixo Y, elástico só para baixo. */
export const sheetDragProps = {
  drag: 'y' as const,
  dragListener: false,
  dragConstraints: { top: 0, bottom: 0 },
  dragElastic: { top: 0.02, bottom: 0.65 },
  dragMomentum: false,
  dragSnapToOrigin: true,
};

/* ------------------------------------------------------------------ */
/* Viewport                                                           */
/* ------------------------------------------------------------------ */

const MOBILE_QUERY = '(max-width: 639px)';

/** `matchMedia` pode faltar (SSR) ou devolver `undefined` (mocks de teste): nunca quebra. */
const mobileQuery = (): MediaQueryList | null =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? (window.matchMedia(MOBILE_QUERY) ?? null)
    : null;

/** `true` abaixo do breakpoint `sm` do Tailwind (640px). */
export function useIsMobileViewport(): boolean {
  const [mobile, setMobile] = useState(() => mobileQuery()?.matches ?? false);

  useEffect(() => {
    const query = mobileQuery();
    if (!query) return;
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  return mobile;
}