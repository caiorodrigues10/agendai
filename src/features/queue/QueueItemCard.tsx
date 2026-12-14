import React, { useEffect, useState } from 'react';
import { QueueItem, Service, StaffMember } from '../../types';
import { DynamicIcon } from '../../components/ui/DynamicIcon';
import {
  LuMessageCircle as MessageCircle,
  LuTrash2 as Trash2,
  LuLogOut as LogOut,
  LuCircleCheck as CheckCircle,
  LuBell as Bell,
  LuClock as Clock,
  LuUndo2 as Undo2,
  LuLoaderCircle as Loader2,
  LuCreditCard as CreditCard,
  LuBanknote as Banknote,
  LuSmartphone as Smartphone,
  LuUserPlus as UserPlus,
  LuScissors as Scissors,
  LuFlaskConical as FlaskConical,
  LuPhone as Phone,
  LuChevronDown as ChevronDown,
  LuTimer as Timer,
} from 'react-icons/lu';
import { notificationsApi } from '../../infra/notificationsApi';
import { clientsApi, ProcedureRecord } from '../../infra/clientsApi';
import { getErrorMessage } from '../../utils/errorMessage';
import { buildWhatsAppUrl } from '../../utils/whatsappUtils';
import { maskPhone } from '../../utils/documentUtils';
import { RetailCheckoutBlock } from '../../components/domain/RetailCheckoutBlock';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import type { RetailSalePayload } from '../../infra/productsApi';

interface QueueItemCardProps {
  item: QueueItem;
  service: Service | undefined;
  position: number;
  isAdmin: boolean;
  isCurrentUser: boolean;
  shopName?: string;
  barbershopId?: string;
  staff?: StaffMember[];
  currentUserId?: string;
  /** Staff + Pro only. Public queue must omit this so the card stays provider-free. */
  enableProductSales?: boolean;
  canOverrideProductPrice?: boolean;
  onStatusChange: (
    id: string,
    status: QueueItem['status'],
    extras?: { paymentMethod?: QueueItem['paymentMethod']; commissionSplits?: { professionalId: string; percentage: number }[]; retailSale?: import('../../infra/productsApi').RetailSalePayload; procedure?: { title: string; professionalName?: string; formula?: string; details?: string; serviceName?: string } }
  ) => void | Promise<void>;
  onLeaveQueue: (id: string) => void | Promise<void>;
  onReturnToQueue?: (item: QueueItem) => void;
  onAddDependent?: (item: QueueItem) => void;
  onNotify?: (message: string, type: 'success' | 'error' | 'bot') => void;
  /** Alça de arraste (fila da equipe). Quando vier, aparece dentro do card. */
  dragHandle?: React.ReactNode;
}

