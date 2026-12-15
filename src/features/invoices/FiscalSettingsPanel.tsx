import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LuLoaderCircle as Loader2, LuSave as Save, LuUpload as Upload } from 'react-icons/lu';
import { Card } from '../../components/patterns/Card';
import { SectionError } from '../../components/patterns/states/SectionError';
import { Field, FIELD_CONTROL, FIELD_CONTROL_ERROR } from '../../components/ui/Field';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { invoicesApi, type FiscalSettings, type FiscalSettingsPayload } from '../../infra/invoicesApi';
import { maskCnpj, normalizeDocument } from '../../utils/documentUtils';
import { getErrorMessage } from '../../utils/errorMessage';
import {
  fiscalSettingsSchema,
  TAX_REGIME_LABELS,
  type FiscalSettingsFormData,
  type FiscalSettingsFormInput,
} from './schemas';

interface FiscalSettingsPanelProps {
  onNotify: (message: string, type: 'success' | 'error') => void;
}

const INTEGRATION_LABEL = {
  NOT_CONFIGURED: { label: 'Não configurado', tone: 'neutral' },
  IN_REVIEW: { label: 'Em análise', tone: 'warning' },
  ACTIVE: { label: 'Ativo', tone: 'success' },
} as const;

const toForm = (s: FiscalSettings): FiscalSettingsFormInput => ({
  legalName: s.legalName,
  cnpj: maskCnpj(s.cnpj),
  municipalRegistration: s.municipalRegistration,
  taxRegime: s.taxRegime,
  serviceCode: s.serviceCode,
  issRate: s.issRate,
  city: s.city,
  state: s.state,
});

