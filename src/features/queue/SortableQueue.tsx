import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import { LuChevronDown, LuChevronUp, LuGripVertical } from 'react-icons/lu';
import type { QueueItem } from '../../types';

interface SortableQueueProps {
  items: QueueItem[];
  canReorder: boolean;
  /** `dragHandle` só vem quando `inlineHandle` está ligado: o card o desenha por dentro. */
  renderItem: (item: QueueItem, position: number, dragHandle?: ReactNode) => ReactNode;
  /** Coloca a alça de arraste dentro do card (melhor no celular) em vez de ao lado. */
  inlineHandle?: boolean;
  /** `insertAt` é a posição entre quem está esperando (0 = próximo). */
  onMove: (id: string, insertAt: number) => Promise<void>;
  onError: (error: unknown) => void;
}

/** Fila com quem está em atendimento fixo no topo e a espera arrastável. */
export function SortableQueue({
  items,
  canReorder,
  renderItem,
  inlineHandle = false,
  onMove,
  onError,
}: SortableQueueProps) {
  const waiting = items.filter(item => item.status === 'waiting');
  const others = items.filter(item => item.status !== 'waiting');
  const serverIds = waiting.map(item => item.id);
  // Ordem local só existe durante o arraste e o salvamento.
  const [draft, setDraft] = useState<string[] | null>(null);
  const draftRef = useRef<string[] | null>(null);
  const [saving, setSaving] = useState(false);

  const ids = draft
    ? [...draft.filter(id => serverIds.includes(id)), ...serverIds.filter(id => !draft.includes(id))]
    : serverIds;

  const preview = (next: string[]) => {
    draftRef.current = next;
    setDraft(next);
  };

  const commit = async (id: string, next: string[]) => {
    const insertAt = next.indexOf(id);
    if (insertAt < 0 || insertAt === serverIds.indexOf(id)) {
      setDraft(null);
      return;
    }
    preview(next);
    setSaving(true);
    try {
      await onMove(id, insertAt);
    } catch (error) {
      onError(error);
    } finally {
      draftRef.current = null;
      setDraft(null);
      setSaving(false);
    }
  };

  const step = (id: string, delta: number) => {
    const from = ids.indexOf(id);
    const to = from + delta;
    if (saving || to < 0 || to >= ids.length) return;
    const next = [...ids];
    next.splice(from, 1);
    next.splice(to, 0, id);
    void commit(id, next);
  };

  return (
    <>
      {others.map(item => (
        <div key={item.id}>{renderItem(item, 1)}</div>
      ))}
      {canReorder && ids.length > 1 && (
        <p className="mb-2 text-xs text-text-secondary sm:text-sm">
          Segure em <LuGripVertical aria-label="alça" className="inline" /> e arraste para mudar a vez.
        </p>
      )}
      <Reorder.Group axis="y" values={ids} onReorder={preview} aria-busy={saving}>
        {ids.map((id, index) => {
          const item = waiting.find(entry => entry.id === id);
          if (!item) return null;
          return (
            <Row
              key={id}
              id={id}
              name={item.customerName}
              index={index}
              total={ids.length}
              enabled={canReorder && !saving && ids.length > 1}
              showHandle={canReorder && ids.length > 1}
              inlineHandle={inlineHandle}
              onDrop={() => void commit(id, draftRef.current ?? ids)}
              onStep={delta => step(id, delta)}
            >
              {handle => renderItem(item, index + 1, handle)}
            </Row>
          );
        })}
      </Reorder.Group>
    </>
  );
}

interface RowProps {
  id: string;
  name: string;
  /** Posição (0 = próximo) e total de quem espera, para habilitar Subir/Descer. */
  index: number;
  total: number;
  enabled: boolean;
  showHandle: boolean;
  inlineHandle: boolean;
  children: (handle: ReactNode) => ReactNode;
  onDrop: () => void;
  onStep: (delta: number) => void;
}

function Row({
  id,
  name,
  index,
  total,
  enabled,
  showHandle,
  inlineHandle,
  children,
  onDrop,
  onStep,
}: RowProps) {
  const controls = useDragControls();
  const start = (event: PointerEvent) => {
    if (!enabled) return;
    event.preventDefault();
    controls.start(event);
  };

  const handle = showHandle ? (
    <button
      type="button"
      aria-label={`Mover ${name}. Use as setas para cima e para baixo.`}
      className={
        inlineHandle
          ? 'flex h-11 w-8 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-lg text-text-muted hover:bg-surface-2 active:cursor-grabbing'
          : 'flex min-h-11 w-11 flex-1 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-lg border border-border bg-surface text-text-muted active:cursor-grabbing'
      }
      // Inline de propósito: o `button { touch-action: manipulation }` do base.css (sem camada)
      // vence a classe `touch-none` do Tailwind e o navegador rouba o gesto para rolar a página.
      style={{ touchAction: 'none' }}
      onPointerDown={event => {
        event.stopPropagation();
        start(event);
      }}
      onKeyDown={event => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        onStep(event.key === 'ArrowUp' ? -1 : 1);
      }}
    >
      <LuGripVertical size={20} aria-hidden="true" />
    </button>
  ) : null;

  const stepButton = (delta: -1 | 1) => {
    const disabled = !enabled || (delta === -1 ? index === 0 : index === total - 1);
    return (
      <button
        type="button"
        data-testid={delta === -1 ? 'queue-move-up' : 'queue-move-down'}
        aria-label={`${delta === -1 ? 'Subir' : 'Descer'} ${name} na fila`}
        disabled={disabled}
        onClick={() => onStep(delta)}
        className="flex min-h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-text-secondary hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-35"
      >
        {delta === -1 ? (
          <LuChevronUp size={20} aria-hidden="true" />
        ) : (
          <LuChevronDown size={20} aria-hidden="true" />
        )}
      </button>
    );
  };

  // Coluna da esquerda: Subir, alça de arrastar e Descer (setas funcionam sem gesto, no celular).
  const sideControls = handle ? (
    <div className="mb-3 flex w-11 shrink-0 flex-col gap-1">
      {stepButton(-1)}
      {handle}
      {stepButton(1)}
    </div>
  ) : null;

  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      whileDrag={{ scale: 1.02 }}
      className="relative flex list-none items-stretch gap-1"
      // Com o mouse dá para arrastar o balão inteiro; no toque, só a alça, para a tela continuar rolando.
      onPointerDown={event => {
        const onControl = (event.target as HTMLElement).closest('button, a, input, select');
        if (event.pointerType === 'mouse' && event.button === 0 && !onControl) start(event);
      }}
    >
      {inlineHandle ? (
        <div className="min-w-0 flex-1">{children(handle)}</div>
      ) : (
        <>
          {sideControls}
          <div className="min-w-0 flex-1">{children(undefined)}</div>
        </>
      )}
    </Reorder.Item>
  );
}