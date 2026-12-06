import { barbershopApi } from '../../infra/barbershopApi';
import { notificationsApi } from '../../infra/notificationsApi';

/**
 * Texto exibido no diálogo de cancelamento.
 *
 * A frase afirmativa ("O cliente será avisado por WhatsApp") só é usada
 * quando o painel consegue comprovar as três condições que o backend exige:
 * cliente com telefone, WhatsApp do salão conectado e preferência de aviso
 * `APPOINTMENT_CANCELED` ligada. Qualquer uma que não possa ser verificada
 * (permissão, erro de rede, dado ausente) cai no texto neutro — a UI não
 * promete o que não pode garantir.
 */
export const CONFIRMED_CANCELLATION_NOTICE =
  'O cliente será avisado por WhatsApp.';
export const NEUTRAL_CANCELLATION_NOTICE =
  'O cliente poderá ser avisado por WhatsApp, se estiver configurado.';

export interface CancellationNoticeState {
  /** Cliente tem telefone utilizável. */
  clientHasPhone: boolean;
  /** Instância de WhatsApp do salão conectada. */
  whatsappConnected: boolean;
  /** Preferência `APPOINTMENT_CANCELED` (WhatsApp) ligada. */
  preferenceEnabled: boolean;
}

/** Telefone com DDD + número (10–11 dígitos), o mesmo critério do backend. */
export function hasClientPhone(phone?: string | null): boolean {
  const digits = (phone ?? '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

/**
 * Estado do aviso para um agendamento. Nunca lança: qualquer falha de
 * rede/permissão vira "não confirmado" (texto neutro no diálogo).
 */
export async function fetchCancellationNoticeState(
  barbershopId: string | null | undefined,
  clientPhone: string | null | undefined
): Promise<CancellationNoticeState> {
  const clientHasPhone = hasClientPhone(clientPhone);
  const empty: CancellationNoticeState = {
    clientHasPhone,
    whatsappConnected: false,
    preferenceEnabled: false,
  };
  if (!barbershopId || !clientHasPhone) return empty;

  const [statusResult, preferencesResult] = await Promise.allSettled([
    barbershopApi.getWhatsAppStatus(barbershopId),
    notificationsApi.getPreferences(),
  ]);

  const whatsappConnected =
    statusResult.status === 'fulfilled' && statusResult.value?.connected === true;

  let preferenceEnabled = false;
  if (preferencesResult.status === 'fulfilled') {
    const preference = preferencesResult.value.find(
      item => item.channel === 'WHATSAPP' && item.type === 'APPOINTMENT_CANCELED'
    );
    preferenceEnabled = preference?.enabled === true;
  }

  return { clientHasPhone, whatsappConnected, preferenceEnabled };
}

/** `true` quando o painel pode afirmar que o cliente será avisado. */
export function canPromiseClientNotice(state: CancellationNoticeState): boolean {
  return state.clientHasPhone && state.whatsappConnected && state.preferenceEnabled;
}
