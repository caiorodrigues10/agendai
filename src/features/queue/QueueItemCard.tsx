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
  const getStatusColor = (status: string) => {
    if (status === 'in_chair') return 'border-success/50 bg-success/5';
    if (status === 'waiting' && (isCurrentUser || position === 1)) return 'border-accent/50 bg-surface';
    return 'border-border bg-surface';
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

  const isNext = item.status === 'waiting' && position === 1;
  const chip = 'inline-flex items-center gap-1.5 rounded-lg bg-bg px-2.5 py-1 text-xs font-medium text-text-secondary';
  const action =
    'inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 cursor-pointer';
  const neutral = `${action} border-border bg-bg text-text-primary hover:border-accent hover:text-accent`;
  const whatsapp = `${action} border-accent/30 bg-accent/10 text-accent hover:bg-accent/20`;

  return (
    <>
      <div className={`@container mb-2 rounded-2xl border p-4 shadow-sm transition-colors ${getStatusColor(item.status)}`}>
        <div className="flex items-start gap-3">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg font-bold tabular-nums ${item.status === 'in_chair'
              ? 'bg-success/15 text-success'
              : isNext || isCurrentUser
                ? 'bg-accent text-accent-fg'
                : 'bg-bg text-text-secondary'
              }`}
          >
            {item.status === 'in_chair' ? <Scissors size={22} aria-label="Em atendimento agora" /> : `#${position}`}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h4 className="min-w-0 break-words text-lg font-bold leading-tight text-text-primary">
                {item.customerName}
                {isCurrentUser && <span className="ml-2 text-xs text-accent">(Você)</span>}
              </h4>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.status === 'in_chair'
                  ? 'bg-success/10 text-success'
                  : isNext
                    ? 'bg-accent/15 text-accent'
                    : 'bg-surface-2 text-text-secondary'
                  }`}
              >
                {isNext ? 'Próximo da vez' : getStatusLabel(item.status)}
              </span>
            </div>
            {service && (
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-text-primary">
                <DynamicIcon name={service.icon} size={14} className="shrink-0 text-accent" />
                <span>{service.name}</span>
              </p>
            )}
            {item.responsibleName && (
              <p className="mt-0.5 text-xs text-text-muted">Dependente de {item.responsibleName}</p>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className={chip}>
            <Clock size={12} aria-hidden="true" />
            Chegou às{' '}
            {new Date(item.joinedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          {service && service.avgTimeMinutes > 0 && <span className={chip}>Duração {service.avgTimeMinutes} min</span>}
          {service && service.price > 0 && (
            <span className={chip}>
              {service.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </span>
          )}
          {isAdmin && (
            <span className={chip}>
              <Phone size={12} aria-hidden="true" />
              {hasValidPhone ? maskPhone(item.whatsapp) : 'Sem WhatsApp'}
            </span>
          )}
        </div>

        {lastProcedure && item.status === 'in_chair' && (
          <div className="mt-3 rounded-xl border border-border bg-bg px-3 py-2 text-xs">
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

        {isCurrentUser && item.status === 'waiting' && !isAdmin && (
          <button type="button" onClick={() => setConfirmLeave(true)} className={`${action} mt-3 border-danger/30 bg-danger/10 text-danger`}>
            <LogOut size={14} /> Sair da fila
          </button>
        )}

        {isAdmin && item.status === 'waiting' && (
          <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3 @2xl:flex-row @2xl:items-center">
            <div className="grid grid-cols-2 gap-2 @md:grid-cols-3 @2xl:flex @2xl:flex-1 @2xl:flex-wrap">
              {hasValidPhone && whatsappUrl && (
                <>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={whatsapp}
                    aria-label={`Falar com ${item.customerName} no WhatsApp`}
                  >
                    <Phone size={14} /> Falar
                  </a>
                  <button type="button" disabled={sending !== null} onClick={() => void sendWhatsApp('reminder')} className={whatsapp}>
                    {sending === 'reminder' ? <Loader2 size={14} className="animate-spin" /> : <Clock size={14} />}
                    Avisar 15 min
                  </button>
                  <button type="button" disabled={sending !== null} onClick={() => void sendWhatsApp('next')} className={whatsapp}>
                    {sending === 'next' ? <Loader2 size={14} className="animate-spin" /> : <MessageCircle size={14} />}
                    É o próximo
                  </button>
                </>
              )}
              <button type="button" onClick={() => onAddDependent?.(item)} className={neutral}>
                <UserPlus size={14} /> Dependente
              </button>
              <button
                type="button"
                onClick={() => {
                  void Promise.resolve(onStatusChange(item.id, 'cancelled')).catch(err =>
                    onNotify?.(getErrorMessage(err, 'Não foi possível cancelar.'), 'error')
                  );
                }}
                className={`${action} border-danger/30 text-danger hover:bg-danger/10 ${hasValidPhone ? 'col-span-2 @md:col-span-1' : ''}`}
              >
                <Trash2 size={14} /> Cancelar
              </button>
            </div>
            <button
              type="button"
              onClick={() => void handleCall()}
              disabled={sending !== null}
              className={`${action} border-accent bg-accent !px-6 !text-sm !font-bold text-accent-fg hover:bg-accent-hover`}
            >
              {sending === 'called' ? <Loader2 size={16} className="animate-spin" /> : <Bell size={16} />}
              {sending === 'called' ? 'Avisando…' : 'Chamar'}
            </button>
          </div>
        )}

        {isAdmin && item.status === 'in_chair' && (
          <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3 @md:flex-row @md:justify-end">
            {onReturnToQueue && (
              <button type="button" onClick={() => onReturnToQueue(item)} className={neutral}>
                <Undo2 size={14} /> Voltar para a fila
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowPaymentPicker(true)}
              className={`${action} border-success bg-success !px-6 !text-sm !font-bold text-text-primary hover:bg-success/80`}
            >
              <CheckCircle size={16} /> Finalizar Serviço
            </button>
          </div>
        )}
      </div>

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
    </>
  );
};
