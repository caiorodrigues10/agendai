import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type OutreachSettings } from '../../../infra/adminOutreachApi';
import { READY_MESSAGE } from './readyMessage';
import { card } from './shared';

const FOLLOW_UP = 'Que bom! 😊 Olha mais um pouco do AgendaJá. O primeiro mês é grátis, depois é só R$ 15 por mês:\nhttps://agendaja.dev.br/';
const bubble = 'whitespace-pre-wrap break-words rounded-2xl bg-surface-2 p-3 text-sm';

/** O que o bot envia hoje, conforme o que está salvo no painel. */
export function ReadyKit() {
  const [data, setData] = useState<{ settings: OutreachSettings; art: string | null } | null>(null);

  useEffect(() => {
    const load = () => {
      void Promise.all([api.settings(), api.defaultImage()])
        .then(([settings, r]) => setData({ settings, art: r.image && `data:image/png;base64,${r.image}` }))
        .catch(() => setData(null));
    };
    load();
    window.addEventListener('outreach-settings-saved', load);
    return () => window.removeEventListener('outreach-settings-saved', load);
  }, []);

  if (!data) return null;
  const { settings: s, art } = data;
  const override = s.overrideCampaigns && Boolean(s.firstMessage);
  const photo = s.firstImage ?? art;

  return (
    <section className={card}>
      <h2 className="text-lg font-bold">O que o bot envia</h2>
      <h3 className="text-sm font-bold">Primeira mensagem</h3>
      {photo && <img src={photo} alt="Primeira foto" className="h-48 self-start rounded-xl border border-border" />}
      <p className={bubble}>{override ? s.firstMessage : READY_MESSAGE}</p>
      {!override && <p className="text-xs text-text-muted">Este é o texto pronto. Campanhas com texto próprio enviam o delas.</p>}
      <h3 className="text-sm font-bold">Para quem demonstrar interesse, uma única vez</h3>
      <p className={bubble}>{s.followUpMessage || FOLLOW_UP}</p>
      <div className="flex flex-wrap gap-3">
        {s.extraImages.map((src, i) => <img key={i} src={src} alt="Foto extra" className="h-32 rounded-xl border border-border" />)}
      </div>
    </section>
  );
}
