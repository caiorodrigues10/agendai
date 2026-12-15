import React, { useRef, useState } from 'react';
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
import { StatusBadge } from '../../components/ui/StatusBadge';
import { invoicesApi, type Invoice } from '../../infra/invoicesApi';
import { formatCurrencyBRL } from '../../utils/formatters';
import { getErrorMessage } from '../../utils/errorMessage';
import {
  centsToReais,
  INVOICE_STATUS_LABELS,
  INVOICE_STATUS_TONES,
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

export const InvoiceDetailSheet: React.FC<InvoiceDetailSheetProps> = ({
  invoice,
  onClose,
  onChanged,
  onNotify,
}) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const reissueKey = useRef<string | null>(null);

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

  const resend = (channel: 'EMAIL' | 'WHATSAPP') =>
    run(
      channel,
      async () => {
        if (!invoice) return;
        await invoicesApi.resend(invoice.id, channel);
        onNotify(channel === 'EMAIL' ? 'Nota enviada por e-mail.' : 'Nota enviada por WhatsApp.', 'success');
      },
      'Não foi possível reenviar a nota.'
    );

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
      onNotify('Nota cancelada.', 'success');
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível cancelar a nota.'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const issued = invoice?.status === 'ISSUED';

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
              <StatusBadge tone={INVOICE_STATUS_TONES[invoice.status]}>
                {INVOICE_STATUS_LABELS[invoice.status]}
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
              <p role="status" className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
                A nota está sendo processada. Esta tela atualiza sozinha.
              </p>
            )}
            {invoice.status === 'CANCELED' && invoice.cancelReason && (
              <p className="rounded-xl border border-border bg-surface-2 p-3 text-sm text-text-secondary">
                <strong>Motivo do cancelamento:</strong> {invoice.cancelReason}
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
                  <button
                    type="button"
                    className={ACTION_BTN}
                    onClick={() => void resend('EMAIL')}
                    disabled={Boolean(busy) || !invoice.customerEmail}
                    title={invoice.customerEmail ? undefined : 'A nota não tem e-mail do cliente'}
                  >
                    {busy === 'EMAIL' ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
                    Reenviar por e-mail
                  </button>
                  <button type="button" className={ACTION_BTN} onClick={() => void resend('WHATSAPP')} disabled={Boolean(busy)}>
                    {busy === 'WHATSAPP' ? <Loader2 size={16} className="animate-spin" /> : <MessageCircle size={16} />}
                    Enviar por WhatsApp
                  </button>
                </>
              )}
              {invoice.status === 'REJECTED' && (
                <button type="button" className={ACTION_BTN} onClick={() => void reissue()} disabled={Boolean(busy)}>
                  {busy === 'reissue' ? <Loader2 size={16} className="animate-spin" /> : <RotateCw size={16} />}
                  Reemitir nota
                </button>
              )}
              {issued && (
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

      <ReasonActionDialog
        open={cancelOpen}
        danger
        title="Cancelar nota fiscal"
        message="O cancelamento só é aceito dentro do prazo do município e não pode ser desfeito. Informe o motivo."
        confirmLabel="Cancelar nota"
        cancelLabel="Voltar"
        loading={busy === 'cancel'}
        onConfirm={cancel}
        onCancel={() => setCancelOpen(false)}
      />
    </>
  );
};
