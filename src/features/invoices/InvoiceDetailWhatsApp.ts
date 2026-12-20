import { useEffect, useState } from 'react';
import { barbershopApi } from '../../infra/barbershopApi';

/**
 * Status do WhatsApp do salão p/ habilitar o reenvio com explicação.
 * setState só em callback assíncrono: se o escopo mudar, o valor derivado
 * volta a `null` (= ainda verificando) sozinho.
 */
export const useInvoiceDetailWhatsApp = (
  invoiceId: string | null,
  issued: boolean,
  barbershopId: string | null | undefined
): boolean | null => {
  const [whatsapp, setWhatsapp] = useState<{ scope: string; connected: boolean | null }>({
    scope: '',
    connected: null,
  });
  const whatsappScope = `${invoiceId ?? '-'}:${issued ? 'issued' : 'other'}:${barbershopId ?? '-'}`;

  useEffect(() => {
    if (!invoiceId || !issued || !barbershopId) return;
    let alive = true;
    barbershopApi
      .getWhatsAppStatus(barbershopId)
      .then(res => {
        if (alive) setWhatsapp({ scope: whatsappScope, connected: res?.connected === true });
      })
      .catch(() => {
        if (alive) setWhatsapp({ scope: whatsappScope, connected: false });
      });
    return () => {
      alive = false;
    };
  }, [invoiceId, issued, barbershopId, whatsappScope]);

  return whatsapp.scope === whatsappScope ? whatsapp.connected : null;
};
