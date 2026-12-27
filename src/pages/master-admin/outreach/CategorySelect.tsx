import React, { useRef, useState } from 'react';
import type { OutreachCategory } from '../../../infra/adminOutreachApi';
import { input } from './shared';

const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function CategorySelect({ list, value, onChange }: { list: OutreachCategory[]; value: string; onChange: (id: string) => void }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const current = list.find((c) => c.id === value);
  const found = list.filter((c) => plain(c.name).includes(plain(search)));
  const close = () => { setOpen(false); setSearch(''); };

  return (
    <div className="space-y-2">
      <button ref={trigger} type="button" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))} className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-surface-2 px-4 py-3 text-left">
        <span><span className="block text-xs text-text-muted">Categoria</span><strong>{current?.name}</strong></span>
        <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="space-y-2 rounded-xl border border-border p-2 motion-safe:animate-fade-in-down">
          <input className={input} onKeyDown={(e) => { if (e.key === 'Escape') { close(); trigger.current?.focus(); } }} aria-label="Buscar categoria" placeholder="Buscar categoria…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <ul className="grid max-h-72 gap-1 overflow-y-auto sm:grid-cols-2">
            {found.map((c) => (
              <li key={c.id}>
                <button type="button" aria-current={c.id === value} onClick={() => { onChange(c.id); close(); }} className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm ${c.id === value ? 'border-accent bg-surface-2' : 'border-transparent hover:bg-surface-2'}`}>
                  {c.name}
                  {c.active && <span className="text-xs text-accent">Ativa</span>}
                </button>
              </li>
            ))}
          </ul>
          {!found.length && <p className="text-sm text-text-muted">Nenhuma categoria com esse nome.</p>}
        </div>
      )}
    </div>
  );
}
