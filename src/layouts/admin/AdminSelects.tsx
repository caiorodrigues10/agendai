/**
 * Troca a lista nativa de todo <select> do painel por uma lista no visual do sistema.
 * O <select> continua sendo a fonte do valor: ao escolher, disparamos o "change" dele.
 */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const pick = (target: EventTarget | null) =>
  target instanceof HTMLSelectElement && !target.multiple && !target.disabled ? target : null;

function Panel({ select, onClose }: { select: HTMLSelectElement; onClose: () => void }) {
  const options = Array.from(select.options).filter((o) => !o.hidden && !(o.disabled && !o.value));
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(() => Math.max(0, options.findIndex((o) => o.selected)));
  const found = options.filter((o) => plain(o.text).includes(plain(search)));
  const mobile = window.matchMedia?.('(max-width: 639px)').matches ?? false;
  const searchable = options.length > 8;
  const title = select.getAttribute('aria-label') || select.labels?.[0]?.firstChild?.textContent || 'Escolha uma opção';

  const box = select.getBoundingClientRect();
  const width = Math.min(Math.max(box.width, 240), window.innerWidth - 16);
  const below = window.innerHeight - box.bottom - 16;
  const up = below < 280 && box.top > below;
  const style: React.CSSProperties = mobile ? {} : {
    width,
    left: Math.max(8, Math.min(box.left, window.innerWidth - width - 8)),
    maxHeight: Math.min(360, up ? box.top - 16 : below),
    ...(up ? { bottom: window.innerHeight - box.top + 6 } : { top: box.bottom + 6 }),
  };

  const choose = (option?: HTMLOptionElement) => {
    if (!option || option.disabled) return;
    if (option.value !== select.value) {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(select, option.value);
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!['Escape', 'Tab', 'ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape' || e.key === 'Tab') onClose();
      else if (e.key === 'Enter') choose(found[active]);
      else setActive((i) => Math.max(0, Math.min(found.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  return createPortal(
    <div className="fixed inset-0 z-[200]">
      <div data-testid="select-backdrop" className={`absolute inset-0 ${mobile ? 'bg-black/60' : ''}`} onClick={onClose} />
      <div
        role="dialog"
        aria-label={title}
        style={style}
        className={`flex flex-col overflow-hidden border border-border bg-surface text-text-primary shadow-2xl motion-safe:animate-page-in ${mobile ? 'absolute inset-x-0 bottom-0 max-h-[75dvh] rounded-t-3xl pb-[env(safe-area-inset-bottom)]' : 'fixed rounded-2xl'}`}
      >
        {mobile && (
          <div className="flex items-center justify-between gap-3 px-4 pt-3">
            <strong className="text-base">{title}</strong>
            <button type="button" className="min-h-11 px-2 text-sm text-text-muted" onClick={onClose}>Fechar</button>
          </div>
        )}
        {searchable && (
          <input
            autoFocus={!mobile}
            aria-label="Buscar opção"
            placeholder="Buscar…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setActive(0); }}
            className="mx-2 mt-2 min-h-11 shrink-0 rounded-xl border border-border bg-bg px-3 text-base sm:text-sm"
          />
        )}
        <ul role="listbox" aria-label={title} className="min-h-0 overflow-y-auto overscroll-contain p-2">
          {found.map((o, i) => {
            const selected = o.value === select.value;
            return (
              <li key={`${o.value}-${i}`} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  disabled={o.disabled}
                  ref={i === active ? (node) => node?.scrollIntoView?.({ block: 'nearest' }) : undefined}
                  onClick={() => choose(o)}
                  onMouseEnter={() => setActive(i)}
                  className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-base disabled:opacity-40 sm:min-h-10 sm:text-sm ${i === active ? 'bg-surface-2' : ''} ${selected ? 'font-bold text-accent' : ''}`}
                >
                  <span>{o.text}</span>
                  {selected && <span aria-hidden="true">✓</span>}
                </button>
              </li>
            );
          })}
          {!found.length && <li className="p-3 text-sm text-text-muted">Nenhuma opção com esse nome.</li>}
        </ul>
      </div>
    </div>,
    select.closest('dialog') ?? document.body,
  );
}

export function AdminSelects() {
  const [select, setSelect] = useState<HTMLSelectElement | null>(null);

  useEffect(() => {
    let start: { x: number; y: number } | null = null;
    const open = (e: Event) => {
      const found = pick(e.target);
      if (!found) return;
      e.preventDefault();
      found.focus({ preventScroll: true });
      setSelect(found);
    };
    const onMouse = (e: MouseEvent) => { if (e.button === 0) open(e); };
    const onKey = (e: KeyboardEvent) => { if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) open(e); };
    const onTouchStart = (e: TouchEvent) => { start = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
    // No celular só abre se foi um toque, não o começo de uma rolagem.
    const onTouchEnd = (e: TouchEvent) => {
      const end = e.changedTouches[0];
      if (start && Math.hypot(end.clientX - start.x, end.clientY - start.y) < 10) open(e);
    };
    document.addEventListener('mousedown', onMouse, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
    document.addEventListener('touchend', onTouchEnd, { capture: true, passive: false });
    return () => {
      document.removeEventListener('mousedown', onMouse, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('touchstart', onTouchStart, true);
      document.removeEventListener('touchend', onTouchEnd, true);
    };
  }, []);

  if (!select) return null;
  return <Panel select={select} onClose={() => { setSelect(null); select.focus({ preventScroll: true }); }} />;
}
