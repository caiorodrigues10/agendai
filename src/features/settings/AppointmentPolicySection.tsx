import React, { useContext, useEffect, useState } from 'react';
import { barbershopApi } from '../../infra/barbershopApi';
import type { AppointmentPolicy } from '../../infra/barbershopApi';
import { referenceImagesApi } from '../../infra/referenceImagesApi';
import { BarbershopContext } from '../../contexts/BarbershopContext';
import { getErrorMessage } from '../../utils/errorMessage';
import type { ReferenceImagesConfig } from '../../types';

const DEFAULT_APPOINTMENT_POLICY: AppointmentPolicy = {
  bookingNoticeMinutes: 60,
  cancelNoticeMinutes: 120,
  rescheduleNoticeMinutes: 120,
  bookingHorizonDays: 60,
  allowPublicCancellation: true,
  allowPublicReschedule: true,
  requestReview: true,
};

/**
 * Chave do dono das imagens de referência.
 *
 * Aparece **só** quando o SEGMENTO aceita o recurso (`segmentAvailable`) —
 * um segmento sensível (jurídico/saúde) não tem toggle, porque a API
 * recusaria o `PATCH /settings` com 403 `REFERENCE_IMAGES_NOT_AVAILABLE`.
 *
 * O padrão é o do segmento (`ownerEnabled === null` = herda); o toggle grava
 * uma decisão explícita (`true`/`false`).
 */
const ReferenceImagesToggle: React.FC<{
  barbershopId: string;
  onNotify: (message: string, type: 'success' | 'error') => void;
}> = ({ barbershopId, onNotify }) => {
  const { setReferenceImagesConfig } = useContext(BarbershopContext) ?? {};
  const [config, setConfig] = useState<ReferenceImagesConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    referenceImagesApi
      .getConfig(barbershopId)
      .then(result => {
        if (active) setConfig(result);
      })
      .catch(() => {
        if (active) setConfig(null);
      });
    return () => {
      active = false;
    };
  }, [barbershopId]);

  // Segmento sem o recurso → nada é renderizado (sem toggle, sem espaço).
  if (!config?.segmentAvailable) return null;

  const toggle = async (enabled: boolean) => {
    if (saving) return;
    setSaving(true);
    try {
      const next = await referenceImagesApi.updateSettings(barbershopId, enabled);
      setConfig(next);
      setReferenceImagesConfig?.(next);
      onNotify(
        enabled
          ? 'Agora o cliente pode enviar imagens de referência.'
          : 'O cliente não pode mais enviar imagens de referência.',
        'success'
      );
    } catch (err) {
      onNotify(
        getErrorMessage(err, 'Não foi possível alterar a configuração das imagens.'),
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-border bg-bg p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-bold text-text-primary">
            Receber imagens de referência
          </p>
          <p className="mt-0.5 text-xs text-text-muted">
            O cliente pode enviar fotos junto do agendamento (ex.: {config.label.toLowerCase()}).
            As imagens são privadas e apagadas depois do atendimento.
          </p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-xs font-bold text-text-secondary">
          <input
            type="checkbox"
            checked={config.enabled}
            disabled={saving}
            onChange={event => void toggle(event.target.checked)}
            data-testid="reference-images-toggle"
          />
          {config.enabled ? 'Ligado' : 'Desligado'}
        </label>
      </div>
      <p className="mt-2 text-2xs text-text-muted">
        Padrão do segmento ({config.segmentLabel}): {config.segmentAvailable ? 'aceita' : 'não aceita'}.
      </p>
    </div>
  );
};

export const AppointmentPolicySection: React.FC<{ barbershopId: string; onNotify: (message: string, type: 'success' | 'error') => void }> = ({ barbershopId, onNotify }) => {
  const [policy, setPolicy] = useState<AppointmentPolicy>(DEFAULT_APPOINTMENT_POLICY);
  const [saving, setSaving] = useState(false);
  useEffect(() => { barbershopApi.getAppointmentPolicy(barbershopId).then(setPolicy).catch(() => undefined); }, [barbershopId]);
  const update = (field: keyof AppointmentPolicy, value: number | boolean) => setPolicy(current => ({ ...current, [field]: value }));
  const save = async () => { setSaving(true); try { const next = await barbershopApi.updateAppointmentPolicy(barbershopId, policy); setPolicy(next); onNotify('Regras da agenda atualizadas.', 'success'); } catch (err) { onNotify(getErrorMessage(err, 'Não foi possível salvar as regras da agenda.'), 'error'); } finally { setSaving(false); } };
  return <div className="bg-surface border border-border rounded-xl p-5"><h3 className="text-lg font-bold text-text-primary mb-1">Regras da agenda pública</h3><p className="text-xs text-text-muted mb-4">Defina até quando o cliente pode reservar, cancelar ou remarcar.</p><div className="grid gap-3 sm:grid-cols-3">{([['bookingNoticeMinutes', 'Antecedência para reservar'], ['cancelNoticeMinutes', 'Prazo para cancelar'], ['rescheduleNoticeMinutes', 'Prazo para remarcar']] as const).map(([field, label]) => <label key={field} className="text-xs text-text-secondary">{label}<input type="number" min={0} max={10080} value={policy[field]} onChange={event => update(field, Number(event.target.value))} className="mt-1 w-full rounded-lg bg-bg border border-border p-2 text-text-primary" /><span className="text-2xs text-text-muted">minutos</span></label>)}</div><label className="block text-xs text-text-secondary mt-3">Reservas até<input type="number" min={1} max={365} value={policy.bookingHorizonDays} onChange={event => update('bookingHorizonDays', Number(event.target.value))} className="mt-1 w-32 rounded-lg bg-bg border border-border p-2 text-text-primary" /> <span className="text-2xs text-text-muted">dias no futuro</span></label><div className="grid gap-2 sm:grid-cols-3 mt-4">{([['allowPublicCancellation', 'Permitir cancelamento'], ['allowPublicReschedule', 'Permitir remarcação'], ['requestReview', 'Pedir avaliação']] as const).map(([field, label]) => <label key={field} className="flex items-center gap-2 text-sm text-text-secondary"><input type="checkbox" checked={policy[field]} onChange={event => update(field, event.target.checked)} />{label}</label>)}</div><ReferenceImagesToggle barbershopId={barbershopId} onNotify={onNotify} /><button type="button" disabled={saving} onClick={() => void save()} className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-accent-fg disabled:opacity-50">{saving ? 'Salvando...' : 'Salvar regras'}</button></div>;
};
