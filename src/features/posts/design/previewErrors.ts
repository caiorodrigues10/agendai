import { ApiError } from '../../../infra/apiClient';
import { getErrorMessage } from '../../../utils/errorMessage';

/**
 * Mensagem de erro da prévia de design.
 *
 * O backend responde 400 com `{ message: "Dados inválidos", errors: [{ field, message }] }`
 * (Zod → `field` = caminho do campo; AJV → `field` = `instancePath`). "Dados
 * inválidos" sozinho não ajuda ninguém: aqui a issue vira uma mensagem com o
 * campo que o dono edita.
 *
 * Distinção importante:
 *  - erro de VALIDAÇÃO DO USUÁRIO (campo editável no editor) → mostra o
 *    campo e o motivo em pt-BR;
 *  - erro de CONTRATO INTERNO (campo que o dono não edita — por exemplo um
 *    valor gerado pelo servidor) → registra no console (com o correlationId)
 *    e mostra uma mensagem genérica, sem expor detalhe técnico.
 */
export const PREVIEW_FALLBACK_ERROR = 'Não foi possível gerar a prévia. Tente novamente.';

/** Campos do CONTEÚDO que o dono edita no editor (caminho relativo a `data`). */
const CONTENT_LABELS: Record<string, string> = {
  businessName: 'Nome do negócio',
  headline: 'Título principal',
  highlight: 'Destaque',
  tagline: 'Assinatura',
  cta: 'CTA',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  address: 'Endereço',
  photoUrl: 'Foto',
  logoUrl: 'Logo',
  services: 'Serviços',
  promo: 'Promoção',
  validUntil: 'Validade',
};

/** Campos do estilo que o dono edita no editor (caminho relativo a `overrides`). */
const OVERRIDE_LABELS: Record<string, string> = {
  colors: 'Cores',
  fontPair: 'Fonte',
  textScale: 'Tamanho do texto',
  align: 'Alinhamento',
  visible: 'Blocos visíveis',
  background: 'Fundo',
  logo: 'Logo',
  contacts: 'Contatos',
  qr: 'QR Code',
  nudge: 'Posição dos blocos',
};

/** Campos do topo do corpo que o dono escolhe no editor. */
const ROOT_LABELS: Record<string, string> = {
  designKey: 'Estilo',
  designVersion: 'Versão do estilo',
  format: 'Formato',
};

export interface PreviewIssue {
  field: string;
  message: string;
}

/** Extrai as issues do 400 no formato `{ field, message }`. */
export function extractPreviewIssues(error: unknown): PreviewIssue[] {
  if (!(error instanceof ApiError)) return [];
  const data = error.data as Record<string, unknown> | undefined;
  const errors = data?.errors;
  if (!Array.isArray(errors)) return [];
  const issues: PreviewIssue[] = [];
  for (const item of errors) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const message = typeof record.message === 'string' ? record.message : '';
    const field =
      typeof record.field === 'string'
        ? record.field
        : typeof record.path === 'string'
          ? record.path
          : Array.isArray(record.path)
            ? record.path.join('.')
            : '';
    if (!field && !message) continue;
    issues.push({ field, message });
  }
  return issues;
}

/**
 * Rótulo do campo quando o DONO edita aquele campo; `null` quando o campo
 * não é do dono (contrato interno do servidor).
 */
export function userFieldLabel(field: string): string | null {
  const normalized = field.replace(/^\//, '').split(/[./]/).filter(Boolean);
  if (!normalized.length) return null;
  const [root, ...rest] = normalized;
  if (root === 'data') {
    // `services.0.name` → "Serviços"; `promo.percent` → "Promoção".
    const key = rest.find(part => !/^\d+$/.test(part));
    if (!key) return null;
    return CONTENT_LABELS[key] ?? null;
  }
  if (root === 'overrides') {
    const key = rest.find(part => !/^\d+$/.test(part));
    if (!key) return null;
    return OVERRIDE_LABELS[key] ?? null;
  }
  return ROOT_LABELS[root] ?? null;
}

/** Traduz as mensagens padrão do Zod/AJV para pt-BR. */
export function translateIssueMessage(message: string): string {
  const raw = message.trim();
  if (!raw) return 'valor inválido';
  const max = /at most (\d+) character/i.exec(raw);
  if (max) return `no máximo ${max[1]} caracteres`;
  const min = /at least (\d+) character/i.exec(raw);
  if (min) return `pelo menos ${min[1]} caracteres`;
  if (/more than (\d+) character/i.test(raw)) return 'texto longo demais';
  if (/^Required$/i.test(raw) || /is required/i.test(raw)) return 'obrigatório';
  if (/must be string/i.test(raw)) return 'texto esperado';
  if (/must be number/i.test(raw)) return 'número esperado';
  if (/must be boolean/i.test(raw)) return 'valor esperado';
  if (/must NOT have more than (\d+) characters/i.test(raw)) return `no máximo ${/(\d+)/.exec(raw)?.[1] ?? ''} caracteres`;
  if (/must match pattern/i.test(raw)) return 'formato inválido';
  if (/Invalid enum value|Invalid literal value|must be equal to one of/i.test(raw)) {
    return 'valor inválido';
  }
  if (/expected .*received/i.test(raw)) return 'valor inválido';
  return raw;
}

/**
 * Mensagem para o usuário + registro no console quando o erro é interno.
 * Retorna `null` quando não há issue de validação (o chamador usa o
 * `getErrorMessage` para os demais casos: 404, 5xx, rede…).
 */
export function previewValidationMessage(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.statusCode !== 400) return null;
  const issues = extractPreviewIssues(error);
  if (!issues.length) return null;

  const userIssues = issues
    .map(issue => ({ issue, label: userFieldLabel(issue.field) }))
    .filter(entry => entry.label !== null);

  if (userIssues.length !== issues.length) {
    // Campo que o dono não edita: contrato interno. Log técnico (com o
    // correlationId do backend) e mensagem genérica para a tela.
    const data = error.data as Record<string, unknown> | undefined;
    console.error('[design-preview] contrato interno rejeitou a prévia', {
      correlationId: data?.correlationId,
      issues,
    });
    return PREVIEW_FALLBACK_ERROR;
  }

  return userIssues
    .map(entry => `${entry.label}: ${translateIssueMessage(entry.issue.message)}`)
    .join(' · ');
}

/** Mensagem final exibida na prévia (validação do usuário ou erro genérico). */
export function previewErrorMessage(error: unknown): string {
  return previewValidationMessage(error) ?? getErrorMessage(error, PREVIEW_FALLBACK_ERROR);
}
