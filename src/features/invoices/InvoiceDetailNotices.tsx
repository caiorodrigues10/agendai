import type { Invoice } from '../../infra/invoicesApi';
import { formatDateTime } from './InvoiceDetailFormat';

export const InvoiceDetailNotices: React.FC<{ invoice: Invoice }> = ({ invoice }) => (
  <>
    {invoice.status === 'REJECTED' && (
      <div
        role="alert"
        className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
      >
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
        {invoice.pendingNotice && <span className="mt-1 block">{invoice.pendingNotice}</span>}
      </p>
    )}
    {invoice.cancelPending && (
      <p
        role="status"
        className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning"
      >
        {invoice.cancelStage === 'ANALYSIS'
          ? 'O município está analisando o pedido de cancelamento. A nota continua válida até a decisão; esta tela atualiza sozinha.'
          : 'Cancelamento solicitado ao município — aguardando o início da análise. A nota continua válida; esta tela atualiza sozinha.'}
      </p>
    )}
    {invoice.cancelNotice && (
      <p
        role="status"
        className="rounded-xl border border-border bg-surface-2 p-3 text-sm text-text-secondary"
      >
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
      <p
        role="status"
        className="rounded-xl border border-info/30 bg-info/10 p-3 text-sm text-info"
      >
        <strong>Sem valor fiscal:</strong> esta nota não vale para o fisco — emitida em modo de
        teste (simulada ou em ambiente de homologação).
      </p>
    )}
  </>
);
