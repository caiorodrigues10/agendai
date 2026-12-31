import React, { useEffect, useState } from 'react';
import { ownerBotApi } from '../../infra/ownerBotApi';

const readDismissed = (key: string) => {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};

export const WhatsAppSetupGuide: React.FC<{ barbershopId: string; onConfigure: () => void; hideNews?: boolean }> = ({
  barbershopId,
  onConfigure,
  hideNews = false,
}) => {
  const key = `whatsapp-guide-dismissed:${barbershopId}`;
  const [pending, setPending] = useState(false);
  const newsKey = `salon-bot-news:${barbershopId}`;
  const [news, setNews] = useState(false);
  const [dismissed, setDismissed] = useState(() => readDismissed(key));

  useEffect(() => {
    let alive = true;
    setPending(false);
    setNews(false);
    if (readDismissed(key) && (hideNews || readDismissed(newsKey))) return;
    setDismissed(readDismissed(key));
    Promise.resolve()
      .then(() => ownerBotApi.getStatus(barbershopId))
      .then(status => {
        if (!alive) return;
        setPending(Boolean(status?.botPhone) && !status.linked);
        setNews(Boolean(status?.linked) && !readDismissed(newsKey));
      })
      // Sem status (assistente desligado ou sem rede) não há o que guiar.
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [barbershopId, key, newsKey, hideNews]);

  if (news && !hideNews) {
    const close = () => {
      try {
        localStorage.setItem(newsKey, '1');
      } catch {
        /* sem armazenamento, o aviso volta na próxima visita */
      }
      setNews(false);
    };
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-accent/40 bg-surface p-4">
        <p className="text-sm text-text-primary">
          <strong>Novo: bot no número do seu salão.</strong> Ligue na aba WhatsApp e mande "menu", até pelo
          próprio número conectado.
        </p>
        <div className="flex gap-3">
          <button type="button" onClick={onConfigure} className="rounded-xl bg-accent px-4 py-2 font-bold text-accent-fg">
            Ver como funciona
          </button>
          <button type="button" onClick={close} className="text-sm font-semibold text-text-muted">
            Entendi
          </button>
        </div>
      </div>
    );
  }

  if (!pending || dismissed) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(key, '1');
    } catch {
      /* sem armazenamento, o guia volta na próxima visita */
    }
    setDismissed(true);
  };
  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <h3 className="font-bold text-text-primary">Assistente Agenda Já</h3>
      <p className="mt-1 text-sm text-text-secondary">Consulte e organize sua agenda pelo WhatsApp.</p>
      <div className="mt-2 flex flex-wrap gap-3">
        <button type="button" onClick={onConfigure} className="min-h-11 font-bold text-accent">
          Configurar WhatsApp
        </button>
        <button type="button" onClick={dismiss} className="min-h-11 px-2 text-sm text-text-secondary">
          Agora não
        </button>
      </div>
    </section>
  );
};
