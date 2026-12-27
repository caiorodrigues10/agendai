import React, { useState } from 'react';
import { adminOutreachApi as api, type OutreachOverview } from '../../../infra/adminOutreachApi';
import { channelArg } from './channelArg';
import { isValidPhone } from './phone';
import { useCategories } from './useCategories';
import { card, input, primary, secondary, type TabProps } from './shared';

export function ConnectTab({ overview, canManage, busy, run, ask }: TabProps & { overview: OutreachOverview }) {
  const [phone, setPhone] = useState('');
  const [method, setMethod] = useState<'code' | 'qr'>('code');
  const [pairing, setPairing] = useState<{ qr: string | null; code: string | null; webhook: boolean; phone: string | null } | null>(null);
  const [lastAttemptPhone, setLastAttemptPhone] = useState<string | null>(null);
  const { instance } = overview;
  const { channel } = useCategories();

  const connect = (withCode = method === 'code') =>
    run(async () => {
      const digits = phone.replace(/\D/g, '');
      const targetPhone = withCode ? (digits.length <= 11 ? `55${digits}` : digits) : undefined;
      if (targetPhone) setLastAttemptPhone(targetPhone);
      const r = await api.provision(targetPhone, Boolean(targetPhone && lastAttemptPhone && targetPhone !== lastAttemptPhone), ...channelArg(channel));
      setPairing({ qr: r.qrBase64, code: r.pairingCode, webhook: r.webhookRegistered, phone: targetPhone ?? null });
    });

  if (!instance.configured) {
    return <div className={card}>Defina EVOLUTION_OUTREACH_INSTANCE_NAME no servidor para liberar a conexão.</div>;
  }

  if (instance.state === 'unreachable') {
    return (
      <div className={card} role="status">
        <h2 className="text-lg font-bold">Conexão não confirmada</h2>
        <p className="text-sm">O Evolution não respondeu. O WhatsApp pode continuar conectado. Aguarde a próxima verificação ou use Atualizar no topo.</p>
      </div>
    );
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
              <button type="button" className={secondary} disabled={busy} onClick={() => void run(async () => { await api.provision(undefined, false, ...channelArg(channel)); })}>Reativar o recebimento de respostas</button>
              <button type="button" className={secondary} onClick={() => ask({ title: 'Desconectar número', message: 'Os envios param até você conectar de novo.', run: async () => { await api.logout(...channelArg(channel)); setPairing(null); } })}>Desconectar</button>
            </div>
          )}
        </>
      )}
      {instance.state !== 'open' && canManage && (
        <>
          <p className="text-sm text-text-muted">Escolha como conectar o chip de divulgação.</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Forma de conexão">
            <button type="button" className={method === 'code' ? primary : secondary} disabled={busy} aria-pressed={method === 'code'} onClick={() => { setMethod('code'); setPairing(null); }}>Código por telefone</button>
            <button type="button" className={method === 'qr' ? primary : secondary} disabled={busy} aria-pressed={method === 'qr'} onClick={() => { setMethod('qr'); setPairing(null); }}>QR Code</button>
          </div>
          {method === 'code' && (
            <div className="space-y-2">
              <label htmlFor="outreach-pairing-phone" className="block text-sm font-medium">Número do chip com DDD</label>
              <div className="flex flex-wrap gap-2">
                <input id="outreach-pairing-phone" className={`${input} max-w-xs`} inputMode="tel" autoComplete="tel" placeholder="(11) 91234-5678" value={phone} disabled={busy} onChange={(e) => { setPhone(e.target.value); setPairing(null); }} />
                {phone && <button type="button" className={secondary} disabled={busy} onClick={() => { setPhone(''); setPairing(null); }}>Limpar número</button>}
              </div>
              <p className="text-xs text-text-muted">Confira o número antes de gerar. Se corrigir depois, o código antigo será descartado.</p>
              {phone.replace(/\D/g, '').length >= 10 && !isValidPhone(phone) && <p role="alert" className="text-sm text-danger">Confira o DDD e o número do celular.</p>}
            </div>
          )}
          <button type="button" className={primary} disabled={busy || (method === 'code' && !isValidPhone(phone))} onClick={() => void connect()}>{busy ? 'Gerando…' : method === 'code' ? 'Gerar código para este número' : 'Gerar QR Code'}</button>
          {pairing?.code && method === 'code' && (
            <div className="space-y-2 rounded-xl border border-border bg-surface-2 p-4">
              <p className="text-sm">Código gerado para <strong>{pairing.phone}</strong></p>
              <p className="text-3xl font-bold tracking-widest">{pairing.code}</p>
              <p className="text-xs text-text-muted">Se o número estiver errado, corrija acima e gere um novo código.</p>
            </div>
          )}
          {pairing?.qr && (
            <img className="h-64 w-64 rounded-2xl bg-white p-3" alt="QR code de conexão" src={pairing.qr.startsWith('data:') ? pairing.qr : `data:image/png;base64,${pairing.qr}`} />
          )}
          {pairing && !pairing.code && !pairing.qr && <p role="status" className="text-sm text-text-secondary">A conexão foi iniciada, mas o código ainda não apareceu. Aguarde alguns segundos e tente gerar novamente.</p>}
          {(pairing?.code || pairing?.qr) && <p className="text-sm text-text-muted">No celular: WhatsApp, Aparelhos conectados, Conectar aparelho.</p>}
        </>
      )}
    </div>
  );
}