export const QueueItemCard: React.FC<QueueItemCardProps> = ({
  item,
  service,
  position,
  isAdmin,
  isCurrentUser,
  shopName = 'salão',
  barbershopId,
  staff = [],
  currentUserId,
  enableProductSales = false,
  canOverrideProductPrice = false,
  onStatusChange,
  onLeaveQueue,
  onReturnToQueue,
  onAddDependent,
  onNotify,
  dragHandle,
}) => {
  const canSellProducts = Boolean(enableProductSales);
  const canOverridePrice = Boolean(canOverrideProductPrice);
  const [lastProcedure, setLastProcedure] = useState<ProcedureRecord | null>(null);

  useEffect(() => {
    if (item.clientId && item.status === 'in_chair') {
      clientsApi.getLatestProcedure(item.clientId).then(setLastProcedure).catch(() => undefined);
    }
  }, [item.clientId, item.status]);
  const [retailSale, setRetailSale] = useState<(RetailSalePayload & { total: number }) | null>(null);
  const [sending, setSending] = useState<'reminder' | 'next' | 'called' | null>(null);
  const [showPaymentPicker, setShowPaymentPicker] = useState(false);
  const [submittingFinalization, setSubmittingFinalization] = useState(false);
  const [commissionSplits, setCommissionSplits] = useState<{ professionalId: string; percentage: number }[]>(() => {
    const percent = service?.commissionPercent ?? 0;
    const professionalId = currentUserId || staff[0]?.id;
    return percent > 0 && professionalId ? [{ professionalId, percentage: percent }] : [];
  });
  const [procedureTitle, setProcedureTitle] = useState('');
  const [procedureFormula, setProcedureFormula] = useState('');
  const [procedureDetails, setProcedureDetails] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  // No celular só o essencial fica à mostra; o resto abre em "Mais opções".
  const [expanded, setExpanded] = useState(false);
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'in_chair':
        return 'border-l-4 border-l-success bg-success/5';
      case 'waiting':
        return isCurrentUser
          ? 'border-l-4 border-l-accent bg-accent/10 border border-accent/30'
          : 'border-l-4 border-l-border-strong bg-surface';
      case 'completed':
        return 'border-l-4 border-l-border-strong bg-surface';
      default:
        return 'bg-surface';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'in_chair':
        return 'Em atendimento';
      case 'waiting':
        return 'Aguardando';
      case 'completed':
        return 'Finalizado';
      default:
        return status;
    }
  };

  const sendWhatsApp = async (kind: 'reminder' | 'next' | 'called') => {
    const phone = item.whatsapp.replace(/\D/g, '');
    const msg =
      kind === 'reminder'
        ? `Olá ${item.customerName}! Sua vez no ${shopName} está chegando (aprox. 15 min). Já pode vir!`
        : kind === 'called'
          ? `Olá ${item.customerName}! 🔔 É a sua vez no ${shopName}! Pode entrar agora, estamos te esperando!`
          : `Olá ${item.customerName}! Você é o próximo na fila do ${shopName}. Por favor, fique atento!`;
    const shopId = barbershopId || item.barbershopId;
    if (!shopId) {
      onNotify?.('Conecte o WhatsApp em Configurações para enviar mensagens.', 'error');
      return;
    }
    setSending(kind);
    try {
      await notificationsApi.sendWhatsApp({
        phone,
        message: msg,
        barbershopId: shopId,
      });
      onNotify?.(
        kind === 'reminder'
          ? 'Aviso de 15 min enviado.'
          : kind === 'called'
            ? '🔔 Cliente avisado que é a sua vez — mensagem enviada!'
            : 'Cliente avisado que é o próximo.',
        'success'
      );
    } catch (err) {
      onNotify?.(
        getErrorMessage(err, 'Conecte o WhatsApp em Configurações para enviar mensagens.'),
        'error'
      );
    } finally {
      setSending(null);
    }
  };

  const hasValidPhone =
    item.whatsapp && item.whatsapp !== '00000000000' && item.whatsapp.replace(/\D/g, '').length > 5;
  const whatsappUrl = hasValidPhone ? buildWhatsAppUrl(item.whatsapp) : null;

  // Chamar: avisa o cliente no WhatsApp (se houver telefone) e move para a cadeira.
  const handleCall = async () => {
    if (hasValidPhone) {
      await sendWhatsApp('called');
    } else {
      onNotify?.('Cliente sem telefone no cadastro — chamado sem aviso no WhatsApp.', 'error');
    }
    try {
      await onStatusChange(item.id, 'in_chair');
    } catch (err) {
      onNotify?.(getErrorMessage(err, 'Não foi possível mover o cliente.'), 'error');
    }
  };

  const paymentOptions = [
    { value: 'pix' as const, label: 'PIX', icon: Smartphone },
    { value: 'credit_card' as const, label: 'Cartão de crédito', icon: CreditCard },
    { value: 'debit_card' as const, label: 'Cartão de débito', icon: CreditCard },
    { value: 'fiado' as const, label: 'Fiado', icon: Banknote },
  ];

  const handleFinalize = async (paymentMethod: QueueItem['paymentMethod']) => {
    setSubmittingFinalization(true);
    try {
      const procedure = procedureTitle.trim() ? {
        title: procedureTitle.trim(),
        professionalName: staff.find(s => s.id === currentUserId)?.name || 'Profissional',
        formula: procedureFormula.trim() || undefined,
        details: procedureDetails.trim() || undefined,
        serviceName: service?.name,
      } : undefined;
      await onStatusChange(item.id, 'completed', {
        paymentMethod,
        commissionSplits: commissionSplits.length ? commissionSplits : undefined,
        retailSale: retailSale ? { paymentMethod: retailSale.paymentMethod, items: retailSale.items, discount: retailSale.discount, clientId: retailSale.clientId } : undefined,
        procedure,
      });
      setShowPaymentPicker(false);
    } catch (err) {
      onNotify?.(getErrorMessage(err, 'Não foi possível finalizar o atendimento.'), 'error');
    } finally {
      setSubmittingFinalization(false);
    }
  };

  const hasAdminActions = isAdmin && item.status !== 'completed';
  // Detalhes secundários: escondidos no celular até expandir; sempre visíveis a partir de `sm`.
  const detailsVisibility = expanded ? 'flex' : 'hidden sm:flex';
  const secondaryActionsVisibility = expanded ? 'grid' : 'hidden';
  const actionBtn =
    'min-h-10 sm:min-h-0 justify-center px-3 py-2 sm:py-1.5 text-xs rounded flex items-center gap-1 transition-colors';
  const accentBtn = `${actionBtn} text-accent bg-accent/10 border border-accent/30 hover:bg-accent/20 disabled:opacity-50 cursor-pointer`;

  return (
    <div
      className={`rounded-lg p-3 sm:p-4 mb-3 border border-border shadow-sm transition-all ${getStatusColor(item.status)}`}
    >
      <div className="flex items-start gap-2 sm:gap-3">
        {dragHandle && <div className="-ml-1 shrink-0 self-center">{dragHandle}</div>}
        <div className="flex min-w-[2rem] shrink-0 flex-col items-center justify-center self-center sm:min-w-[2.5rem]">
          {item.status === 'in_chair' ? (
            <span className="animate-pulse text-success">
              <div className="relative">
                <div className="absolute inset-0 bg-success blur opacity-50 rounded-full animate-ping"></div>
                <DynamicIcon name="Scissors" size={24} className="relative z-10" />
              </div>
            </span>
          ) : (
            <span
              className={`text-lg font-bold sm:text-xl ${isCurrentUser ? 'text-accent' : 'text-text-muted'}`}
            >
              #{position}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h4 className="min-w-0 truncate font-bold text-base text-text-primary sm:text-lg">
              {item.customerName}
              {isCurrentUser && <span className="ml-2 text-xs text-accent">(Você)</span>}
            </h4>
            <span
              className={`inline-block shrink-0 rounded-full px-2 py-0.5 text-2xs font-bold uppercase tracking-wide sm:py-1 sm:text-xs
              ${item.status === 'in_chair' ? 'text-success bg-success/10' : 'text-text-secondary bg-surface-2'}
            `}
            >
              {getStatusLabel(item.status)}
            </span>
          </div>

          <div className="mt-0.5 flex items-center gap-2 text-sm text-text-secondary">
            {service && <DynamicIcon name={service.icon} size={14} className="shrink-0" />}
            <span className="truncate">{service?.name}</span>
          </div>

          <div className="mt-1 flex items-center gap-1 text-xs text-text-muted">
            <Clock size={10} className="shrink-0" />
            <span>
              Chegou às{' '}
              {new Date(item.joinedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>

          {/* Detalhes extras: no celular só aparecem em "Mais opções". */}
          <div className={`${detailsVisibility} mt-2 flex-col gap-1`}>
            {item.responsibleName && (
              <div className="text-xs text-text-muted">Dependente de {item.responsibleName}</div>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
              {service && (
                <span className="inline-flex items-center gap-1">
                  <Timer size={10} className="shrink-0" /> {service.avgTimeMinutes} min
                </span>
              )}
              {service && (
                <span className="font-semibold text-text-primary">
                  {service.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </span>
              )}
              {isAdmin && hasValidPhone && (
                <span className="inline-flex items-center gap-1">
                  <Phone size={10} className="shrink-0" />
                  {maskPhone(item.whatsapp)}
                </span>
              )}
            </div>
            {lastProcedure && item.status === 'in_chair' && (
              <div className="mt-1 rounded-lg border border-border bg-surface px-2 py-1.5 text-xs">
                <p className="flex items-center gap-1 font-medium text-text-secondary">
                  <Scissors size={10} /> Último procedimento
                </p>
                <p className="text-text-secondary">
                  {lastProcedure.title} — {lastProcedure.professionalName}
                </p>
                {lastProcedure.formula && (
                  <p className="flex items-center gap-1 text-text-muted">
                    <FlaskConical size={9} /> {lastProcedure.formula}
                  </p>
                )}
                <p className="text-2xs text-text-muted">
                  {new Date(lastProcedure.occurredAt).toLocaleDateString('pt-BR')}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {isCurrentUser && item.status === 'waiting' && !isAdmin && (
        <div className="mt-3 flex justify-end">
          <button
            onClick={() => setConfirmLeave(true)}
            className="px-3 py-2 rounded-lg bg-danger/10 border border-danger/30 hover:bg-danger/20 text-danger text-xs font-bold transition-all flex items-center gap-2 group"
          >
            <LogOut size={12} className="group-hover:-translate-x-0.5 transition-transform" />
            Sair da fila
          </button>
        </div>
      )}

      {hasAdminActions && (
        <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3 sm:mt-4 sm:flex-row sm:flex-wrap sm:justify-end">
          {/* Ação principal (sempre visível) + botão que abre as demais no celular. */}
          <div className="order-first flex gap-2 sm:order-last sm:flex-1 sm:flex-none">
            {item.status === 'waiting' && (
              <button
                onClick={() => void handleCall()}
                disabled={sending !== null}
                className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded bg-accent px-4 py-2 text-sm font-bold text-accent-fg shadow-lg shadow-accent/20 transition-colors hover:bg-accent-hover disabled:opacity-50 cursor-pointer sm:min-h-0 sm:flex-none sm:py-1.5 sm:text-xs"
              >
                {sending === 'called' ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Bell size={14} />
                )}
                {sending === 'called' ? 'Avisando…' : 'Chamar'}
              </button>
            )}
            {item.status === 'in_chair' && (
              <button
                type="button"
                onClick={() => setShowPaymentPicker(true)}
                className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded bg-success px-4 py-2 text-sm font-bold text-text-primary shadow-md transition-colors hover:bg-success/80 cursor-pointer sm:min-h-0 sm:py-1.5 sm:text-xs"
              >
                <CheckCircle size={14} /> Finalizar Serviço
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpanded(v => !v)}
              aria-expanded={expanded}
              aria-label={expanded ? 'Ocultar opções' : 'Mais opções'}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded border border-border bg-surface-2 px-3 text-xs font-semibold text-text-secondary transition-colors hover:border-accent hover:text-accent cursor-pointer sm:hidden"
            >
              <ChevronDown
                size={16}
                aria-hidden="true"
                className={`transition-transform ${expanded ? 'rotate-180' : ''}`}
              />
              <span>{expanded ? 'Menos' : 'Mais'}</span>
            </button>
          </div>

          {/* Ações secundárias: grade escondida no celular; no desktop entram na mesma linha. */}
          {item.status === 'waiting' && (
            <div className={`${secondaryActionsVisibility} grid-cols-2 gap-2 sm:contents`}>
              {hasValidPhone && whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={accentBtn}
                  aria-label={`Falar com ${item.customerName} no WhatsApp`}
                >
                  <Phone size={14} /> Falar
                </a>
              )}
              {hasValidPhone && (
                <>
                  <button
                    type="button"
                    disabled={sending !== null}
                    onClick={() => void sendWhatsApp('reminder')}
                    className={accentBtn}
                  >
                    {sending === 'reminder' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <MessageCircle size={14} />
                    )}
                    Avisar (15m)
                  </button>
                  <button
                    type="button"
                    disabled={sending !== null}
                    onClick={() => void sendWhatsApp('next')}
                    className={accentBtn}
                  >
                    {sending === 'next' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <MessageCircle size={14} />
                    )}
                    É o Próximo
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onAddDependent?.(item)}
                className={`${actionBtn} text-text-secondary bg-surface-2 border border-border hover:border-accent hover:text-accent`}
              >
                <UserPlus size={14} /> Dependente
              </button>
              <button
                onClick={() => {
                  void Promise.resolve(onStatusChange(item.id, 'cancelled')).catch(err =>
                    onNotify?.(getErrorMessage(err, 'Não foi possível cancelar.'), 'error')
                  );
                }}
                className={`${actionBtn} col-span-2 text-danger border border-danger/30 hover:bg-danger/10 sm:col-span-1 sm:border-transparent`}
              >
                <Trash2 size={14} /> Cancelar
              </button>
            </div>
          )}
          {item.status === 'in_chair' && onReturnToQueue && (
            <div className={`${secondaryActionsVisibility} grid-cols-1 sm:contents`}>
              <button
                type="button"
                onClick={() => onReturnToQueue(item)}
                className={`${actionBtn} font-bold text-text-primary bg-surface-2 border border-border hover:bg-surface hover:border-border-strong cursor-pointer sm:order-first sm:flex-1 sm:px-4`}
              >
                <Undo2 size={14} /> Voltar para a fila
              </button>
            </div>
          )}
        </div>
      )}

      {showPaymentPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-surface p-5 shadow-2xl">
            <h3 className="text-lg font-bold text-text-primary">Como foi o pagamento?</h3>
            <p className="mt-1 text-sm text-text-secondary">
              Selecione a forma usada para concluir este atendimento.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2">
              {/* Procedure record fields */}
              <div className="rounded-xl border border-accent/20 bg-accent/5 p-3">
                <p className="flex items-center gap-1 text-xs font-bold text-accent">
                  <Scissors size={12} /> Registrar procedimento (opcional)
                </p>
                <input
                  type="text"
                  placeholder="Título (ex: Coloração, Luzes, Degradê)"
                  value={procedureTitle}
                  onChange={e => setProcedureTitle(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted"
                />
                <input
                  type="text"
                  placeholder="Fórmula / Produto (ex: Wella 7.1 + 20 vol)"
                  value={procedureFormula}
                  onChange={e => setProcedureFormula(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted"
                />
                <input
                  type="text"
                  placeholder="Detalhes (tempo, técnica, observações)"
                  value={procedureDetails}
                  onChange={e => setProcedureDetails(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted"
                />
              </div>

              {(service?.commissionPercent ?? 0) > 0 && (
                <div className="rounded-xl border border-border bg-bg p-3 text-sm">
                  <p className="font-semibold text-text-primary">Divisão da comissão ({service?.commissionPercent}%)</p>
                  {commissionSplits.map((split, index) => (
                    <div key={`${split.professionalId}-${index}`} className="mt-2 grid grid-cols-[1fr_90px] gap-2">
                      <select value={split.professionalId} onChange={e => setCommissionSplits(prev => prev.map((x, i) => i === index ? { ...x, professionalId: e.target.value } : x))} className="min-w-0 rounded-lg border border-border bg-surface px-2 py-2 text-text-primary">
                        {staff.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
                      </select>
                      <input type="number" min="0" max="100" step="0.01" value={split.percentage} onChange={e => setCommissionSplits(prev => prev.map((x, i) => i === index ? { ...x, percentage: Number(e.target.value) } : x))} className="rounded-lg border border-border bg-surface px-2 py-2 text-text-primary" />
                    </div>
                  ))}
                  <p className={`mt-2 text-xs ${Math.abs(commissionSplits.reduce((sum, split) => sum + split.percentage, 0) - (service?.commissionPercent ?? 0)) < 0.01 ? 'text-success' : 'text-danger'}`}>
                    Total: {commissionSplits.reduce((sum, split) => sum + split.percentage, 0).toFixed(2)}%
                  </p>
                  {staff.length > 1 && commissionSplits.length < 2 && (
                    <button type="button" className="mt-2 text-xs font-semibold text-accent" onClick={() => setCommissionSplits(prev => [...prev, { professionalId: staff.find(member => member.id !== prev[0]?.professionalId)?.id || staff[0].id, percentage: 0 }])}>
                      + Dividir com outro profissional
                    </button>
                  )}
                </div>
              )}
              {paymentOptions.map(option => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={submittingFinalization}
                    onClick={() => void handleFinalize(option.value)}
                    className="flex items-center gap-3 rounded-xl border border-border bg-bg px-4 py-3 text-left text-sm font-semibold text-text-primary transition-colors hover:border-accent hover:bg-accent/10 disabled:opacity-50"
                  >
                    <Icon size={16} className="text-accent" />
                    <span>{option.label}</span>
                  </button>
                );
              })}
              {canSellProducts && (
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-text-muted">Produtos (pagamento separado)</p>
                  <RetailCheckoutBlock
                    canOverridePrice={canOverridePrice}
                    requireClientForFiado
                    defaultClientId={item.clientId}
                    onChange={setRetailSale}
                  />
                  {retailSale && (
                    <div className="rounded-xl bg-surface-2 p-3 text-xs text-text-secondary">
                      <p>Serviços e produtos entram separados no financeiro.</p>
                      <p className="mt-1 font-semibold text-text-primary">Produtos: R$ {retailSale.total.toFixed(2)} ({retailSale.paymentMethod})</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowPaymentPicker(false)}
              className="mt-4 w-full rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm font-bold text-text-secondary"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirmLeave}
        title="Sair da fila"
        message="Deseja realmente sair da fila?"
        confirmLabel="Sair da fila"
        variant="danger"
        onConfirm={() => {
          void Promise.resolve(onLeaveQueue(item.id))
            .catch(err =>
              onNotify?.(getErrorMessage(err, 'Não foi possível sair da fila.'), 'error')
            )
            .finally(() => setConfirmLeave(false));
        }}
        onCancel={() => setConfirmLeave(false)}
      />
    </div>
  );
};