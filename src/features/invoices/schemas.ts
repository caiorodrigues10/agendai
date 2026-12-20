import { z } from 'zod';
import { isValidCnpj, isValidCpf, normalizeDocument } from '../../utils/documentUtils';

import { fiscalDocument, validFiscalCnpj } from './fiscalDocument';

const documentField = z
  .string()
  .optional()
  .default('')
  .refine(
    value => {
      const digits = fiscalDocument(value ?? '');
      if (digits.length === 0) return true; // consumidor final
      return /^\d{11}$/.test(digits) ? isValidCpf(digits) : validFiscalCnpj(digits);
    },
    { message: 'Informe um CPF ou CNPJ válido' }
  );

export const invoiceItemSchema = z.object({
  serviceId: z.string().optional(),
  description: z.string().trim().min(2, 'Descreva o serviço').max(200),
  quantity: z.coerce.number().int('Use número inteiro').min(1, 'Mínimo 1').max(999),
  /** Em reais na UI (convertido para centavos no envio). */
  unitAmount: z.number({ invalid_type_error: 'Informe o valor' }).positive('Valor deve ser maior que zero'),
});

export const issueInvoiceSchema = z.object({
  competence: z.string().optional(),
  customerName: z.string().trim().min(2, 'Informe o nome do cliente').max(120),
  customerDocument: documentField,
  customerEmail: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine(value => !value || z.string().email().safeParse(value).success, {
      message: 'E-mail inválido',
    }),
  items: z.array(invoiceItemSchema).min(1, 'Adicione ao menos um item').max(20),
});

export type IssueInvoiceFormData = z.infer<typeof issueInvoiceSchema>;
export type IssueInvoiceFormInput = z.input<typeof issueInvoiceSchema>;

export const fiscalSettingsSchema = z.object({
  legalName: z.string().trim().min(3, 'Informe a razão social').max(150),
  cnpj: z
    .string()
    .refine(value => isValidCnpj(normalizeDocument(value)), { message: 'CNPJ inválido' }),
  municipalRegistration: z.string().trim().min(1, 'Informe a inscrição municipal').max(30),
  taxRegime: z.enum(['MEI', 'SIMPLES_NACIONAL', 'LUCRO_PRESUMIDO', 'LUCRO_REAL']),
  serviceCode: z
    .string()
    .trim()
    .regex(/^\d{2}\.\d{2}$/, 'Use o formato da LC 116, ex.: 06.01'),
  issRate: z.coerce.number().min(0, 'Mínimo 0%').max(5, 'Máximo 5%'),
  city: z.string().trim().min(2, 'Informe o município').max(80),
  state: z
    .string()
    .trim()
    .length(2, 'Use a sigla da UF')
    .transform(value => value.toUpperCase()),
  // Automações fiscais: default para objetos antigos sem os campos.
  autoIssue: z.boolean().default(false),
  autoEmail: z.boolean().default(false),
  autoWhatsapp: z.boolean().default(false),
});

export type FiscalSettingsFormData = z.infer<typeof fiscalSettingsSchema>;
export type FiscalSettingsFormInput = z.input<typeof fiscalSettingsSchema>;

export const TAX_REGIME_LABELS: Record<string, string> = {
  MEI: 'MEI',
  SIMPLES_NACIONAL: 'Simples Nacional',
  LUCRO_PRESUMIDO: 'Lucro Presumido',
  LUCRO_REAL: 'Lucro Real',
};
