import React, { useState } from 'react';
import { adminOutreachApi as api, type OutreachOverview } from '../../../infra/adminOutreachApi';
import { card, input, primary, secondary, type TabProps } from './shared';

export function ConnectTab({ overview, canManage, busy, run, ask }: TabProps & { overview: OutreachOverview }) {
  const [phone, setPhone] = useState('');
  const [pairing, setPairing] = useState<{ qr: string | null; code: string | null; webhook: boolean } | null>(null);
  const { instance } = overview;

  const connect = () =>
    run(async () => {
      const r = await api.provision(phone.trim() || undefined);
      setPairing({ qr: r.qrBase64, code: r.pairingCode, webhook: r.webhookRegistered });
    });

  if (!instance.configured) {
    return <div className={card}>Defina EVOLUTION_OUTREACH_INSTANCE_NAME no servidor para liberar a conexão.</div>;
  }

  return (
    <div className={card}>
      <h2 className="text-lg font-bold">{instance.state === 'open' ? 'Número conectado' : 'Conecte o número de divulgação'}</h2>
      {pairing && !pairing.webhook && (
        <p role="alert" className="text-sm text-danger">O webhook não foi registrado, então as respostas não serão recebidas. Corrija antes de enviar.</p>
      )}
      {instance.state === 'open' && (
        <>
          <p className="text-sm text-text-muted">Instância {instance.instanceName}. Próximo passo: adicionar os contatos.</p>
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={secondary} disabled={busy} onClick={connect}>Reativar o recebimento de respostas</button>
              <button type="button" className={secondary} onClick={() => ask({ title: 'Desconectar número', message: 'Os envios param até você conectar de novo.', run: async () => { await api.logout(); setPairing(null); } })}>Desconectar</button>
            </div>
          )}
        </>
      )}
      {instance.state !== 'open' && canManage && (
        <>
          <p className="text-sm text-text-muted">Informe o número para receber um código de pareamento, ou deixe vazio para usar o QR code.</p>
          <div className="flex flex-wrap gap-2">
            <input className={`${input} max-w-xs`} inputMode="tel" aria-label="Número do chip" placeholder="5511912345678" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <button type="button" className={primary} disabled={busy} onClick={connect}>{busy ? 'Gerando…' : 'Conectar WhatsApp'}</button>
          </div>
          {pairing?.code && <p className="text-3xl font-bold tracking-widest">{pairing.code}</p>}
          {pairing?.qr && (
            <img className="h-64 w-64 rounded-2xl bg-white p-3" alt="QR code de conexão" src={pairing.qr.startsWith('data:') ? pairing.qr : `data:image/png;base64,${pairing.qr}`} />
          )}
          {(pairing?.code || pairing?.qr) && <p className="text-sm text-text-muted">No celular: WhatsApp, Aparelhos conectados, Conectar aparelho.</p>}
        </>
      )}
    </div>
  );
}
