import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LuBan as Ban,
  LuBadgePercent as BadgePercent,
  LuCalendarX as CalendarX,
  LuCircleCheck as CircleCheck,
  LuClock as Clock,
  LuCopy as Copy,
  LuEllipsis as Ellipsis,
  LuPencil as Pencil,
  LuPause as Pause,
  LuTrash2 as Trash2,
} from 'react-icons/lu';
import { ServiceCombo, ServiceComboItem } from '../../infra/catalogApi';
import { PromotionStatus } from '../../infra/offersApi';
import { formatCurrencyBRL, formatPercentBR } from '../../utils/formatters';
import { SPRING_SNAPPY } from '../../utils/motion';

/**
 * Peças reaproveitadas pelos cards de combo e de promoção (painel do dono).
 *
 * Separadas do `OfferLists.tsx` para manter cada função dentro do limite de
 * linhas do lint e para que os dois cards compartilhem exatamente o mesmo
 * interruptor, menu e selo de status.
 */

/* ── Formatação ──────────────────────────────────────────────────────────── */

/** Minutos → `1h50`, `3h` ou `45min` (pt-BR). `0` vira string vazia. */
export function formatDuration(minutes: number): string {
  const total = Math.max(Math.round(minutes), 0);
  if (total === 0) return '';
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours > 0 && rest > 0) return `${hours}h${String(rest).padStart(2, '0')}`;
  if (hours > 0) return `${hours}h`;
  return `${rest}min`;
}

/** Preço de tabela do combo: soma dos `originalPrice` dos itens (servidor). */
export function comboListPrice(combo: ServiceCombo): number {
  return combo.items.reduce((acc, item) => acc + (item.originalPrice || 0), 0);
}

/** Economia do combo (tabela − preço do combo), nunca negativa. */
export function comboSavings(combo: ServiceCombo): number {
  return Math.max(comboListPrice(combo) - (combo.comboPrice || 0), 0);
}

/**
 * Desconto exibido no card.
 *
 * O percentual do **servidor tem precedência**: ele é a fonte da verdade do
 * combo e o card não depende da soma dos itens para conhecê-lo. Sem
 * `discountPercent`, deriva da soma dos preços de tabela — e só quando há
 * economia real. `null` = não há desconto: o card **não inventa** percentual.
 *
 * (Preço riscado e economia continuam ligados a `savings > 0`: o card nunca
 * exibe uma tabela que os itens não sustentam.)
 */
export function comboDiscountPercent(combo: ServiceCombo): number | null {
  if (
    combo.discountPercent !== null &&
    combo.discountPercent !== undefined &&
    combo.discountPercent > 0
  ) {
    return combo.discountPercent;
  }
  const savings = comboSavings(combo);
  if (savings <= 0) return null;
  const listPrice = comboListPrice(combo);
  if (listPrice <= 0) return null;
  const derived = Math.round((savings / listPrice) * 100);
  return derived > 0 ? derived : null;
}

/**
 * Duração do combo: `durationMinutes` quando o servidor preencheu; senão a
 * soma das durações dos serviços — derivada, por isso marcada com `~`.
 * Sem duração conhecida devolve string vazia (nada é inventado).
 */
export function comboDurationLabel(
  combo: ServiceCombo,
  serviceDurations: ReadonlyMap<string, number>
): string {
  if (
    combo.durationMinutes !== null &&
    combo.durationMinutes !== undefined &&
    combo.durationMinutes > 0
  ) {
    return formatDuration(combo.durationMinutes);
  }
  const total = combo.items.reduce(
    (acc, item) => acc + (serviceDurations.get(item.serviceId) ?? 0),
    0
  );
  const label = formatDuration(total);
  return label ? `~${label}` : '';
}

/** Percentual com `%` (pt-BR), preservando casa decimal quando não é inteiro. */
export function formatDiscountPercent(percent: number): string {
  const digits = Number.isInteger(percent) ? 0 : 1;
  return formatPercentBR(percent / 100, digits);
}

/* ── Selo de status (ícone + texto) ──────────────────────────────────────── */

/** Ícone de cada status de promoção (o texto vem de `STATUS_LABELS`). */
export const STATUS_ICONS: Record<PromotionStatus, React.ReactNode> = {
  DRAFT: <Pencil size={11} aria-hidden="true" />,
  ACTIVE: <CircleCheck size={11} aria-hidden="true" />,
  PAUSED: <Pause size={11} aria-hidden="true" />,
  EXPIRED: <CalendarX size={11} aria-hidden="true" />,
  EXHAUSTED: <Ban size={11} aria-hidden="true" />,
};

