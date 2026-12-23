import React, { useEffect, useState } from 'react';
import { LuBell as Bell, LuLoaderCircle as Loader2 } from 'react-icons/lu';
import { barbershopApi, QueueAlertSettings as QueueAlert } from '../../infra/barbershopApi';
import { getErrorMessage } from '../../utils/errorMessage';
import { maskPhone, normalizePhoneBR } from '../../utils/documentUtils';
import { registeredPhone } from '../../utils/phoneDisplay';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';

export const QueueAlertSettings: React.FC<{
  barbershopId: string;
  whatsapp?: string;
  onNotify: (message: string, type: 'success' | 'error') => void;
}> = ({ barbershopId, whatsapp, onNotify }) => {
  const [data, setData] = useState<QueueAlert | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [threshold, setThreshold] = useState(10);
  const [phoneDraft, setPhone] = useState<string>();
  const savedPhone = data?.phone
    ? registeredPhone(data.phone) || data.phone
    : registeredPhone(whatsapp);
  const phone = phoneDraft ?? savedPhone;
  const [attempt, setAttempt] = useState(0);
  const [loadedShop, setLoadedShop] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  useEffect(() => {
    let active = true;
    void barbershopApi
      .getQueueAlert(barbershopId)
      .then(next => {
        if (!active) return;
        setData(next);
        setEnabled(next.enabled);
        setThreshold(next.threshold);
        setPhone(undefined);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setLoadedShop(barbershopId);
      });
    return () => {
      active = false;
    };
  }, [barbershopId, attempt]);
  const save = async () => {
    const phoneDigits = normalizePhoneBR(phone);
    if (
      threshold < 1 ||
      threshold > 100 ||
      !Number.isInteger(threshold) ||
      ((enabled || phone.trim()) && !registeredPhone(phone))
    ) {
      onNotify('Confira o limite e o WhatsApp do alerta.', 'error');
      return;
    }
    setSaving(true);
    try {
      const next = await barbershopApi.updateQueueAlert(barbershopId, {
        enabled,
        threshold,
        phone: phoneDigits || null,
      });
      setData(current => (current ? { ...current, ...next } : current));
      setPhone(undefined);
      onNotify('Alerta de fila salvo.', 'success');
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível salvar o alerta.'), 'error');
    } finally {
      setSaving(false);
    }
  };
  if (loadedShop !== barbershopId)
    return (
      <div className="rounded-xl border border-border bg-surface p-4 text-sm text-text-muted">
        Carregando alerta de fila…
      </div>
    );
  if (!data)
    return (
      <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
        <p role="alert" className="text-sm text-text-secondary">
          Não foi possível carregar o número do alerta de fila.
        </p>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setLoadedShop(null);
            setAttempt(n => n + 1);
          }}
        >
          Tentar novamente
        </Button>
      </div>
    );
  const test = async () => {
    setTesting(true);
    try {
      await barbershopApi.testQueueAlert(barbershopId);
      onNotify('Teste enviado para o WhatsApp.', 'success');
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível enviar o teste.'), 'error');
    } finally {
      setTesting(false);
    }
  };
  return (
    <section
      className="rounded-xl border border-border bg-surface p-5"
      aria-labelledby="queue-alert-title"
    >
      <div className="flex items-start gap-3">
        <Bell className="mt-1 text-accent" size={20} />
        <div>
          <h3 id="queue-alert-title" className="text-lg font-bold text-text-primary">
            Alerta de fila cheia
          </h3>
          <p className="mt-1 text-sm text-text-secondary">
            Receba um aviso quando a fila passar do limite configurado.
          </p>
        </div>
      </div>
      {!data.queueEnabled && (
        <p className="mt-3 rounded-lg bg-warning/10 p-3 text-xs text-warning">
          O alerta só funciona quando a fila estiver habilitada no modo de atendimento.
        </p>
      )}
      <label className="mt-4 flex min-h-11 items-center gap-3 text-sm font-semibold text-text-primary">
        <input
          type="checkbox"
          checked={enabled}
          onChange={e => setEnabled(e.target.checked)}
          className="h-5 w-5 accent-accent"
        />{' '}
        Ativar alerta de fila cheia
      </label>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Avisar quando passar de">
          <input
            type="number"
            min={1}
            max={100}
            value={threshold}
            onChange={e => setThreshold(Number(e.target.value))}
            className={FIELD_CONTROL}
          />
        </Field>
        <Field label="WhatsApp que receberá o alerta">
          <input
            type="tel"
            disabled={saving}
            value={phone}
            onChange={e => setPhone(maskPhone(e.target.value))}
            placeholder="(11) 99999-9999"
            className={FIELD_CONTROL}
          />
        </Field>
      </div>
      <p className="mt-3 text-xs text-text-muted">
        Este número pode ser diferente do contato mostrado aos clientes. Você será avisado quando o{' '}
        {threshold + 1}º cliente entrar na fila.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" onClick={() => void save()} disabled={saving}>
          {saving && <Loader2 size={16} className="animate-spin" />}Salvar alerta
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => void test()}
          disabled={testing || saving || !data.whatsappConnected || phone !== savedPhone}
        >
          {testing ? 'Enviando…' : 'Enviar alerta de teste'}
        </Button>
      </div>
    </section>
  );
};
