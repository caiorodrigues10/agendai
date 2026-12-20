import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';

/** Move `id` para `toIndex` mantendo a ordem relativa dos demais. */
export function moveId(ids: string[], id: string, toIndex: number): string[] {
  const others = ids.filter(x => x !== id);
  const clamped = Math.max(0, Math.min(toIndex, others.length));
  return [...others.slice(0, clamped), id, ...others.slice(clamped)];
}

interface Options {
  ids: string[];
  /** Chamado uma vez, ao soltar (ou ao mover pelo teclado), com a nova ordem. */
  onCommit: (ids: string[]) => Promise<void> | void;
}

const EDGE = 80;
const SCROLL_STEP = 14;
const SETTLE_MS = 260;
const SETTLE_EASING = 'cubic-bezier(0.2, 0, 0, 1)';
const ANIMATION_ID = 'reorder-settle';

interface ActiveDrag {
  id: string;
  /** Distância do ponteiro até o topo do card no momento em que foi agarrado. */
  grab: number;
  pointerY: number;
  raf: number;
  restore: () => void;
}

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Topo do card na tela SEM contar transform (posição "de layout"). */
function layoutTopInViewport(el: HTMLElement): number {
  const parent = el.offsetParent as HTMLElement | null;
  if (!parent) return el.getBoundingClientRect().top;
  return parent.getBoundingClientRect().top + parent.clientTop - parent.scrollTop + el.offsetTop;
}

/**
 * Reordenação por arrastar com ponteiro (mouse e toque) e pelo teclado
 * (setas ↑/↓ na alça). Não usa a API de drag nativa do HTML, que não funciona
 * no celular. Enquanto arrasta, a lista é reordenada ao vivo.
 *
 * Fluidez: o card arrastado acompanha o ponteiro por `transform` a cada frame
 * (sem esperar o React), e os demais deslizam até o novo lugar (técnica FLIP)
 * em vez de pular quando a ordem muda.
 */
