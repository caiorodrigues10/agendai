import React, { useState } from 'react';
import { adminWhatsappApi } from '../../infra/adminWhatsappApi';

const button = 'min-h-11 rounded-lg border border-border px-4 text-sm disabled:opacity-50';

export function PlatformConnect({ connected, onChange }: { connected: boolean; onChange: () => unknown }) {
  const [qr, setQr] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível concluir');
    } finally {
      setBusy(false);
    }
  };

  const connect = () =>
    run(async () => {
      const { data } = await adminWhatsappApi.platformConnect();
      setQr(data.qrBase64);
      if (!data.webhookRegistered) setMessage('O recebimento de mensagens não foi ativado. Confira PUBLIC_API_URL e EVOLUTION_WEBHOOK_SECRET.');
      else if (!data.qrBase64) setMessage('O QR Code ainda não apareceu. Tente gerar novamente.');
    });

  const disconnect = () =>
    run(async () => {
      await adminWhatsappApi.platformDisconnect();
      setConfirming(false);
      setQr(null);
      await onChange();
    });

  return (
    <div className="mt-3 space-y-2">
      {connected ? (
        <button type="button" className={button} disabled={busy} onClick={() => (confirming ? void disconnect() : setConfirming(true))}>
          {confirming ? 'Confirmar: o assistente vai parar' : 'Desconectar número'}
        </button>
      ) : (
        <>
          <button type="button" className={button} disabled={busy} onClick={() => void connect()}>
            {busy ? 'Gerando…' : 'Conectar por QR Code'}
          </button>
          {qr && (
            <>
              <img className="h-64 w-64 rounded-2xl bg-white p-3" alt="QR code de conexão" src={qr.startsWith('data:') ? qr : `data:image/png;base64,${qr}`} />
              <p className="text-xs text-text-muted">No celular: WhatsApp, Aparelhos conectados, Conectar aparelho. Depois atualize o diagnóstico.</p>
            </>
          )}
        </>
      )}
      {message && <p role="alert" className="text-sm text-danger">{message}</p>}
    </div>
  );
}
