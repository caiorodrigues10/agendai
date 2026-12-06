import React, { useEffect, useState } from 'react';
import { ModalShell } from '../../components/patterns';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import type { Appointment } from '../../types';
import {
  CONFIRMED_CANCELLATION_NOTICE,
  NEUTRAL_CANCELLATION_NOTICE,
  canPromiseClientNotice,
  fetchCancellationNoticeState,
} from './cancellationNotice';

/** Limite do motivo — o mesmo do schema do backend (`max 300`). */
export const MAX_CANCEL_REASON_LENGTH = 300;

interface AppointmentCancelDialogProps {
  open: boolean;
  appointment: Appointment | null;
  /** Id do salão — usado para consultar a conexão do WhatsApp. */
  barbershopId?: string | null;
  loading?: boolean;
  error?: string;
  onConfirm: (reason: string) => void | Promise<void>;
  onCancel: () => void;
}

/**
 * Confirmação de cancelamento pelo painel.
 *
 * - pede o motivo (opcional, até 300 caracteres, com contador);
 * - só promete o aviso por WhatsApp quando o painel consegue comprovar
 *   cliente com telefone + WhatsApp do salão conectado + preferência ligada
 *   (demais casos: texto neutro);
 * - acessível: `role="dialog"`, `aria-modal`, foco preso, Esc fecha,
 *   contador e erro lidos por leitores de tela.
 */
export const AppointmentCancelDialog: React.FC<AppointmentCancelDialogProps> = ({
  open,
  appointment,
  barbershopId,
  loading = false,
  error,
  onConfirm,
  onCancel,
}) => {
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const clientPhone = appointment?.whatsapp ?? '';
  const appointmentId = appointment?.id;

  useEffect(() => {
    if (!open) return;
    let active = true;
    void fetchCancellationNoticeState(barbershopId, clientPhone)
      .then(state => {
        if (!active) return;
        setNotice(
          canPromiseClientNotice(state)
            ? CONFIRMED_CANCELLATION_NOTICE
            : NEUTRAL_CANCELLATION_NOTICE
        );
      })
      .catch(() => {
        if (active) setNotice(NEUTRAL_CANCELLATION_NOTICE);
      });
    return () => {
      active = false;
    };
  }, [open, barbershopId, clientPhone, appointmentId]);

  const firstName = (appointment?.customerName ?? '').trim().split(/\s+/)[0] ?? '';
  const counterId = 'appointment-cancel-reason-counter';
  const remaining = MAX_CANCEL_REASON_LENGTH - reason.length;

  /** Fecha o diálogo e descarta o motivo digitado. */
  const dismiss = () => {
    setReason('');
    onCancel();
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    try {
      await onConfirm(reason.trim());
      setReason('');
    } catch {
      // O painel exibe o erro; o texto digitado é preservado para o usuário.
    }
  };

  return (
    <ModalShell
      open={open}
      title="Cancelar agendamento"
      titleId="appointment-cancel-dialog-title"
      role="dialog"
      loading={loading}
      onClose={dismiss}
      footer={
        <>
          <button
            type="button"
            onClick={dismiss}
            disabled={loading}
            className="flex-1 min-h-11 rounded-xl border border-border font-bold text-text-secondary disabled:opacity-50"
          >
            Voltar
          </button>
          <button
            type="submit"
            form="appointment-cancel-form"
            disabled={loading}
            className="flex-1 min-h-11 rounded-xl bg-danger text-danger-fg font-bold disabled:opacity-50"
          >
            {loading ? 'Cancelando…' : 'Cancelar agendamento'}
          </button>
        </>
      }
    >
      <p className="mt-2 text-sm text-text-secondary">
        {firstName
          ? `Cancelar o agendamento de ${firstName}?`
          : 'Cancelar este agendamento?'}
      </p>

      <form id="appointment-cancel-form" onSubmit={submit} className="mt-4">
        <Field label="Motivo (opcional)">
          <textarea
            id="appointment-cancel-reason"
            value={reason}
            maxLength={MAX_CANCEL_REASON_LENGTH}
            disabled={loading}
            aria-describedby={counterId}
            onChange={event =>
              setReason(event.target.value.slice(0, MAX_CANCEL_REASON_LENGTH))
            }
            placeholder="Ex.: o profissional ficou indisponível neste horário"
            className={`${FIELD_CONTROL} min-h-24 resize-y`}
          />
        </Field>
        <p
          id={counterId}
          aria-live="polite"
          className={`mt-1 text-xs ${remaining <= 20 ? 'text-warning' : 'text-text-secondary'}`}
        >
          {reason.length}/{MAX_CANCEL_REASON_LENGTH} caracteres
        </p>
      </form>

      {notice ? (
        <p className="mt-3 text-xs text-text-secondary" role="status">
          {notice}
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </ModalShell>
  );
};
