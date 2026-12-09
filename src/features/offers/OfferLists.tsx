import React, { useRef, useState } from 'react';
import {
  LuCalendarClock as CalendarClock,
  LuCalendarDays as CalendarDays,
  LuCircleSlash as CircleSlash,
  LuClock as Clock,
} from 'react-icons/lu';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Switch } from '../../components/ui/Switch';
import { ServiceCombo } from '../../infra/catalogApi';
import { Promotion, PromotionStatus } from '../../infra/offersApi';
import { formatDateBR, formatCurrencyBRL } from '../../utils/formatters';
import {
  CardMenu,
  ComboItems,
  ComboPriceBlock,
  MENU_ICONS,
  OfferBadge,
  STATUS_ICONS,
  comboDurationLabel,
} from './OfferCardParts';

/**
 * Listagem de combos e promoções do painel do dono.
 *
 * O painel **não calcula preço**: mostra exatamente o que o servidor devolveu
 * (preço do combo, rateio dos itens, status e vigência). O que é derivado na
 * UI — soma das durações, desconto sobre a tabela — é marcado como aproximado
 * ou só aparece quando existe economia real.
 */

export const STATUS_LABELS: Record<PromotionStatus, string> = {
  DRAFT: 'Rascunho',
  ACTIVE: 'Ativa',
  PAUSED: 'Pausada',
  EXPIRED: 'Expirada',
  EXHAUSTED: 'Esgotada',
};

export const STATUS_STYLES: Record<PromotionStatus, string> = {
  DRAFT: 'bg-surface-2 text-text-muted',
  ACTIVE: 'bg-success/15 text-success',
  PAUSED: 'bg-warning/15 text-warning',
  EXPIRED: 'bg-surface-2 text-text-muted',
  EXHAUSTED: 'bg-danger/15 text-danger',
};

/** Ação de card que devolve `void` ou uma promise (para o `ConfirmDialog`). */
type CardAction<T> = (entity: T) => void | Promise<void>;

/**
 * Estado de carregamento do interruptor ativar/desativar.
 *
 * Enquanto a promise do `onToggle` não resolve, o controle fica `disabled`
 * (com `aria-busy`) e um ref trava o acionamento **antes** do re-render —
 * não existe duplo clique. O `finally` reabilita em sucesso e em falha: como
 * a lista não faz atualização otimista, uma falha mantém o estado anterior
 * na tela e o erro aparece em `OffersManager` (`catalog.error`).
 */
function useToggleBusy(onToggle: () => void | Promise<void>): {
  busy: boolean;
  run: () => Promise<void>;
} {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const run = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await onToggle();
    } catch {
      // A falha já é tratada pelo dono do estado (a API de ofertas grava
      // `catalog.error`); aqui o papel é só reabilitar o controle. Sem
      // atualização otimista, o estado exibido permanece o anterior.
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return { busy, run };
}

/** Selo da promoção: `DRAFT` que ainda não começou aparece como "Agendada". */
function promotionBadge(promotion: Promotion): {
  icon: React.ReactNode;
  label: string;
  tone: string;
} {
  const startsAt = new Date(promotion.startAt).getTime();
  if (promotion.status === 'DRAFT' && Number.isFinite(startsAt) && startsAt > Date.now()) {
    return {
      icon: <CalendarClock size={11} aria-hidden="true" />,
      label: 'Agendada',
      tone: 'bg-accent/15 text-accent',
    };
  }
  return {
    icon: STATUS_ICONS[promotion.status],
    label: STATUS_LABELS[promotion.status],
    tone: STATUS_STYLES[promotion.status],
  };
}

/** Linha de ações padrão: interruptor + "Editar" + menu "⋯". */
const CardActions: React.FC<{
  switchControl: React.ReactNode;
  onEdit: () => void;
  editLabel: string;
  children: React.ReactNode;
}> = ({ switchControl, onEdit, editLabel, children }) => (
  <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
    {switchControl}
    <button
      type="button"
      onClick={onEdit}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-bold text-text-secondary outline-none transition-colors hover:bg-surface-2 hover:text-text-primary focus-visible:ring-2 focus-visible:ring-focus"
    >
      {MENU_ICONS.edit}
      {editLabel}
    </button>
    {children}
  </div>
);

