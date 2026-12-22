import { LuLoaderCircle as Loader2, LuSend as Send } from 'react-icons/lu';
import { formatCurrencyBRL } from '../../utils/formatters';

interface IssueInvoiceFooterProps {
  totalReais: number;
  saving: boolean;
  onClose: () => void;
}

export const IssueInvoiceFooter: React.FC<IssueInvoiceFooterProps> = ({
  totalReais,
  saving,
  onClose,
}) => (
  <div className="flex w-full flex-col gap-3">
    <div className="flex items-center justify-between text-sm">
      <span className="font-medium text-text-secondary">Total da nota</span>
      <strong className="text-lg text-text-primary">{formatCurrencyBRL(totalReais)}</strong>
    </div>
    <div className="flex gap-3 pb-[env(safe-area-inset-bottom)]">
      <button
        type="button"
        onClick={onClose}
        disabled={saving}
        className="min-h-11 rounded-xl border border-border px-4 text-sm font-bold text-text-secondary disabled:opacity-50"
      >
        Cancelar
      </button>
      <button
        type="submit"
        form="issue-invoice-form"
        disabled={saving}
        className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
      >
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        {saving ? 'Emitindo…' : 'Emitir nota'}
      </button>
    </div>
  </div>
);
