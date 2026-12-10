import { z } from 'zod';
import { parseDecimalPtBr } from './utils/formatters';

/**
 * Schemas de formulário do sistema de ofertas (combos e promoções).
 *
 * O formulário envia **apenas ids** e os valores do desconto: o preço final,
 * a economia e o rateio são sempre calculados pelo servidor.
 *
 * Vive em arquivo próprio (e não em `schemas.ts`) para manter o módulo de
 * schemas dentro do limite de linhas do lint do painel.
 */

/** Como o preço do combo é definido. */
export const ComboPriceModeSchema = z.enum(['FIXED', 'PERCENT'], {
  errorMap: () => ({ message: 'Escolha como definir o preço do combo' }),
});

export const ComboFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Informe o nome do combo')
      .max(100, 'Nome muito longo'),
    description: z.string().trim().max(500, 'Descrição muito longa').optional().or(z.literal('')),
    priceMode: ComboPriceModeSchema,
    /**
     * Preço fixo como **texto** no form (input de texto, aceita vírgula e
     * ponto): pode ficar vazio (placeholder, não "0"). A leitura numérica é
     * `parseDecimalPtBr` e só o campo do modo ativo é validado/embutido no
     * payload.
     */
    comboPrice: z.string(),
    /** Desconto percentual como texto (vazio = ainda não preenchido). */
    discountPercent: z.string(),
    /** Serviços do combo — ids apenas. Mínimo de 2 (regra do servidor). */
    serviceIds: z
      .array(z.string().uuid())
      .min(2, 'Escolha pelo menos 2 serviços para o combo')
      .refine(ids => new Set(ids).size === ids.length, {
        message: 'Não repita o mesmo serviço no combo',
      }),
    validFrom: z.string().optional().or(z.literal('')),
    validUntil: z.string().optional().or(z.literal('')),
    isActive: z.boolean(),
  })
  .superRefine((data, ctx) => {
    // Só o modo ativo é validado: o outro campo fica independente (o dono
    // pode ter um valor guardado nele sem ser obrigado a preenchê-lo).
    if (data.priceMode === 'FIXED') {
      const price = parseDecimalPtBr(data.comboPrice);
      if (Number.isNaN(price)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['comboPrice'],
          message: data.comboPrice.trim() === ''
            ? 'Informe um preço maior que zero'
            : 'Informe o preço do combo',
        });
      } else if (price < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['comboPrice'],
          message: 'O preço não pode ser negativo',
        });
      } else if (price === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['comboPrice'],
          message: 'Informe um preço maior que zero',
        });
      } else if (price > 1_000_000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['comboPrice'],
          message: 'Valor muito alto',
        });
      }
    } else {
      const discount = parseDecimalPtBr(data.discountPercent);
      if (Number.isNaN(discount)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['discountPercent'],
          message: 'Informe o desconto',
        });
      } else if (discount < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['discountPercent'],
          message: 'O desconto não pode ser negativo',
        });
      } else if (discount > 100) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['discountPercent'],
          message: 'O desconto não pode passar de 100%',
        });
      }
    }
    if (data.validFrom && data.validUntil && new Date(data.validUntil) <= new Date(data.validFrom)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['validUntil'],
        message: 'A data final precisa ser depois da inicial',
      });
    }
  });

export type ComboFormData = z.infer<typeof ComboFormSchema>;

export const PromotionScopeSchema = z.enum(['SERVICES', 'CATEGORIES', 'COMBOS', 'ALL'], {
  errorMap: () => ({ message: 'Escolha onde a promoção se aplica' }),
});

export const PromotionTypeSchema = z.enum(['PERCENT', 'FIXED'], {
  errorMap: () => ({ message: 'Escolha o tipo de desconto' }),
});

/**
 * Campo numérico **opcional** de formulário (`type="number"`).
 *
 * O react-hook-form devolve `""` quando o input está vazio. Sem o
 * `preprocess`, o `z.coerce.number()` transforma `""` em **0** — e um
 * `.min(1)` (limite de usos) passa a reprovar um campo que a tela trata como
 * opcional ("∞"), **impedindo o dono de salvar a promoção**.
 *
 * Aqui vazio → `undefined` (o campo realmente não foi preenchido) e o
 * `payload` decide o que enviar (`null` no backend = sem limite).
 *
 * Genérico para **preservar o tipo de saída** (`number | undefined`): com
 * `z.ZodTypeAny` o `.optional()` devolve `any` e o react-hook-form perde a
 * tipagem do erro do campo (`errors.maxUses?.message` deixa de ser `string`).
 */
const optionalNumber = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    value => (value === '' || value === null || value === undefined ? undefined : value),
    schema.optional(),
  );

export const PromotionFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Informe o nome da promoção')
      .max(100, 'Nome muito longo'),
    description: z.string().trim().max(500, 'Descrição muito longa').optional().or(z.literal('')),
    /** Cupom opcional: sem código, a promoção é automática. */
    code: z
      .string()
      .trim()
      .max(30, 'Cupom muito longo')
      .optional()
      .or(z.literal('')),
    type: PromotionTypeSchema,
    value: z.coerce
      .number({ errorMap: () => ({ message: 'Informe o valor do desconto' }) })
      .min(0, 'O desconto não pode ser negativo')
      .max(1_000_000, 'Valor muito alto'),
    scope: PromotionScopeSchema,
    /** Alvos (ids de serviço/categoria/combo) — ids apenas. */
    targetIds: z.array(z.string().uuid()),
    stackable: z.boolean(),
    state: z.enum(['DRAFT', 'ACTIVE', 'PAUSED'], {
      errorMap: () => ({ message: 'Escolha o estado inicial' }),
    }),
    startAt: z.string().min(1, 'Informe a data de início'),
    endAt: z.string().min(1, 'Informe a data de fim'),
    /** 0 = domingo … 6 = sábado. Vazio = todos os dias. */
    weekdays: z.array(z.number().int().min(0).max(6)),
    /** Janela de horário (HH:MM, fuso America/Sao_Paulo). Vazio = o dia todo. */
    startMinutes: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Horário inválido (use HH:MM)')
      .optional()
      .or(z.literal('')),
    endMinutes: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Horário inválido (use HH:MM)')
      .optional()
      .or(z.literal('')),
    firstAppointmentOnly: z.boolean(),
    /** Canais: vazio = público e painel. */
    channels: z.array(z.enum(['PUBLIC', 'OWNER'])),
    maxUses: optionalNumber(z.coerce.number().int().min(1)),
    perClientLimit: optionalNumber(z.coerce.number().int().min(0)),
    minPurchase: optionalNumber(z.coerce.number().min(0)),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'PERCENT' && data.value > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['value'],
        message: 'O desconto percentual não pode passar de 100%',
      });
    }
    // O backend rejeita cupom com menos de 3 caracteres (`promotionSchema.ts`);
    // sem isto o form passava e a API devolvia 400. Vazio/branco continua
    // valendo "sem cupom" (promoção automática).
    if (data.code && data.code.trim().length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['code'],
        message: 'O cupom precisa de pelo menos 3 caracteres',
      });
    }
    if (data.scope !== 'ALL' && data.targetIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['targetIds'],
        message: 'Escolha al menos um alvo para a promoção',
      });
    }
    if (new Date(data.endAt).getTime() <= new Date(data.startAt).getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endAt'],
        message: 'A data final precisa ser depois da inicial',
      });
    }
    if (data.code !== undefined && data.code !== '' && data.code.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['code'],
        message: 'O cupom precisa de pelo menos 3 caracteres',
      });
    }
  });

export type PromotionFormData = z.infer<typeof PromotionFormSchema>;
