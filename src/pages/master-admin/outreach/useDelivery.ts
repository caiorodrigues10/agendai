import { useEffect, useRef, useState } from 'react';
import { adminOutreachApi as api, type DeliveryStatus } from '../../../infra/adminOutreachApi';

export interface Notice { tone: 'wait' | 'ok' | 'warn' | 'bad'; text: string }

const FINAL: Partial<Record<DeliveryStatus, Notice>> = {
  DELIVERED: { tone: 'ok', text: 'Chegou no celular.' },
  READ: { tone: 'ok', text: 'Chegou e foi lida.' },
  ERROR: { tone: 'bad', text: 'Não chegou: o WhatsApp recusou a mensagem.' },
};

/** Consulta a entrega a cada 3 s, por até 1 minuto. */
export function useDelivery() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const run = useRef(0);
  useEffect(() => () => { run.current += 1; }, []);

  const follow = async (id: string, category: string) => {
    const current = (run.current += 1);
    let last: DeliveryStatus = 'PENDING';
    setNotice({ tone: 'wait', text: 'Enviando. Aguardando a confirmação do WhatsApp…' });
    for (let i = 0; i < 20; i += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 3_000));
      if (run.current !== current) return;
      last = await api.delivery(id, category).then((r) => r.status).catch(() => last);
      if (run.current !== current) return;
      const done = FINAL[last];
      if (done) return setNotice(done);
      if (last === 'SENT') setNotice({ tone: 'wait', text: 'Saiu do seu número. Aguardando chegar no celular…' });
    }
    setNotice({ tone: 'warn', text: last === 'SENT'
      ? 'Saiu do seu número, mas ainda não chegou. O celular pode estar desligado ou sem internet.'
      : 'Sem confirmação. Confira no WhatsApp antes de enviar de novo.' });
  };
  const fail = (text: string) => { run.current += 1; setNotice({ tone: 'bad', text }); };
  return { notice, follow, fail };
}
