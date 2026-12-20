import {
  LuDownload as Download,
  LuFileCode as FileCode,
  LuLoaderCircle as Loader2,
  LuMail as Mail,
  LuMessageCircle as MessageCircle,
  LuRotateCw as RotateCw,
  LuBan as Ban,
} from 'react-icons/lu';
import type { Invoice } from '../../infra/invoicesApi';

export type ResendChannel = 'EMAIL' | 'WHATSAPP';
export type InvoiceDownloadFormat = 'pdf' | 'xml' | 'cancel';

const ACTION_BTN =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-bold text-text-primary transition-colors hover:border-accent/40 disabled:opacity-50';

const CANCEL_BTN =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-danger/40 px-4 text-sm font-bold text-danger transition-colors hover:bg-danger/10 disabled:opacity-50 sm:col-span-2';

interface InvoiceDetailActionsProps {
  invoice: Invoice;
  issued: boolean;
  busy: string | null;
  whatsappConnected: boolean | null;
  onDownload: (format: InvoiceDownloadFormat) => void;
  onOpenResend: (channel: ResendChannel) => void;
  onReissue: () => void;
  onOpenCancel: () => void;
}

const whatsappTitle = (issued: boolean, connected: boolean | null): string | undefined => {
  if (!issued) return 'Só notas emitidas podem ser reenviadas.';
  if (connected === null) return 'Verificando a conexão do WhatsApp…';
  if (connected === false)
    return 'Conecte o WhatsApp do salão em Configurações para enviar mensagens.';
  return undefined;
};

export const InvoiceDetailActions: React.FC<InvoiceDetailActionsProps> = ({
  invoice,
  issued,
  busy,
  whatsappConnected,
  onDownload,
  onOpenResend,
  onReissue,
  onOpenCancel,
}) => {
  const disabled = Boolean(busy);
  return (
    <section aria-label="Ações" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {invoice.cancellationXmlUrl && (
        <button
          type="button"
          className={ACTION_BTN}
          onClick={() => onDownload('cancel')}
          disabled={disabled}
        >
          <FileCode size={16} /> Baixar XML de cancelamento
        </button>
      )}
      {issued && (
        <>
          <button
            type="button"
            className={ACTION_BTN}
            onClick={() => onDownload('pdf')}
            disabled={disabled}
          >
            {busy === 'pdf' ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Download size={16} />
            )}
            Baixar PDF
          </button>
          <button
            type="button"
            className={ACTION_BTN}
            onClick={() => onDownload('xml')}
            disabled={disabled}
          >
            {busy === 'xml' ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <FileCode size={16} />
            )}
            Baixar XML
          </button>
        </>
      )}
      <button
        type="button"
        className={ACTION_BTN}
        onClick={() => onOpenResend('EMAIL')}
        disabled={disabled || !issued}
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
        onClick={() => onOpenResend('WHATSAPP')}
        disabled={disabled || !issued || whatsappConnected !== true}
        title={whatsappTitle(issued, whatsappConnected)}
      >
        {busy === 'resend-WHATSAPP' ? (
          <Loader2 size={16} className="animate-spin" />
        ) : (
          <MessageCircle size={16} />
        )}
        Enviar por WhatsApp
      </button>
      {invoice.status === 'REJECTED' && (
        <button type="button" className={ACTION_BTN} onClick={onReissue} disabled={disabled}>
          {busy === 'reissue' ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <RotateCw size={16} />
          )}
          Reemitir nota
        </button>
      )}
      {issued && !invoice.cancelPending && (
        <button type="button" onClick={onOpenCancel} disabled={disabled} className={CANCEL_BTN}>
          <Ban size={16} /> Cancelar nota
        </button>
      )}
    </section>
  );
};
