import React, { useEffect, useState } from 'react';
import { LuMessageCircle as MessageCircle } from 'react-icons/lu';
import { ModalShell } from '../../components/patterns/ModalShell';
import { ownerBotApi } from '../../infra/ownerBotApi';

export const ANIMATIONS = `
@media (prefers-reduced-motion: no-preference) {
  .wg-item { animation: wg-in 6s ease-out infinite both; }
  .wg-item-2 { animation-delay: .9s; }
  .wg-item-3 { animation-delay: 1.8s; }
}
@keyframes wg-in { 0% { opacity: 0; transform: translateY(12px) } 10%, 75% { opacity: 1; transform: none } 85%, 100% { opacity: 0 } }
`;

const STEPS = ['Abra a aba WhatsApp', 'Toque em "Abrir WhatsApp e ativar"', 'Aperte enviar e pronto'];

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
  }, [barbershopId, key]);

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

  if (!pending) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(key, '1');
    } catch {
      /* sem armazenamento, o guia volta na próxima visita */
    }
    setDismissed(true);
  };
  const button =
    'flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 font-bold text-accent-fg hover:bg-accent-hover';

  if (dismissed) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-accent/40 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-semibold text-text-primary">Falta conectar seu WhatsApp.</p>
        <button type="button" onClick={onConfigure} className={button}>
          Conectar agora
        </button>
      </div>
    );
  }

  return (
    <ModalShell open title="Agora conecte seu WhatsApp" titleId="whatsapp-guide-title" onClose={dismiss}>
      <style>{ANIMATIONS}</style>
      <p className="mb-4 text-sm text-text-secondary">
        Veja sua agenda e marque horários conversando com o seu salão.
      </p>
      <div className="mx-auto mb-5 w-full max-w-[16rem] rounded-[2rem] border-4 border-border-strong bg-bg p-3">
        <ol className="flex min-h-[12rem] flex-col justify-center gap-3">
          {STEPS.map((step, index) => (
            <li
              key={step}
              className={`wg-item wg-item-${index + 1} flex items-center gap-2 rounded-2xl bg-surface p-3 text-sm font-bold text-text-primary`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-fg">
                {index + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </div>
      <p className="mb-4 rounded-xl border border-border bg-surface p-3 text-sm text-text-secondary">
        <strong className="text-text-primary">Quer o bot no seu próprio número?</strong> Na aba WhatsApp, conecte o
        número do salão, cadastre o número do dono e mais um (que só vê a agenda) e toque em "Ligar bot". Depois,
        mande "menu" desses números para o salão.
      </p>
      <button type="button" onClick={onConfigure} className={`${button} w-full`}>
        <MessageCircle size={20} /> Configurar WhatsApp
      </button>
      <button type="button" onClick={dismiss} className="mt-2 w-full py-2 text-sm font-semibold text-text-muted">
        Agora não
      </button>
    </ModalShell>
  );
};
