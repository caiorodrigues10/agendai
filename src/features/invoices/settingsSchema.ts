import { z } from 'zod';
import type { FiscalSettings, FiscalSettingsPayload, ServiceTax } from '../../infra/invoicesApi';
import { fiscalDocument as documentId, validFiscalCnpj } from './fiscalDocument';

export const TAX_REGIMES = ['MEI', 'SIMPLES_NACIONAL', 'LUCRO_PRESUMIDO', 'LUCRO_REAL'] as const;

const nationalCode = z
  .string()
  .trim()
  .max(20)
  .refine(
    value => !value || (/^\d[\d./ -]*$/.test(value) && /^\d{4,6}$/.test(value.replace(/\D/g, ''))),
    'Use de 4 a 6 dígitos no código nacional'
  );

const municipalCode = z
  .string()
  .trim()
  .refine(v => v === '' || /^\d{3}$/.test(v), 'Use apenas números (código municipal de 3 dígitos)');

const issRate = z
  .number({ invalid_type_error: 'Informe a alíquota' })
  .min(0, 'Mínimo 0%')
  .max(5, 'Máximo 5%');

/** Espelho do `fiscalSettingsSchema` do backend + campos estendidos (auto*, impostos por serviço). */
export const fiscalSettingsFormSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(['SIMULATED', 'NOTAAS', 'FOCUS_NFE']),
  environment: z.enum(['HOMOLOGATION', 'PRODUCTION']),
  focusNfeApiToken: z.string().trim().max(500).optional(),
  municipalityCode: z.string().trim().optional(),
  focusNfeSerie: z.number().int().min(1).max(49999).optional(),
  focusNfeSimplesNacionalOption: z.number().nullable().optional(),
  focusNfeRegimeEspecialTributacao: z.number().nullable().optional(),
  focusNfeTributacaoIss: z.number().nullable().optional(),
  focusNfePrestadorDeclared: z.boolean().optional(),
  notaasApiKey: z
    .string()
    .trim()
    .refine(
      v => v === '' || /^ntaas_(?!org_)[A-Za-z0-9_-]{8,}$/.test(v),
      'Use a chave de projeto da Notaas (começa com ntaas_)'
    ),
  legalName: z.string().trim().min(1, 'Informe a razão social').max(200),
  cnpj: z.string().refine(validFiscalCnpj, 'CNPJ inválido'),
  municipalRegistration: z.string().trim().max(30),
  taxRegime: z.enum(TAX_REGIMES),
  serviceCode: nationalCode,
  municipalServiceCode: municipalCode,
  issRate,
  city: z.string().trim().max(80),
  state: z.string().trim().length(2, 'Use a sigla da UF'),
  autoIssue: z.boolean(),
  autoEmail: z.boolean(),
  autoWhatsapp: z.boolean(),
  serviceTaxes: z
    .array(
      z.object({
        serviceId: z.string().trim(),
        serviceCode: nationalCode,
        municipalServiceCode: municipalCode,
        issRate,
      })
    )
    .max(50),
});

export type FiscalSettingsFormValues = z.input<typeof fiscalSettingsFormSchema>;

function emissionFormValues(settings: FiscalSettings | null) {
  return {
    enabled: settings?.enabled ?? true,
    provider: settings?.provider ?? 'SIMULATED',
    environment: settings?.environment ?? 'HOMOLOGATION',
    notaasApiKey: '',
    focusNfeApiToken: '',
    municipalityCode: settings?.municipalityCode ?? '',
    focusNfeSerie: settings?.focusNfeSerie ?? 1,
    focusNfeSimplesNacionalOption: settings?.focusNfeSimplesNacionalOption ?? null,
    focusNfeRegimeEspecialTributacao: settings?.focusNfeRegimeEspecialTributacao ?? null,
    focusNfeTributacaoIss: settings?.focusNfeTributacaoIss ?? null,
    focusNfePrestadorDeclared: settings?.focusNfePrestadorDeclared ?? false,
    autoIssue: settings?.autoIssue ?? false,
    autoEmail: settings?.autoEmail ?? false,
    autoWhatsapp: settings?.autoWhatsapp ?? false,
  };
}

function companyFormValues(settings: FiscalSettings | null) {
  return {
    legalName: settings?.legalName ?? '',
    cnpj: settings?.cnpj ?? '',
    municipalRegistration: settings?.municipalRegistration ?? '',
    taxRegime: settings?.taxRegime ?? 'SIMPLES_NACIONAL',
    serviceCode: settings?.serviceCode ?? '',
    municipalServiceCode: settings?.municipalServiceCode ?? '',
    issRate: settings?.issRate ?? 0,
    city: settings?.city ?? '',
    state: settings?.state ?? '',
  };
}

function serviceTaxFormValues(settings: FiscalSettings | null) {
  return (settings?.serviceTaxes ?? []).map(tax => ({
    ...tax,
    municipalServiceCode: tax.municipalServiceCode ?? '',
  }));
}

export function settingsToFormValues(settings: FiscalSettings | null): FiscalSettingsFormValues {
  return {
    ...emissionFormValues(settings),
    ...companyFormValues(settings),
    serviceTaxes: serviceTaxFormValues(settings),
  };
}

type ServiceTaxRow = FiscalSettingsFormValues['serviceTaxes'][number];

/** Linhas sem serviço escolhido são ignoradas (não viram imposto órfão no backend). */
export function normalizeServiceTaxes(rows: ServiceTaxRow[]): ServiceTax[] {
  return rows
    .filter(row => row.serviceId.trim() !== '')
    .map(row => ({
      serviceId: row.serviceId.trim(),
      serviceCode: row.serviceCode.trim(),
      municipalServiceCode: row.municipalServiceCode.trim(),
      issRate: row.issRate,
    }));
}

export function serviceTaxesFromForm(values: FiscalSettingsFormValues): ServiceTax[] {
  return normalizeServiceTaxes(values.serviceTaxes);
}

export function settingsFormToInput(values: FiscalSettingsFormValues): FiscalSettingsPayload {
  return {
    enabled: values.enabled,
    provider: values.provider,
    ...(values.provider === 'FOCUS_NFE'
      ? {
          ...(values.focusNfeApiToken?.trim()
            ? { focusNfeApiToken: values.focusNfeApiToken.trim() }
            : {}),
          municipalityCode: values.municipalityCode,
          focusNfeSerie: values.focusNfeSerie,
          focusNfeSimplesNacionalOption: values.focusNfeSimplesNacionalOption,
          focusNfeRegimeEspecialTributacao: values.focusNfeRegimeEspecialTributacao,
          focusNfeTributacaoIss: values.focusNfeTributacaoIss,
          focusNfePrestadorDeclared: values.focusNfePrestadorDeclared,
        }
      : {}),
    environment: values.environment,
    ...(values.notaasApiKey.trim() ? { notaasApiKey: values.notaasApiKey.trim() } : {}),
    legalName: values.legalName.trim(),
    cnpj: documentId(values.cnpj),
    municipalRegistration: values.municipalRegistration.trim(),
    taxRegime: values.taxRegime,
    serviceCode: values.serviceCode.trim(),
    municipalServiceCode: values.municipalServiceCode.trim(),
    issRate: values.issRate,
    city: values.city.trim(),
    state: values.state.trim().toUpperCase(),
    autoIssue: values.autoIssue,
    autoEmail: values.autoEmail,
    autoWhatsapp: values.autoWhatsapp,
    serviceTaxes: serviceTaxesFromForm(values),
  };
}