/** Selo de status: ícone + texto, sempre legível (nunca só cor). */
export const OfferBadge: React.FC<{
  icon: React.ReactNode;
  label: string;
  tone: string;
}> = ({ icon, label, tone }) => (
  <span
    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-2xs font-bold ${tone}`}
  >
    {icon}
    {label}
  </span>
);

/* ── Interruptor ativar/desativar ────────────────────────────────────────── */

/*
 * O interruptor dos cards é o componente compartilhado `components/ui/Switch`
 * (trilha 44×24 px, thumb ancorado, área de clique ≥ 44×44, `aria-busy`
 * durante a requisição). `OfferLists` o monta com o rótulo por estado.
 */

/* ── Menu "⋯" ────────────────────────────────────────────────────────────── */

export interface CardMenuItem {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}

/**
 * Menu de ações secundárias do card. "Excluir" entra **por último** (o
 * card monta a lista); fecha com clique fora ou `Escape`.
 */
export const CardMenu: React.FC<{ label: string; items: CardMenuItem[] }> = ({ label, items }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative ml-auto">
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="inline-flex h-11 min-w-11 items-center justify-center rounded-lg border border-border text-text-secondary outline-none transition-colors hover:bg-surface-2 hover:text-text-primary focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Ellipsis size={16} aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label={label}
            className="absolute bottom-full right-0 z-20 mb-1 min-w-40 origin-bottom-right rounded-xl border border-border bg-surface p-1 shadow-lg"
            initial={{ opacity: 0, scale: 0.92, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 4, transition: { duration: 0.12 } }}
            transition={SPRING_SNAPPY}
          >
            {items.map(item => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
                className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus ${item.danger
                    ? 'text-danger hover:bg-danger/10'
                    : 'text-text-secondary hover:bg-surface-2 hover:text-text-primary'
                  }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/** Ícones padrão do menu (mantém rótulos e ícones consistentes nos 2 cards). */
export const MENU_ICONS = {
  duplicate: <Copy size={14} aria-hidden="true" />,
  usages: <BadgePercent size={14} aria-hidden="true" />,
  delete: <Trash2 size={14} aria-hidden="true" />,
  edit: <Pencil size={14} aria-hidden="true" />,
};

/* ── Bloco de preço do combo ─────────────────────────────────────────────── */

/** Preço compacto: preço do combo + tabela riscada + desconto + duração. */
export const ComboPriceBlock: React.FC<{
  combo: ServiceCombo;
  durationLabel: string;
}> = ({ combo, durationLabel }) => {
  const listPrice = comboListPrice(combo);
  const savings = comboSavings(combo);
  const discount = comboDiscountPercent(combo);

  return (
    <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <span className="text-base font-bold text-accent">{formatCurrencyBRL(combo.comboPrice)}</span>
      {savings > 0 && (
        <span className="text-xs text-text-muted line-through">{formatCurrencyBRL(listPrice)}</span>
      )}
      {discount !== null && (
        <span className="rounded-full bg-success/15 px-1.5 py-0.5 text-2xs font-bold text-success">
          -{formatDiscountPercent(discount)}
        </span>
      )}
      {durationLabel && (
        <span className="inline-flex items-center gap-1 text-2xs text-text-muted">
          <Clock size={11} aria-hidden="true" />
          {durationLabel}
        </span>
      )}
      {savings > 0 && (
        <span className="text-2xs text-success">economia de {formatCurrencyBRL(savings)}</span>
      )}
    </div>
  );
};

/* ── Itens do combo ──────────────────────────────────────────────────────── */

/** Itens visíveis antes do "+N" (o resto fica atrás do botão expansível). */
const VISIBLE_ITEMS = 2;

/** Itens do combo: nome + preço de cada um, com "+N" expansível (`aria-expanded`). */
export const ComboItems: React.FC<{
  comboId: string;
  items: ServiceComboItem[];
}> = ({ comboId, items }) => {
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) {
    return <p className="mt-2 text-2xs text-text-muted">Serviços do combo não informados.</p>;
  }

  const hidden = items.length - VISIBLE_ITEMS;
  const visible = expanded ? items : items.slice(0, VISIBLE_ITEMS);
  const listId = `combo-items-${comboId}`;

  return (
    <div className="mt-2">
      <ul id={listId} className="space-y-0.5">
        {visible.map((item, index) => {
          const name = item.serviceName.trim() || 'Serviço';
          return (
            <li
              key={item.id ?? `${item.serviceId}-${index}`}
              className="flex items-center justify-between gap-2 text-xs text-text-secondary"
            >
              <span className="truncate" title={name}>
                {name}
              </span>
              <span className="shrink-0 tabular-nums text-text-primary">
                {formatCurrencyBRL(item.discountedPrice)}
              </span>
            </li>
          );
        })}
      </ul>

      {hidden > 0 && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded(value => !value)}
          className="mt-1 inline-flex min-h-11 items-center rounded-lg px-1 text-2xs font-bold text-accent outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus"
        >
          {expanded ? 'Mostrar menos' : `+${hidden} serviço${hidden > 1 ? 's' : ''}`}
        </button>
      )}
    </div>
  );
};