export function useDragReorder({ ids, onCommit }: Options) {
  const [draft, setDraft] = useState<string[] | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const idsRef = useRef(ids);
  idsRef.current = ids;
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;
  const draftRef = useRef<string[] | null>(null);
  const elements = useRef(new Map<string, HTMLElement>());
  const cleanup = useRef<(() => void) | null>(null);
  const activeRef = useRef<ActiveDrag | null>(null);
  /** Posição (topo) de cada card ANTES de uma mudança de ordem. */
  const snapshotRef = useRef<Map<string, number> | null>(null);

  useEffect(() => () => cleanup.current?.(), []);

  const takeSnapshot = () => {
    if (snapshotRef.current) return;
    const snap = new Map<string, number>();
    elements.current.forEach((el, id) => snap.set(id, el.getBoundingClientRect().top));
    snapshotRef.current = snap;
  };

  const applyDragTransform = () => {
    const active = activeRef.current;
    const el = active && elements.current.get(active.id);
    if (!active || !el) return;
    const dy = active.pointerY - active.grab - layoutTopInViewport(el);
    el.style.transform = `translate3d(0, ${dy}px, 0)`;
  };

  // Depois de cada render: quem mudou de lugar desliza da posição antiga até a nova.
  useLayoutEffect(() => {
    const snap = snapshotRef.current;
    snapshotRef.current = null;
    if (snap && !prefersReducedMotion()) {
      elements.current.forEach((el, id) => {
        if (id === activeRef.current?.id || typeof el.animate !== 'function') return;
        el.getAnimations?.()
          .filter(a => a.id === ANIMATION_ID)
          .forEach(a => a.cancel());
        const before = snap.get(id);
        if (before === undefined) return;
        const delta = before - el.getBoundingClientRect().top;
        if (Math.abs(delta) < 1) return;
        const anim = el.animate(
          [{ transform: `translate3d(0, ${delta}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
          { duration: SETTLE_MS, easing: SETTLE_EASING }
        );
        anim.id = ANIMATION_ID;
      });
    }
    // O card agarrado acabou de mudar de posição no layout: reancora no ponteiro.
    applyDragTransform();
  });

  const visibleIds = draft
    ? [...draft.filter(id => ids.includes(id)), ...ids.filter(id => !draft.includes(id))]
    : ids;

  const commit = useCallback((next: string[]) => {
    if (next.join('|') === idsRef.current.join('|')) {
      draftRef.current = null;
      setDraft(null);
      return;
    }
    takeSnapshot();
    draftRef.current = next;
    setDraft(next);
    Promise.resolve(commitRef.current(next))
      .catch(() => undefined)
      .finally(() => {
        draftRef.current = null;
        setDraft(null);
      });
  }, []);

  const startDrag = (id: string, event: React.PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    cleanup.current?.();

    const card = elements.current.get(id);
    const body = document.body;
    const prevUserSelect = body.style.userSelect;
    const prevCursor = body.style.cursor;
    body.style.userSelect = 'none';
    body.style.cursor = 'grabbing';

    let restoreCard: () => void = () => undefined;
    if (card) {
      const prev = {
        position: card.style.position,
        zIndex: card.style.zIndex,
        transition: card.style.transition,
        willChange: card.style.willChange,
        transform: card.style.transform,
      };
      if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
      card.style.zIndex = '30';
      // Sem transição: o card precisa colar no ponteiro, sem atraso.
      card.style.transition = 'none';
      card.style.willChange = 'transform';
      restoreCard = () => {
        card.style.position = prev.position;
        card.style.zIndex = prev.zIndex;
        card.style.transition = prev.transition;
        card.style.willChange = prev.willChange;
        card.style.transform = prev.transform;
      };
    }

    const active: ActiveDrag = {
      id,
      grab: card ? event.clientY - card.getBoundingClientRect().top : 0,
      pointerY: event.clientY,
      raf: 0,
      restore: () => {
        restoreCard();
        body.style.userSelect = prevUserSelect;
        body.style.cursor = prevCursor;
      },
    };
    activeRef.current = active;

    draftRef.current = [...idsRef.current];
    setDraft(draftRef.current);
    setDraggingId(id);

    const tick = () => {
      applyDragTransform();
      active.raf = window.requestAnimationFrame(tick);
    };
    if (typeof window.requestAnimationFrame === 'function')
      active.raf = requestAnimationFrame(tick);

    const onMove = (ev: PointerEvent) => {
      active.pointerY = ev.clientY;
      const current = draftRef.current;
      if (!current) return;
      const others = current.filter(x => x !== id);
      let target = 0;
      for (const other of others) {
        const el = elements.current.get(other);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (ev.clientY > rect.top + rect.height / 2) target += 1;
      }
      const next = moveId(current, id, target);
      if (next.join('|') !== current.join('|')) {
        takeSnapshot();
        draftRef.current = next;
        setDraft(next);
      }
      if (ev.clientY < EDGE) window.scrollBy(0, -SCROLL_STEP);
      else if (ev.clientY > window.innerHeight - EDGE) window.scrollBy(0, SCROLL_STEP);
    };

    const finish = (save: boolean) => {
      cleanup.current?.();
      const final = draftRef.current;
      // Guarda a posição visual (com o card ainda "solto" no ponteiro) para ele
      // deslizar até o lugar final em vez de estalar.
      takeSnapshot();
      active.restore();
      activeRef.current = null;
      setDraggingId(null);
      if (save && final) commit(final);
      else {
        draftRef.current = null;
        setDraft(null);
      }
    };
    const onUp = () => finish(true);
    const onCancel = () => finish(false);

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    cleanup.current = () => {
      window.cancelAnimationFrame?.(active.raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      cleanup.current = null;
    };
  };

  const onHandleKeyDown = (id: string, event: React.KeyboardEvent) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const current = idsRef.current;
    const index = current.indexOf(id);
    const to = index + (event.key === 'ArrowUp' ? -1 : 1);
    if (index < 0 || to < 0 || to >= current.length) return;
    commit(moveId(current, id, to));
  };

  const setItemRef = (id: string) => (el: HTMLElement | null) => {
    if (el) elements.current.set(id, el);
    else elements.current.delete(id);
  };

  const getHandleProps = (id: string, label: string) => ({
    type: 'button' as const,
    title: 'Arraste para mudar a ordem',
    'aria-label': `Mudar a ordem de ${label}. Arraste ou use as setas para cima e para baixo.`,
    style: { touchAction: 'none' as const },
    onPointerDown: (event: React.PointerEvent) => startDrag(id, event),
    onKeyDown: (event: React.KeyboardEvent) => onHandleKeyDown(id, event),
  });

  return { orderedIds: visibleIds, draggingId, setItemRef, getHandleProps };
}
