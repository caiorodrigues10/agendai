import React, { useEffect, useRef, useState } from 'react';
import {
  LuDownload as Download,
  LuFileCode as FileCode,
  LuLoaderCircle as Loader2,
  LuMail as Mail,
  LuMessageCircle as MessageCircle,
  LuRotateCw as RotateCw,
  LuBan as Ban,
} from 'react-icons/lu';
import { ModalShell } from '../../components/patterns/ModalShell';
import { ReasonActionDialog } from '../../components/patterns/ReasonActionDialog';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { invoicesApi, type Invoice } from '../../infra/invoicesApi';
import { barbershopApi } from '../../infra/barbershopApi';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { hasClientPhone } from '../appointments/cancellationNotice';
import { formatCurrencyBRL } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/errorMessage';
import {
  centsToReais,
  invoiceStatusLabel,
  invoiceStatusTone,
  maskDocumentForList,
} from './invoiceStatus';
import { saveBlob } from './downloadBlob';

interface InvoiceDetailSheetProps {
  invoice: Invoice | null;
  onClose: () => void;
  /** Chamado quando a nota muda (cancelada, reemitida…). */
  onChanged: (invoice: Invoice | null) => void;
  onNotify: (message: string, type: 'success' | 'error') => void;
}

const formatDateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

const ACTION_BTN =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-bold text-text-primary transition-colors hover:border-accent/40 disabled:opacity-50';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ResendChannel = 'EMAIL' | 'WHATSAPP';
/** Nota + canal do diálogo de confirmação (fecha sozinho se a nota mudar/fechar). */
interface ResendTarget {
  invoiceId: string;
  channel: ResendChannel;
}

