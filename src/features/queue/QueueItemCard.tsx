import React, { useEffect, useState } from 'react';
import { QueueItem, Service, StaffMember } from '../../types';
import { DynamicIcon } from '../../components/ui/DynamicIcon';
import {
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
  LuScissors as Scissors,
  LuFlaskConical as FlaskConical,
  LuPhone as Phone,
} from 'react-icons/lu';
import { FaWhatsapp as WhatsAppIcon } from 'react-icons/fa6';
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

/** A partir de quantos minutos de espera o tempo ganha destaque âmbar. */
const LONG_WAIT_MINUTES = 30;

/** Minutos inteiros desde a chegada (nunca negativo). */
const minutesSince = (timestamp: number, now: number) =>
  Math.max(0, Math.floor((now - timestamp) / 60000));

/** 5 → "5 min" · 65 → "1h05". */
const formatWait = (minutes: number) => {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = String(minutes % 60).padStart(2, '0');
  return `${hours}h${rest}`;
};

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
  const [confirmCancel, setConfirmCancel] = useState(false);
  // Relógio do card: atualiza a cada minuto só para quem está aguardando.
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (item.status !== 'waiting') return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, [item.status]);

  const arrivalTime = new Date(item.joinedAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const waitMinutes = minutesSince(item.joinedAt, now);
  const isLongWait = item.status === 'waiting' && waitMinutes >= LONG_WAIT_MINUTES;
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

  return (
    <div
      className={`rounded-lg p-4 mb-3 border border-border shadow-sm transition-all ${getStatusColor(item.status)}`}
    >
      <div className="flex justify-between items-start">
        <div className="flex gap-3">
          <div className="flex flex-col items-center justify-center min-w-[2.5rem]">
            {item.status === 'in_chair' ? (
              <span className="animate-pulse text-success">
                <div className="relative">
                  <div className="absolute inset-0 bg-success blur opacity-50 rounded-full animate-ping"></div>
                  <DynamicIcon name="Scissors" size={24} className="relative z-10" />
                </div>
              </span>
            ) : (
              <span
                className={`text-xl font-bold ${isCurrentUser ? 'text-accent' : 'text-text-muted'}`}
              >
                #{position}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <span
              className={`mb-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold uppercase tracking-wide sm:hidden
              ${item.status === 'in_chair' ? 'text-success bg-success/10' : 'text-text-secondary bg-surface-2'}
            `}
            >
              {getStatusLabel(item.status)}
            </span>
            <h4 className="font-bold text-lg text-text-primary">
              {item.customerName}{' '}
              {isCurrentUser && <span className="text-xs text-accent ml-2">(Você)</span>}
            </h4>
            <div className="flex items-center gap-2 text-sm text-text-primary/80">
              {service && <DynamicIcon name={service.icon} size={14} />}
              <span>{service?.name}</span>
            </div>
            {item.responsibleName && (
              <div className="text-xs text-text-secondary mt-1">
                Dependente de {item.responsibleName}
              </div>
            )}
            {item.status === 'waiting' ? (
              <div
                className={`mt-1 flex flex-wrap items-center gap-x-1.5 text-xs ${isLongWait ? 'font-semibold text-warning' : 'text-text-secondary'}`}
              >
                <Clock size={12} className="shrink-0" aria-hidden="true" />
                <span>Esperando há {formatWait(waitMinutes)}</span>
                <span className="font-normal text-text-secondary">· chegou {arrivalTime}</span>
              </div>
            ) : (
              <div className="mt-1 flex items-center gap-1.5 text-xs text-text-secondary">
                <Clock size={12} className="shrink-0" aria-hidden="true" />
                <span>Chegou às {arrivalTime}</span>
              </div>
            )}
            {isAdmin && hasValidPhone && (
              <div className="flex items-center gap-1.5 text-xs text-text-secondary mt-1">
                <Phone size={12} className="shrink-0" aria-hidden="true" />
                <span>{maskPhone(item.whatsapp)}</span>
              </div>
            )}
            {lastProcedure && item.status === 'in_chair' && (
              <div className="mt-2 rounded-lg border border-border bg-surface px-2 py-1.5 text-xs">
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

        <div className="text-right flex flex-col items-end gap-2">
          <span
            className={`hidden px-2 py-1 rounded-full text-xs font-bold uppercase tracking-wide sm:inline-block
            ${item.status === 'in_chair' ? 'text-success bg-success/10' : 'text-text-secondary bg-surface-2'}
          `}
          >
            {getStatusLabel(item.status)}
          </span>

          {isCurrentUser && item.status === 'waiting' && !isAdmin && (
            <button
              onClick={() => setConfirmLeave(true)}
              className="mt-1 px-3 py-1.5 rounded-lg bg-danger/10 border border-danger/30 hover:bg-danger/20 text-danger text-xs font-bold transition-all flex items-center gap-2 group"
            >
              <LogOut size={12} className="group-hover:-translate-x-0.5 transition-transform" />
              Sair da fila
            </button>
          )}
        </div>
      </div>

      {isAdmin && item.status !== 'completed' && (
        <div
          className={`mt-4 pt-3 border-t border-border gap-2 ${item.status === 'waiting'
            ? 'grid grid-cols-2 sm:flex sm:flex-wrap sm:justify-end'
            : 'flex flex-wrap justify-end'
            }`}
        >
          {item.status === 'waiting' && (
            <>
              {hasValidPhone && whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="order-2 col-span-2 min-h-11 px-3 py-1.5 text-sm font-semibold text-text-primary bg-surface-2 border border-border hover:border-border-strong hover:bg-surface rounded flex items-center justify-center gap-1.5 transition-colors sm:order-2 sm:col-span-1 sm:min-h-0 sm:text-xs"
                  aria-label={`Abrir conversa com ${item.customerName} no WhatsApp`}
                >
                  <WhatsAppIcon size={16} className="text-[#25D366]" aria-hidden="true" /> WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                className="order-3 col-span-2 min-h-11 px-3 py-1.5 text-sm font-semibold text-danger hover:bg-danger/10 rounded flex items-center justify-center gap-1.5 transition-colors cursor-pointer sm:order-1 sm:col-span-1 sm:mr-3 sm:min-h-0 sm:text-xs"
                aria-label={`Cancelar atendimento de ${item.customerName}`}
              >
                <Trash2 size={14} aria-hidden="true" /> Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleCall()}
                disabled={sending !== null}
                className="order-1 col-span-2 min-h-12 px-4 py-2 text-base sm:order-3 sm:col-span-1 sm:min-h-0 sm:py-1.5 sm:text-xs font-bold text-accent-fg bg-accent hover:bg-accent-hover rounded shadow-lg shadow-accent/20 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {sending === 'called' ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Bell size={16} />
                )}
                {sending === 'called' ? 'Avisando…' : 'Chamar'}
              </button>
            </>
          )}
          {item.status === 'in_chair' && (
            <div className="flex flex-col sm:flex-row gap-2 w-full">
              {onReturnToQueue && (
                <button
                  type="button"
                  onClick={() => onReturnToQueue(item)}
                  className="px-4 py-1.5 text-xs font-bold text-text-primary bg-surface-2 border border-border hover:bg-surface hover:border-border-strong rounded flex items-center justify-center gap-1 transition-colors cursor-pointer sm:flex-1"
                >
                  <Undo2 size={14} /> Voltar para a fila
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowPaymentPicker(true)}
                className="px-4 py-1.5 text-xs font-bold text-text-primary bg-success hover:bg-success/80 rounded shadow-md flex items-center justify-center gap-1 transition-colors cursor-pointer sm:flex-1"
              >
                <CheckCircle size={14} /> Finalizar Serviço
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
        open={confirmCancel}
        title="Cancelar atendimento"
        message={`Deseja cancelar o atendimento de ${item.customerName}?`}
        confirmLabel="Cancelar atendimento"
        cancelLabel="Voltar"
        variant="danger"
        onConfirm={() => {
          setConfirmCancel(false);
          void Promise.resolve(onStatusChange(item.id, 'cancelled')).catch(err =>
            onNotify?.(getErrorMessage(err, 'Não foi possível cancelar.'), 'error')
          );
        }}
        onCancel={() => setConfirmCancel(false)}
      />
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