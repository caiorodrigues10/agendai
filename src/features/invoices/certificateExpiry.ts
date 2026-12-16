/**
 * Validade do certificado A1 para a tela de configuração fiscal.
 *
 * Datas calculadas no fuso `America/Sao_Paulo` (fuso do salão) e arredondadas
 * para dias de calendário — "faltam 3 dias" tem de bater com o relógio do dono.
 */

export type CertificateExpiryState =
  | { kind: 'ok'; message: string; daysLeft: number }
  | { kind: 'expiring'; message: string; daysLeft: number }
  | { kind: 'expired'; message: string }
  | { kind: 'unreadable'; message: string };

const SP_TIME_ZONE = 'America/Sao_Paulo';
/** Aviso amarelo a partir de quantos dias restantes. */
const WARN_DAYS = 30;
const DAY_MS = 86_400_000;

export const UNREADABLE_MESSAGE =
  'Não foi possível ler o vencimento. Envie o certificado novamente.';

/** dd/mm/aaaa no fuso de SP. */
export function formatSpDate(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return date.toLocaleDateString('pt-BR', { timeZone: SP_TIME_ZONE });
}

/** Dia de calendário em SP (índice desde a epoch), para contar dias restantes. */
function spDayIndex(date: Date): number {
  // en-CA formata como aaaa-mm-dd (independente do fuso do navegador).
  const ymd = new Intl.DateTimeFormat('en-CA', {
    timeZone: SP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  return Math.floor(Date.parse(`${ymd}T00:00:00Z`) / DAY_MS);
}

function formatDaysLeft(daysLeft: number): string {
  if (daysLeft <= 0) return 'vence hoje';
  if (daysLeft === 1) return 'falta 1 dia';
  return `faltam ${daysLeft} dias`;
}

/**
 * Descreve a validade do certificado para a tela.
 * Sem data ou data ilegível → `unreadable` (a tela pede novo envio).
 */
export function describeCertificateExpiry(
  iso: string | null | undefined,
  now: Date = new Date()
): CertificateExpiryState {
  if (!iso) return { kind: 'unreadable', message: UNREADABLE_MESSAGE };

  const expiry = new Date(iso);
  if (Number.isNaN(expiry.getTime())) return { kind: 'unreadable', message: UNREADABLE_MESSAGE };

  const label = formatSpDate(expiry);
  if (expiry.getTime() <= now.getTime()) {
    return {
      kind: 'expired',
      message: `Certificado vencido em ${label}. Envie um certificado digital A1 novo.`,
    };
  }

  const daysLeft = spDayIndex(expiry) - spDayIndex(now);
  const message = `Vence em ${label} (${formatDaysLeft(daysLeft)}).`;
  if (daysLeft <= WARN_DAYS) return { kind: 'expiring', message, daysLeft };
  return { kind: 'ok', message, daysLeft };
}