export const InvoiceDetailSheet: React.FC<InvoiceDetailSheetProps> = ({
  invoice,
  onClose,
  onChanged,
  onNotify,
}) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  /** Diálogo de confirmação do reenvio e destinatário digitado. */
  const [resend, setResend] = useState<ResendTarget | null>(null);
  const [resendTo, setResendTo] = useState('');
  /** Status do WhatsApp por escopo; fora do escopo atual o valor derivado é `null`. */
  const [whatsapp, setWhatsapp] = useState<{ scope: string; connected: boolean | null }>({
    scope: '',
    connected: null,
  });
  const reissueKey = useRef<string | null>(null);
  const { barbershopId } = useBarbershopFilters();

  const issued = invoice?.status === 'ISSUED';
  const invoiceId = invoice?.id ?? null;
  const whatsappScope = `${invoiceId ?? '-'}:${issued ? 'issued' : 'other'}:${barbershopId ?? '-'}`;
  /** Diálogo só conta quando aponta para a nota aberta: trocar/fechar a nota o fecha. */
  const resendChannel =
    resend && invoice && resend.invoiceId === invoice.id ? resend.channel : null;
  /** `null` = ainda verificando; a UI nunca promete envio que não pode garantir. */
  const whatsappConnected = whatsapp.scope === whatsappScope ? whatsapp.connected : null;

  // Estado do WhatsApp do salão p/ habilitar o botão com explicação. setState só em
  // callback assíncrono: se o escopo mudar, o valor derivado volta a `null` sozinho.
  useEffect(() => {
    if (!invoiceId || !issued || !barbershopId) return;
    let alive = true;
    barbershopApi
      .getWhatsAppStatus(barbershopId)
      .then(res => {
        if (alive) setWhatsapp({ scope: whatsappScope, connected: res?.connected === true });
      })
      .catch(() => {
        if (alive) setWhatsapp({ scope: whatsappScope, connected: false });
      });
    return () => {
      alive = false;
    };
  }, [invoiceId, issued, barbershopId, whatsappScope]);

  const run = async (name: string, task: () => Promise<void>, fallback: string) => {
    if (busy) return;
    setBusy(name);
    try {
      await task();
    } catch (err) {
      onNotify(getErrorMessage(err, fallback), 'error');
    } finally {
      setBusy(null);
    }
  };

  const download = (format: 'pdf' | 'xml') =>
    run(
      format,
      async () => {
        if (!invoice) return;
        const blob = await invoicesApi.download(invoice.id, format);
        saveBlob(blob, `nota-${invoice.number ?? invoice.id}.${format}`);
      },
      'Não foi possível baixar o arquivo.'
    );

  /** Abre a confirmação com o destinatário padrão já preenchido (e-mail/telefone do cliente). */
  const openResend = (channel: ResendChannel) => {
    if (!invoice) return;
    const fallback = channel === 'EMAIL' ? invoice.customerEmail : invoice.customerPhone;
    setResendTo(fallback?.trim() ?? '');
    setResend({ invoiceId: invoice.id, channel });
  };

  const recipientValid =
    resendChannel === 'EMAIL' ? EMAIL_RE.test(resendTo.trim()) : hasClientPhone(resendTo);
  const resendBusy = resendChannel !== null && busy === `resend-${resendChannel}`;

  /** Envia após o destinatário ser confirmado; mantém o diálogo aberto se falhar. */
  const confirmResend = () => {
    if (!invoice || !resendChannel || !recipientValid) return;
    const channel = resendChannel;
    const to = resendTo.trim();
    void run(
      `resend-${channel}`,
      async () => {
        if (channel === 'EMAIL') await invoicesApi.resendEmail(invoice.id, to);
        else await invoicesApi.resendWhatsApp(invoice.id, to);
        setResend(null);
        onNotify(
          channel === 'EMAIL'
            ? `Nota enviada por e-mail para ${to}.`
            : `Nota enviada por WhatsApp para ${to}.`,
          'success'
        );
      },
      'Não foi possível reenviar a nota.'
    );
  };

  const reissue = () =>
    run(
      'reissue',
      async () => {
        if (!invoice) return;
        reissueKey.current ??= `${invoice.id}-${Date.now()}`;
        const updated = await invoicesApi.reissue(invoice.id, reissueKey.current);
        reissueKey.current = null;
        onChanged(updated);
        onNotify('Nota enviada para nova emissão.', 'success');
      },
      'Não foi possível reemitir a nota.'
    );

  const cancel = async (reason: string) => {
    if (!invoice) return;
    setBusy('cancel');
    try {
      const updated = await invoicesApi.cancel(invoice.id, reason);
      setCancelOpen(false);
      onChanged(updated);
      onNotify(
        updated.cancelPending
          ? 'Cancelamento solicitado. Aguardando a decisão do município.'
          : 'Nota cancelada.',
        'success'
      );
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível cancelar a nota.'), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <ModalShell
        open={Boolean(invoice)}
        title={invoice?.number ? `Nota ${invoice.number}` : 'Nota fiscal'}
        titleId="invoice-detail-title"
        variant="sheet"
        onClose={onClose}
      >
        {invoice && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <StatusBadge tone={invoiceStatusTone(invoice)}>
                {invoiceStatusLabel(invoice)}
              </StatusBadge>
              <strong className="text-2xl text-text-primary">
                {formatCurrencyBRL(centsToReais(invoice.totalCents))}
              </strong>
            </div>

            {invoice.status === 'REJECTED' && (
              <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
                <p className="font-bold">A prefeitura rejeitou esta nota.</p>
                <p className="mt-1">{invoice.rejectionReason ?? 'Motivo não informado pelo provedor.'}</p>
              </div>
            )}
            {invoice.status === 'PROCESSING' && (
              <p
                role="status"
                className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning"
              >
                A nota está sendo processada. Esta tela atualiza sozinha.
                {invoice.pendingNotice && (
                  <span className="mt-1 block">{invoice.pendingNotice}</span>
                )}
              </p>
            )}
            {invoice.cancelPending && (
              <p role="status" className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
                {invoice.cancelStage === 'ANALYSIS'
                  ? 'O município está analisando o pedido de cancelamento. A nota continua válida até a decisão; esta tela atualiza sozinha.'
                  : 'Cancelamento solicitado ao município — aguardando o início da análise. A nota continua válida; esta tela atualiza sozinha.'}
              </p>
            )}
            {invoice.cancelNotice && (
              <p role="status" className="rounded-xl border border-border bg-surface-2 p-3 text-sm text-text-secondary">
                {invoice.cancelNotice}
              </p>
            )}
            {invoice.status === 'CANCELED' && (
              <p className="rounded-xl border border-border bg-surface-2 p-3 text-sm text-text-secondary">
                <strong>
                  {invoice.canceledAt
                    ? `Cancelamento aprovado em ${formatDateTime(invoice.canceledAt)}.`
                    : 'Nota cancelada.'}
                </strong>
                {invoice.cancelReason && (
                  <span className="mt-1 block">
                    <strong>Motivo do cancelamento:</strong> {invoice.cancelReason}
                  </span>
                )}
              </p>
            )}
            {invoice.homologationNotice && (
              <p role="status" className="rounded-xl border border-info/30 bg-info/10 p-3 text-sm text-info">
                <strong>Sem valor fiscal:</strong> esta nota não vale para o fisco — emitida em
                modo de teste (simulada ou em ambiente de homologação).
              </p>
            )}

            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-text-muted">Cliente</dt>
                <dd className="mt-0.5 text-text-primary">{invoice.customerName}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-text-muted">Documento</dt>
                <dd className="mt-0.5 text-text-primary">{maskDocumentForList(invoice.customerDocument)}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-text-muted">E-mail</dt>
                <dd className="mt-0.5 break-all text-text-primary">{invoice.customerEmail ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-text-muted">Emitida em</dt>
                <dd className="mt-0.5 text-text-primary">{formatDateTime(invoice.issuedAt)}</dd>
              </div>
            </dl>

            <section aria-label="Itens da nota">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-muted">Itens</h3>
              <ul className="divide-y divide-border rounded-xl border border-border">
                {invoice.items.map((item, index) => (
                  <li key={index} className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
                    <span className="min-w-0 text-text-primary">
                      {item.quantity}× {item.description}
                    </span>
                    <span className="shrink-0 font-semibold text-text-primary">
                      {formatCurrencyBRL(centsToReais(item.unitAmountCents * item.quantity))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-label="Ações" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {issued && (
                <>
                  <button type="button" className={ACTION_BTN} onClick={() => void download('pdf')} disabled={Boolean(busy)}>
                    {busy === 'pdf' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                    Baixar PDF
                  </button>
                  <button type="button" className={ACTION_BTN} onClick={() => void download('xml')} disabled={Boolean(busy)}>
                    {busy === 'xml' ? <Loader2 size={16} className="animate-spin" /> : <FileCode size={16} />}
                    Baixar XML
                  </button>

                </>
              )}
              <button
                type="button"
                className={ACTION_BTN}
                onClick={() => openResend('EMAIL')}
                disabled={Boolean(busy) || !issued}
                title={issued ? undefined : 'Só notas emitidas podem ser reenviadas.'}
              >
                {busy === 'resend-EMAIL' ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Mail size={16} />
                )}
                Reenviar por e-mail
              </button>
              <button
                type="button"
                className={ACTION_BTN}
                onClick={() => openResend('WHATSAPP')}
                disabled={Boolean(busy) || !issued || whatsappConnected !== true}
                title={
                  !issued
                    ? 'Só notas emitidas podem ser reenviadas.'
                    : whatsappConnected === null
                      ? 'Verificando a conexão do WhatsApp…'
                      : whatsappConnected === false
                        ? 'Conecte o WhatsApp do salão em Configurações para enviar mensagens.'
                        : undefined
                }
              >
                {busy === 'resend-WHATSAPP' ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <MessageCircle size={16} />
                )}
                Enviar por WhatsApp
              </button>
              {invoice.status === 'REJECTED' && (
                <button type="button" className={ACTION_BTN} onClick={() => void reissue()} disabled={Boolean(busy)}>
                  {busy === 'reissue' ? <Loader2 size={16} className="animate-spin" /> : <RotateCw size={16} />}
                  Reemitir nota
                </button>
              )}
              {issued && !invoice.cancelPending && (
                <button
                  type="button"
                  onClick={() => setCancelOpen(true)}
                  disabled={Boolean(busy)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-danger/40 px-4 text-sm font-bold text-danger transition-colors hover:bg-danger/10 disabled:opacity-50 sm:col-span-2"
                >
                  <Ban size={16} /> Cancelar nota
                </button>
              )}
            </section>
          </div>
        )}
      </ModalShell>

      <ModalShell
        open={Boolean(resendChannel)}
        titleId="invoice-resend-title"
        title={resendChannel === 'WHATSAPP' ? 'Reenviar por WhatsApp' : 'Reenviar por e-mail'}
        role="alertdialog"
        icon={resendChannel === 'WHATSAPP' ? <MessageCircle size={20} /> : <Mail size={20} />}
        iconClassName="bg-accent/15 text-accent"
        loading={resendBusy}
        onClose={() => setResend(null)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setResend(null)}
              disabled={resendBusy}
              className="flex-1 min-h-11 rounded-xl border border-border font-bold text-text-secondary disabled:opacity-50"
            >
              Voltar
            </button>
            <button
              type="button"
              onClick={confirmResend}
              disabled={!recipientValid || resendBusy}
              className="flex-1 min-h-11 rounded-xl font-bold bg-accent text-accent-fg disabled:opacity-50"
            >
              {resendBusy ? 'Aguarde…' : 'Enviar'}
            </button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          A nota fiscal{invoice?.number ? ` nº ${invoice.number}` : ''} será enviada com o PDF em
          anexo. Confirme o destinatário antes de enviar.
        </p>
        <div className="mt-3">
          <Field
            label="Destinatário"
            hint={
              resendTo.trim()
                ? resendChannel === 'EMAIL'
                  ? 'E-mail do destinatário da nota.'
                  : 'Com ou sem DDI 55.'
                : 'Informe o destinatário para enviar.'
            }
            error={
              resendChannel === 'EMAIL'
                ? resendTo.trim() && !EMAIL_RE.test(resendTo.trim())
                  ? 'E-mail inválido (ex.: cliente@exemplo.com).'
                  : undefined
                : resendTo.trim() && !hasClientPhone(resendTo)
                  ? 'Telefone inválido: informe DDD + número (10 a 13 dígitos).'
                  : undefined
            }
          >
            <input
              type={resendChannel === 'EMAIL' ? 'email' : 'tel'}
              inputMode={resendChannel === 'EMAIL' ? 'email' : 'tel'}
              value={resendTo}
              onChange={e => setResendTo(e.target.value)}
              className={FIELD_CONTROL}
              placeholder={resendChannel === 'EMAIL' ? 'cliente@exemplo.com' : '(11) 99999-8888'}
              autoComplete="off"
            />
          </Field>
        </div>
      </ModalShell>

      <ReasonActionDialog
        open={cancelOpen}
        danger
        title="Cancelar nota fiscal"
        message="O cancelamento só é aceito dentro do prazo do município e não pode ser desfeito. Informe o motivo."
        confirmLabel="Cancelar nota"
        cancelLabel="Voltar"
        minLength={15}
        maxLength={255}
        loading={busy === 'cancel'}
        onConfirm={cancel}
        onCancel={() => setCancelOpen(false)}
      />
    </>
  );
};
