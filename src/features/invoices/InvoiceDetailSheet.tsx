import React, { useRef, useState } from 'react';
import { ModalShell } from '../../components/patterns/ModalShell';
import { ReasonActionDialog } from '../../components/patterns/ReasonActionDialog';
import { invoicesApi, type Invoice } from '../../infra/invoicesApi';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { getErrorMessage } from '../../utils/errorMessage';
import { saveBlob } from './downloadBlob';
import {
  InvoiceDetailActions,
  type InvoiceDownloadFormat,
  type ResendChannel,
} from './InvoiceDetailActions';
import { InvoiceDetailNotices } from './InvoiceDetailNotices';
import { InvoiceDetailResendDialog, isValidResendRecipient } from './InvoiceDetailResendDialog';
import { InvoiceDetailSummary } from './InvoiceDetailSummary';
import { useInvoiceDetailWhatsApp } from './InvoiceDetailWhatsApp';

interface InvoiceDetailSheetProps {
  invoice: Invoice | null;
  onClose: () => void;
  /** Chamado quando a nota muda (cancelada, reemitida…). */
  onChanged: (invoice: Invoice | null) => void;
  onNotify: (message: string, type: 'success' | 'error') => void;
}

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
  const reissueKey = useRef<string | null>(null);
  const { barbershopId } = useBarbershopFilters();

  const issued = invoice?.status === 'ISSUED';
  const invoiceId = invoice?.id ?? null;
  const whatsappConnected = useInvoiceDetailWhatsApp(invoiceId, issued, barbershopId);
  /** Diálogo só conta quando aponta para a nota aberta: trocar/fechar a nota o fecha. */
  const resendChannel =
    resend && invoice && resend.invoiceId === invoice.id ? resend.channel : null;
  const recipientValid = isValidResendRecipient(resendChannel, resendTo);
  const resendBusy = resendChannel !== null && busy === `resend-${resendChannel}`;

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

  const download = (format: InvoiceDownloadFormat) =>
    run(
      format === 'cancel' ? 'cancel-xml' : format,
      async () => {
        if (!invoice) return;
        const blob = await invoicesApi.download(invoice.id, format);
        saveBlob(
          blob,
          `nota-${invoice.number ?? invoice.id}.${format === 'cancel' ? 'cancelamento.xml' : format}`
        );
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
            <InvoiceDetailSummary invoice={invoice}>
              <InvoiceDetailNotices invoice={invoice} />
            </InvoiceDetailSummary>
            <InvoiceDetailActions
              invoice={invoice}
              issued={issued}
              busy={busy}
              whatsappConnected={whatsappConnected}
              onDownload={format => void download(format)}
              onOpenResend={openResend}
              onReissue={() => void reissue()}
              onOpenCancel={() => setCancelOpen(true)}
            />
          </div>
        )}
      </ModalShell>

      <InvoiceDetailResendDialog
        channel={resendChannel}
        invoiceNumber={invoice?.number}
        value={resendTo}
        recipientValid={recipientValid}
        busy={resendBusy}
        onValueChange={setResendTo}
        onClose={() => setResend(null)}
        onConfirm={confirmResend}
      />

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