export interface PromotionListProps {
  promotions: Promotion[];
  onEdit: (promotion: Promotion) => void;
  onToggle: CardAction<Promotion>;
  onDuplicate: (promotion: Promotion) => void;
  onReport: (promotion: Promotion) => void;
  onDelete: CardAction<Promotion>;
}

/** Cartão de uma promoção (regra + vigência + interruptor + menu). */
const PromotionCard: React.FC<{
  promotion: Promotion;
  onEdit: (promotion: Promotion) => void;
  onToggle: CardAction<Promotion>;
  onDuplicate: (promotion: Promotion) => void;
  onReport: (promotion: Promotion) => void;
  onDelete: CardAction<Promotion>;
}> = ({ promotion, onEdit, onToggle, onDuplicate, onReport, onDelete }) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const toggle = useToggleBusy(() => onToggle(promotion));
  const active = promotion.status === 'ACTIVE';
  const badge = promotionBadge(promotion);

  return (
    <li
      className={`flex h-full min-w-0 flex-col rounded-xl border border-border bg-surface p-3.5 transition-opacity ${active ? '' : 'opacity-70'
        }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-text-primary" title={promotion.name}>
            {promotion.name}
          </p>
          <p className="mt-0.5 text-xs text-text-secondary">
            {promotion.type === 'PERCENT'
              ? `${promotion.value}% de desconto`
              : `${formatCurrencyBRL(promotion.value)} de desconto`}
            {promotion.code ? ` · cupom ${promotion.code}` : ' · automática'}
          </p>
        </div>
        <OfferBadge icon={badge.icon} label={badge.label} tone={badge.tone} />
      </div>

      <p className="mt-2 text-2xs text-text-muted">
        Válida de {formatDateBR(promotion.startAt)} até {formatDateBR(promotion.endAt)}
        {promotion.maxUses
          ? ` · ${promotion.usedCount}/${promotion.maxUses} usos`
          : ` · ${promotion.usedCount} usos`}
        {promotion.stackable ? ' · empilhável' : ''}
      </p>

      <CardActions
        editLabel="Editar"
        onEdit={() => onEdit(promotion)}
        switchControl={
          <Switch
            checked={active}
            onToggle={() => void toggle.run()}
            label={active ? 'Pausar promoção' : 'Ativar promoção'}
            busy={toggle.busy}
          />
        }
      >
        <CardMenu
          label="Mais ações da promoção"
          items={[
            {
              label: 'Duplicar',
              icon: MENU_ICONS.duplicate,
              onClick: () => onDuplicate(promotion),
            },
            {
              label: 'Ver usos',
              icon: MENU_ICONS.usages,
              onClick: () => onReport(promotion),
            },
            {
              label: 'Excluir',
              icon: MENU_ICONS.delete,
              danger: true,
              onClick: () => setConfirmDelete(true),
            },
          ]}
        />
      </CardActions>

      <ConfirmDialog
        open={confirmDelete}
        title="Excluir promoção"
        message={`Deseja realmente excluir a promoção "${promotion.name}"? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        variant="danger"
        onConfirm={() => {
          void Promise.resolve(onDelete(promotion)).finally(() => setConfirmDelete(false));
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </li>
  );
};

/** Lista de promoções do salão (grade de 1 coluna → 2 em telas médias). */
export const PromotionList: React.FC<PromotionListProps> = ({
  promotions,
  onEdit,
  onToggle,
  onDuplicate,
  onReport,
  onDelete,
}) => {
  if (promotions.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-text-muted">
        Nenhuma promoção cadastrada. Crie um cupom ou uma promoção automática.
      </p>
    );
  }
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {promotions.map(promotion => (
        <PromotionCard
          key={promotion.id}
          promotion={promotion}
          onEdit={onEdit}
          onToggle={onToggle}
          onDuplicate={onDuplicate}
          onReport={onReport}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
};

export interface ComboListProps {
  combos: ServiceCombo[];
  /** Duração por serviço (`id → minutos`) para derivar a duração do combo. */
  serviceDurations?: ReadonlyMap<string, number>;
  onEdit: (combo: ServiceCombo) => void;
  onToggle: CardAction<ServiceCombo>;
  onDuplicate: (combo: ServiceCombo) => void;
  onDelete: CardAction<ServiceCombo>;
}

/**
 * Cartão de um combo (preço do servidor + itens + interruptor + menu).
 *
 * Hierarquia: nome/descrição → duração (neutra, junto do subtítulo) → chip
 * de vigência → preço em 2 linhas → itens → ações. Verde forte só no preço
 * final; o selo aparece apenas quando **inativo** (o interruptor já indica o
 * estado ativo) e o card inativo perde opacidade inteiro, preço incluso.
 */
const ComboCard: React.FC<{
  combo: ServiceCombo;
  serviceDurations: ReadonlyMap<string, number>;
  onEdit: (combo: ServiceCombo) => void;
  onToggle: CardAction<ServiceCombo>;
  onDuplicate: (combo: ServiceCombo) => void;
  onDelete: CardAction<ServiceCombo>;
}> = ({ combo, serviceDurations, onEdit, onToggle, onDuplicate, onDelete }) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const toggle = useToggleBusy(() => onToggle(combo));
  const active = combo.isActive;
  const durationLabel = comboDurationLabel(combo, serviceDurations);
  const validity = combo.validUntil
    ? combo.validFrom
      ? `Válido de ${formatDateBR(combo.validFrom)} até ${formatDateBR(combo.validUntil)}`
      : `Válido até ${formatDateBR(combo.validUntil)}`
    : combo.validFrom
      ? `Válido a partir de ${formatDateBR(combo.validFrom)}`
      : null;

  return (
    <li
      className={`flex h-full min-w-0 flex-col rounded-xl border border-border bg-surface p-3.5 transition-opacity ${active ? '' : 'opacity-50'
        }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-text-primary" title={combo.name}>
            {combo.name}
          </p>
          {combo.description && (
            <p className="mt-0.5 truncate text-xs text-text-muted" title={combo.description}>
              {combo.description}
            </p>
          )}
          {durationLabel && (
            <p className="mt-1 flex items-center gap-1 text-2xs text-text-muted">
              <Clock size={11} aria-hidden="true" />
              {durationLabel}
            </p>
          )}
        </div>
        {/* Só o inativo ganha selo discreto em cinza: o próprio interruptor
            (verde quando ligado) indica o estado ativo. */}
        {!active && (
          <OfferBadge
            icon={<CircleSlash size={11} aria-hidden="true" />}
            label="Inativo"
            tone="bg-surface-2 text-text-muted"
          />
        )}
      </div>

      {/* Chip de vigência abaixo do subtítulo, só quando há período. */}
      {validity && (
        <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-2xs text-text-secondary">
          <CalendarDays size={11} aria-hidden="true" />
          {validity}
        </span>
      )}

      <ComboPriceBlock combo={combo} />

      <ComboItems comboId={combo.id} items={combo.items} />

      <CardActions
        editLabel="Editar"
        onEdit={() => onEdit(combo)}
        switchControl={
          <Switch
            checked={active}
            onToggle={() => void toggle.run()}
            label={active ? 'Desativar combo' : 'Ativar combo'}
            busy={toggle.busy}
          />
        }
      >
        <CardMenu
          label="Mais ações do combo"
          items={[
            {
              label: 'Duplicar',
              icon: MENU_ICONS.duplicate,
              onClick: () => onDuplicate(combo),
            },
            {
              label: 'Excluir',
              icon: MENU_ICONS.delete,
              danger: true,
              onClick: () => setConfirmDelete(true),
            },
          ]}
        />
      </CardActions>

      <ConfirmDialog
        open={confirmDelete}
        title="Excluir combo"
        message={`Deseja realmente excluir o combo "${combo.name}"? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        variant="danger"
        onConfirm={() => {
          void Promise.resolve(onDelete(combo)).finally(() => setConfirmDelete(false));
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </li>
  );
};

/** Lista de combos do salão (grade de 1 coluna → 2 em telas médias). */
export const ComboList: React.FC<ComboListProps> = ({
  combos,
  serviceDurations,
  onEdit,
  onToggle,
  onDuplicate,
  onDelete,
}) => {
  if (combos.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-text-muted">
        Nenhum combo cadastrado. Comece agrupando dois ou mais serviços.
      </p>
    );
  }
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {combos.map(combo => (
        <ComboCard
          key={combo.id}
          combo={combo}
          serviceDurations={serviceDurations ?? new Map()}
          onEdit={onEdit}
          onToggle={onToggle}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
};