export const FiscalSettingsPanel: React.FC<FiscalSettingsPanelProps> = ({ onNotify }) => {
  const [settings, setSettings] = useState<FiscalSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [certPassword, setCertPassword] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty },
  } = useForm<FiscalSettingsFormInput, unknown, FiscalSettingsFormData>({
    resolver: zodResolver(fiscalSettingsSchema),
    defaultValues: {
      legalName: '',
      cnpj: '',
      municipalRegistration: '',
      taxRegime: 'MEI',
      serviceCode: '',
      issRate: 2,
      city: '',
      state: '',
    },
  });

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await invoicesApi.getFiscalSettings();
      setSettings(data);
      reset(toForm(data));
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Não foi possível carregar a configuração fiscal.'));
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    void load();
  }, [load]);

  const onSubmit = handleSubmit(async data => {
    setSaving(true);
    try {
      const saved = await invoicesApi.saveFiscalSettings({
        legalName: data.legalName,
        cnpj: normalizeDocument(data.cnpj),
        municipalRegistration: data.municipalRegistration,
        taxRegime: data.taxRegime as FiscalSettingsPayload['taxRegime'],
        serviceCode: data.serviceCode,
        issRate: data.issRate,
        city: data.city,
        state: data.state,
      });
      setSettings(saved);
      reset(toForm(saved));
      onNotify('Configuração fiscal salva.', 'success');
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível salvar.'), 'error');
    } finally {
      setSaving(false);
    }
  });

  const uploadCertificate = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      onNotify('Escolha o arquivo do certificado (.pfx ou .p12).', 'error');
      return;
    }
    if (!certPassword) {
      onNotify('Informe a senha do certificado.', 'error');
      return;
    }
    setUploading(true);
    try {
      const saved = await invoicesApi.uploadCertificate(file, certPassword);
      setSettings(saved);
      setCertPassword('');
      if (fileRef.current) fileRef.current.value = '';
      onNotify('Certificado enviado.', 'success');
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível enviar o certificado.'), 'error');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="animate-pulse space-y-3" aria-busy="true">
        <div className="h-20 rounded-2xl bg-surface-2" />
        <div className="h-64 rounded-2xl bg-surface-2" />
      </div>
    );
  }
  if (loadError) return <SectionError message={loadError} onRetry={() => void load()} />;

  const integration = INTEGRATION_LABEL[settings?.integrationStatus ?? 'NOT_CONFIGURED'];

  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-bold text-text-primary">Status da emissão</p>
          <p className="text-xs text-text-muted">
            Preencha os dados e envie o certificado para liberar a emissão de notas.
          </p>
        </div>
        <StatusBadge tone={integration.tone}>{integration.label}</StatusBadge>
      </Card>

      <Card className="p-4 sm:p-5">
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Dados da empresa
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Razão social" error={errors.legalName?.message} className="block min-w-0 sm:col-span-2">
              <input {...register('legalName')} className={errors.legalName ? FIELD_CONTROL_ERROR : FIELD_CONTROL} />
            </Field>
            <Field label="CNPJ" error={errors.cnpj?.message}>
              <input
                {...register('cnpj', {
                  onChange: e => setValue('cnpj', maskCnpj(e.target.value)),
                })}
                inputMode="numeric"
                placeholder="00.000.000/0000-00"
                className={errors.cnpj ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
              />
            </Field>
            <Field label="Inscrição municipal" error={errors.municipalRegistration?.message}>
              <input
                {...register('municipalRegistration')}
                className={errors.municipalRegistration ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
              />
            </Field>
            <Field label="Regime tributário" error={errors.taxRegime?.message}>
              <select {...register('taxRegime')} className={FIELD_CONTROL}>
                {Object.entries(TAX_REGIME_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Código do serviço (LC 116)" hint="Ex.: 06.01" error={errors.serviceCode?.message}>
              <input
                {...register('serviceCode')}
                placeholder="06.01"
                className={errors.serviceCode ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
              />
            </Field>
            <Field label="Alíquota de ISS (%)" error={errors.issRate?.message}>
              <input
                {...register('issRate')}
                type="number"
                step="0.01"
                inputMode="decimal"
                className={errors.issRate ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
              />
            </Field>
            <div className="grid grid-cols-[1fr_5rem] gap-3">
              <Field label="Município" error={errors.city?.message}>
                <input {...register('city')} className={errors.city ? FIELD_CONTROL_ERROR : FIELD_CONTROL} />
              </Field>
              <Field label="UF" error={errors.state?.message}>
                <input
                  {...register('state')}
                  maxLength={2}
                  autoCapitalize="characters"
                  className={errors.state ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                />
              </Field>
            </div>
          </div>
          <div className="flex justify-end border-t border-border pt-4">
            <button
              type="submit"
              disabled={saving || !isDirty}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-bold text-accent-fg hover:bg-accent-hover disabled:opacity-50 sm:w-auto"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Salvar dados
            </button>
          </div>
        </form>
      </Card>

      <Card className="space-y-4 p-4 sm:p-5">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Certificado digital A1
          </h3>
          <p className="mt-1 text-sm text-text-secondary">
            {settings?.certificateUploaded
              ? `Certificado enviado${
                  settings.certificateExpiresAt
                    ? ` · vence em ${new Date(settings.certificateExpiresAt).toLocaleDateString('pt-BR')}`
                    : ''
                }.`
              : 'Nenhum certificado enviado ainda.'}{' '}
            O arquivo vai direto para o servidor e não fica guardado no navegador.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Arquivo (.pfx ou .p12)">
            <input
              ref={fileRef}
              type="file"
              accept=".pfx,.p12,application/x-pkcs12"
              className={FIELD_CONTROL}
            />
          </Field>
          <Field label="Senha do certificado">
            <input
              type="password"
              value={certPassword}
              onChange={e => setCertPassword(e.target.value)}
              autoComplete="off"
              className={FIELD_CONTROL}
            />
          </Field>
        </div>
        <button
          type="button"
          onClick={() => void uploadCertificate()}
          disabled={uploading}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 text-sm font-bold text-text-primary hover:border-accent/40 disabled:opacity-50 sm:w-auto"
        >
          {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          Enviar certificado
        </button>
      </Card>
    </div>
  );
};
