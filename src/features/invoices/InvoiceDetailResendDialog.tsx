import { LuMail as Mail, LuMessageCircle as MessageCircle } from 'react-icons/lu';
import { ModalShell } from '../../components/patterns/ModalShell';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { hasClientPhone } from '../appointments/cancellationNotice';
import type { ResendChannel } from './InvoiceDetailActions';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidResendRecipient = (channel: ResendChannel | null, value: string): boolean =>
  channel === 'EMAIL' ? EMAIL_RE.test(value.trim()) : hasClientPhone(value);

const hintFor = (channel: ResendChannel | null, value: string): string => {
  if (!value.trim()) return 'Informe o destinatário para enviar.';
  return channel === 'EMAIL' ? 'E-mail do destinatário da nota.' : 'Com ou sem DDI 55.';
};

const errorFor = (channel: ResendChannel | null, value: string): string | undefined => {
  if (!value.trim() || isValidResendRecipient(channel, value)) return undefined;
  return channel === 'EMAIL'
    ? 'E-mail inválido (ex.: cliente@exemplo.com).'
    : 'Telefone inválido: informe DDD + número (10 a 13 dígitos).';
};

interface InvoiceDetailResendDialogProps {
  channel: ResendChannel | null;
  invoiceNumber?: string | number | null;
  value: string;
  recipientValid: boolean;
  busy: boolean;
  onValueChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export const InvoiceDetailResendDialog: React.FC<InvoiceDetailResendDialogProps> = ({
  channel,
  invoiceNumber,
  value,
  recipientValid,
  busy,
  onValueChange,
  onClose,
  onConfirm,
}) => {
  const isEmail = channel === 'EMAIL';
  const isWhatsApp = channel === 'WHATSAPP';
  return (
    <ModalShell
      open={Boolean(channel)}
      titleId="invoice-resend-title"
      title={isWhatsApp ? 'Reenviar por WhatsApp' : 'Reenviar por e-mail'}
      role="alertdialog"
      icon={isWhatsApp ? <MessageCircle size={20} /> : <Mail size={20} />}
      iconClassName="bg-accent/15 text-accent"
      loading={busy}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex-1 min-h-11 rounded-xl border border-border font-bold text-text-secondary disabled:opacity-50"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!recipientValid || busy}
            className="flex-1 min-h-11 rounded-xl font-bold bg-accent text-accent-fg disabled:opacity-50"
          >
            {busy ? 'Aguarde…' : 'Enviar'}
          </button>
        </>
      }
    >
      <p className="text-sm text-text-secondary">
        A nota fiscal{invoiceNumber ? ` nº ${invoiceNumber}` : ''} será enviada com o PDF em anexo.
        Confirme o destinatário antes de enviar.
      </p>
      <div className="mt-3">
        <Field label="Destinatário" hint={hintFor(channel, value)} error={errorFor(channel, value)}>
          <input
            type={isEmail ? 'email' : 'tel'}
            inputMode={isEmail ? 'email' : 'tel'}
            value={value}
            onChange={e => onValueChange(e.target.value)}
            className={FIELD_CONTROL}
            placeholder={isEmail ? 'cliente@exemplo.com' : '(11) 99999-8888'}
            autoComplete="off"
          />
        </Field>
      </div>
    </ModalShell>
  );
};
