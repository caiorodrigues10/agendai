import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  LuLoaderCircle as Loader2,
  LuPlugZap as PlugZap,
  LuSave as Save,
  LuUpload as Upload,
} from 'react-icons/lu';
import { Card } from '../../components/patterns/Card';
import { SectionError } from '../../components/patterns/states/SectionError';
import { Field, FIELD_CONTROL, FIELD_CONTROL_ERROR } from '../../components/ui/Field';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Switch } from '../../components/ui/Switch';
import {
  invoicesApi,
  type FiscalConnectionTest,
  type FiscalEnvironment,
  type FiscalProvider,
  type FiscalSettings,
  type FiscalSettingsPayload,
} from '../../infra/invoicesApi';
import { barbershopApi } from '../../infra/barbershopApi';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { maskCnpj, normalizeDocument } from '../../utils/documentUtils';
import { getErrorMessage } from '../../utils/errorMessage';
import { describeCertificateExpiry } from './certificateExpiry';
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
  autoIssue: s.autoIssue ?? false,
  autoEmail: s.autoEmail ?? false,
  autoWhatsapp: s.autoWhatsapp ?? false,
});

export const FiscalSettingsPanel: React.FC<FiscalSettingsPanelProps> = ({ onNotify }) => {
  const [settings, setSettings] = useState<FiscalSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [certPassword, setCertPassword] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const { barbershopId } = useBarbershopFilters();
  /** `null` = ainda verificando; o aviso só aparece com a resposta confirmada. */
  const [whatsappConnected, setWhatsappConnected] = useState<boolean | null>(null);

  // Emissão com valor fiscal (provedor, ambiente e chave da Notaas).
  const [provider, setProvider] = useState<FiscalProvider>('SIMULATED');
  const [environment, setEnvironment] = useState<FiscalEnvironment>('HOMOLOGATION');
  const [apiKey, setApiKey] = useState('');
  const [savingEmission, setSavingEmission] = useState(false);
  const [testing, setTesting] = useState(false);
  const [connection, setConnection] = useState<FiscalConnectionTest | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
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
      autoIssue: false,
      autoEmail: false,
      autoWhatsapp: false,
    },
  });

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await invoicesApi.getFiscalSettings();
      setSettings(data);
      setProvider(data.provider ?? 'SIMULATED');
      setEnvironment(data.environment ?? 'HOMOLOGATION');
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

  // Conexão do WhatsApp do salão: aviso no toggle de envio automático por WhatsApp.
  useEffect(() => {
    if (!barbershopId) return;
    let alive = true;
    barbershopApi
      .getWhatsAppStatus(barbershopId)
      .then(res => {
        if (alive) setWhatsappConnected(res?.connected === true);
      })
      .catch(() => {
        if (alive) setWhatsappConnected(false);
      });
    return () => {
      alive = false;
    };
  }, [barbershopId]);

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
        autoIssue: data.autoIssue,
        autoEmail: data.autoEmail,
        autoWhatsapp: data.autoWhatsapp,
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

  const emissionDirty =
    Boolean(settings) &&
    (provider !== settings?.provider ||
      environment !== settings?.environment ||
      apiKey.trim() !== '');

  const saveEmission = async () => {
    if (!settings) return;
    // O servidor exige os dados da empresa junto: usa os já salvos (não os do formulário em edição).
    if (!settings.cnpj || !settings.legalName || settings.state.length !== 2) {
      onNotify('Salve os dados da empresa antes de configurar a emissão.', 'error');
      return;
    }
    if (provider === 'NOTAAS' && !apiKey.trim() && !settings.notaasKeyConfigured) {
      onNotify('Informe a chave da API da Notaas.', 'error');
      return;
    }
    setSavingEmission(true);
    try {
      const saved = await invoicesApi.saveFiscalSettings({
        legalName: settings.legalName,
        cnpj: settings.cnpj,
        municipalRegistration: settings.municipalRegistration,
        taxRegime: settings.taxRegime,
        serviceCode: settings.serviceCode,
        issRate: settings.issRate,
        city: settings.city,
        state: settings.state,
        provider,
        environment,
        // As automações são salvas pelo formulário principal: repassa as salvas
        // para não apagá-las ao gravar só a emissão.
        autoIssue: settings.autoIssue ?? false,
        autoEmail: settings.autoEmail ?? false,
        autoWhatsapp: settings.autoWhatsapp ?? false,
        ...(apiKey.trim() ? { notaasApiKey: apiKey.trim() } : {}),
      });
      setSettings(saved);
      setProvider(saved.provider);
      setEnvironment(saved.environment);
      setApiKey('');
      setConnection(null);
      onNotify('Configuração de emissão salva.', 'success');
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível salvar a configuração de emissão.'), 'error');
    } finally {
      setSavingEmission(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    setConnection(null);
    try {
      setConnection(await invoicesApi.testFiscalConnection());
    } catch (err) {
      setConnection({
        ok: false,
        message: getErrorMessage(err, 'Não foi possível testar a conexão.'),
      });
    } finally {
      setTesting(false);
    }
  };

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
      // A mensagem do servidor (senha errada, arquivo inválido, vencido…) é a que importa.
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
  const expiry = settings?.certificateUploaded
    ? describeCertificateExpiry(settings.certificateExpiresAt)
    : null;

  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-bold text-text-primary">Status da emissão</p>
          <p className="text-xs text-text-muted">
            {settings?.provider === 'NOTAAS'
              ? 'Preencha os dados da empresa e informe a chave da Notaas para liberar a emissão de notas.'
              : 'Preencha os dados e envie o certificado para liberar a emissão de notas.'}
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
            <Field
              label="Razão social"
              error={errors.legalName?.message}
              className="block min-w-0 sm:col-span-2"
            >
              <input
                {...register('legalName')}
                className={errors.legalName ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
              />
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
            <Field
              label="Código do serviço (LC 116)"
              hint="Ex.: 06.01"
              error={errors.serviceCode?.message}
            >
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
                <input
                  {...register('city')}
                  className={errors.city ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
                />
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
          <div className="space-y-4 border-t border-border pt-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Automações
              </h3>
              <p className="mt-1 text-xs text-text-muted">
                O que o Agenda Já faz sozinho quando a nota é emitida.
              </p>
            </div>
            <Controller
              name="autoIssue"
              control={control}
              render={({ field }) => (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text-primary">
                      Emitir nota ao concluir o pagamento
                    </p>
                    <p className="text-xs text-text-muted">
                      Emite a NFS-e automaticamente quando um agendamento pago é concluído.
                    </p>
                  </div>
                  <Switch
                    checked={Boolean(field.value)}
                    onToggle={() => field.onChange(!field.value)}
                    label="Emitir nota automaticamente"
                    disabled={saving}
                  />
                </div>
              )}
            />
            <Controller
              name="autoEmail"
              control={control}
              render={({ field }) => (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text-primary">
                      Enviar a nota por e-mail
                    </p>
                    <p className="text-xs text-text-muted">
                      Envia o PDF da nota ao e-mail do cliente após a emissão.
                    </p>
                  </div>
                  <Switch
                    checked={Boolean(field.value)}
                    onToggle={() => field.onChange(!field.value)}
                    label="Enviar a nota por e-mail automaticamente"
                    disabled={saving}
                  />
                </div>
              )}
            />
            <Controller
              name="autoWhatsapp"
              control={control}
              render={({ field }) => (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text-primary">
                      Enviar a nota por WhatsApp
                    </p>
                    <p className="text-xs text-text-muted">
                      Envia o PDF da nota pelo WhatsApp após a emissão. O envio automático exige
                      agendamento com telefone do cliente.
                    </p>
                    {whatsappConnected === false && (
                      <p
                        role="status"
                        className="mt-1 rounded-lg border border-warning/40 bg-warning/10 p-2 text-xs font-medium text-warning"
                      >
                        O WhatsApp do salão não está conectado: o envio automático não vai
                        funcionar até conectar em Configurações → WhatsApp.
                      </p>
                    )}
                  </div>
                  <Switch
                    checked={Boolean(field.value)}
                    onToggle={() => field.onChange(!field.value)}
                    label="Enviar a nota por WhatsApp automaticamente"
                    disabled={saving}
                  />
                </div>
              )}
            />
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
            Emissão com valor fiscal
          </h3>
          <p className="mt-1 text-sm text-text-secondary">
            No modo de teste as notas são simuladas: têm número e XML de exemplo, não têm validade
            fiscal e não vão para a prefeitura. Para emitir notas reais, use a Notaas.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Modo de emissão">
            <select
              value={provider}
              onChange={e => setProvider(e.target.value as FiscalProvider)}
              className={FIELD_CONTROL}
            >
              <option value="SIMULATED">Teste (simulado, sem valor fiscal)</option>
              <option value="NOTAAS">Notaas (emissão real)</option>
            </select>
          </Field>
          {provider === 'NOTAAS' && (
            <>
              <Field
                label="Ambiente"
                hint={
                  environment === 'PRODUCTION'
                    ? 'Produção: as notas são enviadas à prefeitura e têm valor fiscal.'
                    : 'Homologação: ambiente de testes da Notaas, sem valor fiscal.'
                }
              >
                <select
                  value={environment}
                  onChange={e => setEnvironment(e.target.value as FiscalEnvironment)}
                  className={FIELD_CONTROL}
                >
                  <option value="HOMOLOGATION">Homologação</option>
                  <option value="PRODUCTION">Produção</option>
                </select>
              </Field>
              <Field
                label="Chave da API da Notaas"
                hint={
                  settings?.notaasKeyConfigured
                    ? 'Chave salva. Preencha só se quiser trocá-la.'
                    : 'Chave do projeto (começa com ntaas_), gerada no painel da Notaas.'
                }
                className="block min-w-0 sm:col-span-2"
              >
                <input
                  type="password"
                  value={apiKey}
                  onChange={e => setApiKey(e.target.value)}
                  autoComplete="off"
                  placeholder={settings?.notaasKeyConfigured ? '••••••••••••••••' : 'ntaas_...'}
                  className={FIELD_CONTROL}
                />
              </Field>
            </>
          )}
        </div>
        {connection && (
          <p
            role="status"
            className={`rounded-xl border p-3 text-sm ${
              connection.ok
                ? 'border-success/30 bg-success/10 text-success'
                : 'border-danger/30 bg-danger/10 text-danger'
            }`}
          >
            {connection.message}
          </p>
        )}
        <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          {settings?.provider === 'NOTAAS' && settings.notaasKeyConfigured && (
            <button
              type="button"
              onClick={() => void testConnection()}
              disabled={testing || emissionDirty}
              title={emissionDirty ? 'Salve as alterações antes de testar' : undefined}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 text-sm font-bold text-text-primary hover:border-accent/40 disabled:opacity-50 sm:w-auto"
            >
              {testing ? <Loader2 size={16} className="animate-spin" /> : <PlugZap size={16} />}
              Testar conexão
            </button>
          )}
          <button
            type="button"
            onClick={() => void saveEmission()}
            disabled={savingEmission || !emissionDirty}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-bold text-accent-fg hover:bg-accent-hover disabled:opacity-50 sm:w-auto"
          >
            {savingEmission ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            Salvar emissão
          </button>
        </div>
      </Card>

      {settings?.provider === 'NOTAAS' ? (
        <Card className="space-y-2 p-4 sm:p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Certificado digital A1
          </h3>
          <p className="text-sm text-text-secondary">
            Com a Notaas, o certificado A1 precisa ser enviado <strong>também</strong> no painel da
            Notaas, no projeto da chave informada acima — é ele que vale para a emissão das notas. O
            arquivo guardado aqui fica apenas como referência de validade.
          </p>
          <a
            href="https://docs.notaas.com.br/org-api"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
          >
            Ver na documentação da Notaas como enviar o certificado
          </a>
        </Card>
      ) : (
        <Card className="space-y-4 p-4 sm:p-5">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
              Certificado digital A1
            </h3>
            {expiry ? (
              <div className="mt-2 space-y-2">
                <p
                  role="status"
                  className={`rounded-xl border p-3 text-sm font-medium ${
                    expiry.kind === 'expired' || expiry.kind === 'unreadable'
                      ? 'border-danger/30 bg-danger/10 text-danger'
                      : expiry.kind === 'expiring'
                        ? 'border-warning/40 bg-warning/10 text-warning'
                        : 'border-border bg-surface-2 text-text-secondary'
                  }`}
                >
                  {expiry.message}
                </p>
                <p className="text-xs text-text-muted">
                  O arquivo vai direto para o servidor e não fica guardado no navegador.
                </p>
              </div>
            ) : (
              <p className="mt-1 text-sm text-text-secondary">
                Nenhum certificado enviado ainda. O arquivo vai direto para o servidor e não fica
                guardado no navegador.
              </p>
            )}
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
      )}
    </div>
  );
};
