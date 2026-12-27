import React from 'react';

export const input = 'w-full min-h-11 rounded-xl border border-border bg-transparent px-3 py-2 text-base sm:text-sm';
export const primary = 'shrink-0 [overflow-wrap:normal] transition active:scale-[0.97] min-h-11 rounded-xl bg-accent px-5 text-sm font-bold text-accent-fg hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50';
export const secondary = 'shrink-0 [overflow-wrap:normal] transition active:scale-[0.97] min-h-11 rounded-xl border border-border px-4 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50';
export const card = 'min-w-0 space-y-4 rounded-2xl border border-border p-4 sm:p-5';

export const LABEL: Record<string, string> = {
  NEW: 'Novo', SENT: 'Enviado', REPLIED: 'Respondeu', OPTED_OUT: 'Saiu da lista', INVALID: 'Inválido',
  DRAFT: 'Rascunho', RUNNING: 'Enviando', PAUSED: 'Pausada', COMPLETED: 'Concluída', CANCELED: 'Cancelada',
  PENDING: 'Na fila', SENDING: 'Validando envio', ACCEPTED: 'Aceito', DELIVERED: 'Entregue', FAILED: 'Falhou', SKIPPED: 'Pulado',
};

export interface Confirm { title: string; message: string; run: () => Promise<unknown> }

export interface TabProps {
  canManage: boolean;
  busy: boolean;
  run: (task: () => Promise<unknown>, done?: string) => Promise<void>;
  ask: (confirm: Confirm) => void;
}

export function Badge({ status }: { status: string }) {
  let tone = 'bg-surface-2';
  if (['NEW', 'RUNNING', 'REPLIED', 'SENT', 'ACCEPTED', 'DELIVERED', 'COMPLETED'].includes(status)) tone = 'border border-accent';
  if (['INVALID', 'FAILED', 'OPTED_OUT', 'CANCELED'].includes(status)) tone = 'border border-danger text-danger';
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{LABEL[status] ?? status}</span>;
}

export function Pager({ meta, onPage }: { meta: { page: number; limit: number; total: number }; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(meta.total / meta.limit));
  if (pages === 1) return null;
  return (
    <div className="flex items-center justify-center gap-3 text-sm">
      <button type="button" className={secondary} disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Anterior</button>
      <span>{meta.page} de {pages}</span>
      <button type="button" className={secondary} disabled={meta.page >= pages} onClick={() => onPage(meta.page + 1)}>Próxima</button>
    </div>
  );
}
