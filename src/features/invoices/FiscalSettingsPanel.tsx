import { useEffect, useMemo, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LuPlugZap as PlugZap, LuSettings2 as Settings2 } from 'react-icons/lu';
import { Button } from '../../components/ui/Button';
import { SectionError } from '../../components/patterns/states/SectionError';
import { invoicesApi, type FiscalSettings } from '../../infra/invoicesApi';
import type { Service } from '../../types';
import { getErrorMessage } from '../../utils/errorMessage';
import { formatCurrencyBRL } from '../../utils/formatters';
import { FiscalSettingsCertificateSection } from './FiscalSettingsCertificateSection';
import { FiscalSettingsCompanySection } from './FiscalSettingsCompanySection';
import { FiscalSettingsEmissionSection } from './FiscalSettingsEmissionSection';
import { FiscalSettingsServiceTaxesSection } from './FiscalSettingsServiceTaxesSection';
import {
  TAX_REGIMES,
  fiscalSettingsFormSchema,
  normalizeServiceTaxes,
  settingsFormToInput,
  settingsToFormValues,
  type FiscalSettingsFormValues,
} from './settingsSchema';

type Notify = (message: string, type?: 'success' | 'error') => void;

interface FiscalSettingsPanelProps {
  settings: FiscalSettings | null;
  settingsError: string | null;
  services: Service[];
  onNotify: Notify;
  onSaved: (settings: FiscalSettings) => void;
  onRetryLoad: () => void;
}

const TAX_REGIME_LABELS: Record<FiscalSettingsFormValues['taxRegime'], string> = {
  MEI: 'MEI',
  SIMPLES_NACIONAL: 'Simples Nacional',
  LUCRO_PRESUMIDO: 'Lucro Presumido',
  LUCRO_REAL: 'Lucro Real',
};

export function FiscalSettingsPanel({
  settings,
  settingsError,
  services,
  onNotify,
  onSaved,
  onRetryLoad,
}: FiscalSettingsPanelProps) {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const form = useForm<FiscalSettingsFormValues>({
    resolver: zodResolver(fiscalSettingsFormSchema),
    defaultValues: settingsToFormValues(settings),
  });
  const { handleSubmit, control, reset } = form;
  const { isSubmitting } = form.formState;
  const { fields, append, remove } = useFieldArray({ control, name: 'serviceTaxes' });
  const provider = useWatch({ control, name: 'provider' });
  const watchedTaxes = useWatch({ control, name: 'serviceTaxes' }) ?? [];

  useEffect(() => {
    reset(settingsToFormValues(settings));
  }, [settings, reset]);

  const serviceOptions = useMemo(
    () =>
      services
        .filter(service => service.active !== false)
        .map(service => ({
          value: service.id,
          label: service.name,
          description: formatCurrencyBRL(service.price),
        })),
    [services]
  );

  const taxRegimeOptions = useMemo(
    () => TAX_REGIMES.map(value => ({ value, label: TAX_REGIME_LABELS[value] })),
    []
  );

  const normalizedTaxCount = normalizeServiceTaxes(watchedTaxes).length;

  const onSubmit = async (values: FiscalSettingsFormValues) => {
    try {
      const saved = await invoicesApi.saveFiscalSettings(settingsFormToInput(values));
      onSaved(saved);
      onNotify('Configuração fiscal salva.');
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível salvar a configuração fiscal.'), 'error');
    }
  };

  const testFiscalConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await invoicesApi.testFiscalConnection();
      setTestResult(result);
      onNotify(result.message, result.ok ? 'success' : 'error');
    } catch (err) {
      const message = getErrorMessage(err, 'Falha no teste de conexão.');
      setTestResult({ ok: false, message });
      onNotify(message, 'error');
    } finally {
      setTesting(false);
    }
  };

  if (settingsError && !settings) {
    return <SectionError message={settingsError} onRetry={onRetryLoad} />;
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6 rounded-2xl border border-border bg-surface p-4 sm:p-5"
        noValidate
      >
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-text-primary">
            <Settings2 size={19} aria-hidden="true" /> Configuração fiscal
          </h3>
          <p className="mt-1 text-sm text-text-secondary">
            Dados do emitente usados em todas as NFS-e do salão. Salve antes de testar a conexão ou
            enviar o certificado.
          </p>
        </div>

        <FiscalSettingsCompanySection form={form} taxRegimeOptions={taxRegimeOptions} />
        <FiscalSettingsEmissionSection
          form={form}
          provider={provider ?? 'SIMULATED'}
          hasProjectId={Boolean(settings?.projectId)}
        />
        <FiscalSettingsServiceTaxesSection
          form={form}
          fields={fields}
          append={append}
          remove={remove}
          serviceOptions={serviceOptions}
          normalizedCount={normalizedTaxCount}
        />

        <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row">
          <Button type="submit" loading={isSubmitting} className="flex-1">
            Salvar configuração fiscal
          </Button>
          <Button
            variant="secondary"
            loading={testing}
            onClick={() => void testFiscalConnection()}
            className="flex-1"
          >
            <PlugZap size={16} aria-hidden="true" /> Testar conexão
          </Button>
        </div>
        {testResult ? (
          <p
            role="status"
            className={`rounded-xl border p-3 text-sm ${testResult.ok ? 'border-success/30 bg-success/10 text-text-primary' : 'border-danger/30 bg-danger/10 text-text-primary'}`}
          >
            {testResult.message}
          </p>
        ) : null}
      </form>

      <FiscalSettingsCertificateSection settings={settings} onSaved={onSaved} onNotify={onNotify} />
    </div>
  );
}
