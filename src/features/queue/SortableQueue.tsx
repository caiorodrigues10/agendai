import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import { LuGripVertical } from 'react-icons/lu';
import type { QueueItem } from '../../types';

interface SortableQueueProps {
  items: QueueItem[];
  canReorder: boolean;
  renderItem: (item: QueueItem, position: number) => ReactNode;
  /** `insertAt` é a posição entre quem está esperando (0 = próximo). */
  onMove: (id: string, insertAt: number) => Promise<void>;
  onError: (error: unknown) => void;
}

/** Fila com quem está em atendimento fixo no topo e a espera arrastável. */
export function SortableQueue({ items, canReorder, renderItem, onMove, onError }: SortableQueueProps) {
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
        <p className="mb-2 text-sm text-text-secondary">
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
              enabled={canReorder && !saving && ids.length > 1}
              showHandle={canReorder && ids.length > 1}
              onDrop={() => void commit(id, draftRef.current ?? ids)}
              onStep={delta => step(id, delta)}
            >
              {renderItem(item, index + 1)}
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
  enabled: boolean;
  showHandle: boolean;
  children: ReactNode;
  onDrop: () => void;
  onStep: (delta: number) => void;
}

function Row({ id, name, enabled, showHandle, children, onDrop, onStep }: RowProps) {
  const controls = useDragControls();
  const start = (event: PointerEvent) => {
    if (!enabled) return;
    event.preventDefault();
    controls.start(event);
  };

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
      {showHandle && (
        <button
          type="button"
          aria-label={`Mover ${name}. Use as setas para cima e para baixo.`}
          className="mb-2 flex w-9 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-xl text-text-muted hover:bg-surface hover:text-text-primary active:cursor-grabbing"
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
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </Reorder.Item>
  );
}