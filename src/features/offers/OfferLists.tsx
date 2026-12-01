import React from 'react';
import {
  LuBadgePercent as BadgePercent,
  LuCopy as Copy,
  LuPause as Pause,
  LuPencil as Pencil,
  LuPlay as Play,
  LuPower as Power,
  LuTrash2 as Trash2,
} from 'react-icons/lu';
import { ServiceCombo } from '../../infra/catalogApi';
import { Promotion, PromotionStatus } from '../../infra/offersApi';
import { formatCurrencyBRL, formatDateBR } from '../../utils/formatters';

/**
 * Listagem de promoções do painel do dono.
 *
 * O painel **não calcula preço**: mostra exatamente o que o servidor devolveu
 * (valor da regra, status, janela de vigência e usos).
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

/** Botão de ícone com rótulo acessível (ações da listagem). */
export const IconAction: React.FC<{
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: React.ReactNode;
}> = ({ label, onClick, danger, children }) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    aria-label={label}
    className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
      danger
        ? 'border-border text-text-muted hover:border-danger hover:text-danger'
        : 'border-border text-text-secondary hover:bg-surface-2 hover:text-text-primary'
    }`}
  >
    {children}
  </button>
);

export interface PromotionListProps {
  promotions: Promotion[];
  onEdit: (promotion: Promotion) => void;
  onToggle: (promotion: Promotion) => void;
  onDuplicate: (promotion: Promotion) => void;
  onReport: (promotion: Promotion) => void;
  onDelete: (promotion: Promotion) => void;
}

/** Cartão de uma promoção (regra + vigência + ações). */
const PromotionCard: React.FC<{
  promotion: Promotion;
  onEdit: (promotion: Promotion) => void;
  onToggle: (promotion: Promotion) => void;
  onDuplicate: (promotion: Promotion) => void;
  onReport: (promotion: Promotion) => void;
  onDelete: (promotion: Promotion) => void;
}> = ({ promotion, onEdit, onToggle, onDuplicate, onReport, onDelete }) => (
  <li className="rounded-xl border border-border bg-surface p-3.5">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-bold text-text-primary">{promotion.name}</p>
        <p className="mt-0.5 text-xs text-text-secondary">
          {promotion.type === 'PERCENT'
            ? `${promotion.value}% de desconto`
            : `${formatCurrencyBRL(promotion.value)} de desconto`}
          {promotion.code ? ` · cupom ${promotion.code}` : ' · automática'}
        </p>
      </div>
      <span
        className={`shrink-0 rounded-full px-2 py-0.5 text-2xs font-bold ${
          STATUS_STYLES[promotion.status]
        }`}
      >
        {STATUS_LABELS[promotion.status]}
      </span>
    </div>

    <p className="mt-2 text-2xs text-text-muted">
      Válida de {formatDateBR(promotion.startAt)} até {formatDateBR(promotion.endAt)}
      {promotion.maxUses
        ? ` · ${promotion.usedCount}/${promotion.maxUses} usos`
        : ` · ${promotion.usedCount} usos`}
      {promotion.stackable ? ' · empilhável' : ''}
    </p>

    <div className="mt-3 flex flex-wrap gap-1.5">
      <IconAction label="Editar promoção" onClick={() => onEdit(promotion)}>
        <Pencil size={13} />
      </IconAction>
      <IconAction
        label={promotion.status === 'ACTIVE' ? 'Pausar promoção' : 'Ativar promoção'}
        onClick={() => onToggle(promotion)}
      >
        {promotion.status === 'ACTIVE' ? <Pause size={13} /> : <Play size={13} />}
      </IconAction>
      <IconAction label="Duplicar promoção" onClick={() => onDuplicate(promotion)}>
        <Copy size={13} />
      </IconAction>
      <IconAction label="Ver relatório de descontos" onClick={() => onReport(promotion)}>
        <BadgePercent size={13} />
      </IconAction>
      <IconAction label="Remover promoção" danger onClick={() => onDelete(promotion)}>
        <Trash2 size={13} />
      </IconAction>
    </div>
  </li>
);

/** Lista de promoções do salão. */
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
    <ul className="space-y-3">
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
  onEdit: (combo: ServiceCombo) => void;
  onToggle: (combo: ServiceCombo) => void;
  onDuplicate: (combo: ServiceCombo) => void;
  onDelete: (combo: ServiceCombo) => void;
}

/** Desconto total do combo (preço de tabela − preço do combo). */
function comboSavings(combo: ServiceCombo): number {
  const listPrice = combo.items.reduce((acc, item) => acc + (item.originalPrice || 0), 0);
  return Math.max(listPrice - (combo.comboPrice || 0), 0);
}

/** Cartão de um combo (preço do servidor + rateio + ações). */
const ComboCard: React.FC<{
  combo: ServiceCombo;
  onEdit: (combo: ServiceCombo) => void;
  onToggle: (combo: ServiceCombo) => void;
  onDuplicate: (combo: ServiceCombo) => void;
  onDelete: (combo: ServiceCombo) => void;
}> = ({ combo, onEdit, onToggle, onDuplicate, onDelete }) => {
  const savings = comboSavings(combo);
  const listPrice = combo.items.reduce((acc, item) => acc + (item.originalPrice || 0), 0);
  return (
    <li className="rounded-xl border border-border bg-surface p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-text-primary">{combo.name}</p>
          {combo.description && (
            <p className="mt-0.5 text-xs text-text-muted">{combo.description}</p>
          )}
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-2xs font-bold ${
            combo.isActive ? 'bg-success/15 text-success' : 'bg-surface-2 text-text-muted'
          }`}
        >
          {combo.isActive ? 'Ativo' : 'Inativo'}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        {savings > 0 && (
          <span className="text-xs text-text-muted line-through">
            {formatCurrencyBRL(listPrice)}
          </span>
        )}
        <span className="text-base font-bold text-accent">
          {formatCurrencyBRL(combo.comboPrice)}
        </span>
        {savings > 0 && (
          <span className="text-xs font-bold text-success">
            economia de {formatCurrencyBRL(savings)}
          </span>
        )}
      </div>

      <ul className="mt-2 space-y-0.5">
        {combo.items.map(item => (
          <li
            key={`${combo.id}-${item.serviceId}`}
            className="flex items-center justify-between text-xs text-text-secondary"
          >
            <span className="truncate">{item.serviceName}</span>
            <span>{formatCurrencyBRL(item.discountedPrice)}</span>
          </li>
        ))}
      </ul>

      {(combo.validUntil || combo.discountPercent) && (
        <p className="mt-2 text-2xs text-text-muted">
          {combo.discountPercent ? `${combo.discountPercent}% de desconto` : null}
          {combo.discountPercent && combo.validUntil ? ' · ' : null}
          {combo.validUntil ? `válido até ${formatDateBR(combo.validUntil)}` : null}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        <IconAction label="Editar combo" onClick={() => onEdit(combo)}>
          <Pencil size={13} />
        </IconAction>
        <IconAction label="Duplicar combo" onClick={() => onDuplicate(combo)}>
          <Copy size={13} />
        </IconAction>
        <IconAction
          label={combo.isActive ? 'Desativar combo' : 'Ativar combo'}
          onClick={() => onToggle(combo)}
        >
          <Power size={13} />
        </IconAction>
        <IconAction label="Remover combo" danger onClick={() => onDelete(combo)}>
          <Trash2 size={13} />
        </IconAction>
      </div>
    </li>
  );
};

/** Lista de combos do salão. */
export const ComboList: React.FC<ComboListProps> = ({
  combos,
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
    <ul className="space-y-3">
      {combos.map(combo => (
        <ComboCard
          key={combo.id}
          combo={combo}
          onEdit={onEdit}
          onToggle={onToggle}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
};
