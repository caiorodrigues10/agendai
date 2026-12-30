import React, { useCallback, useEffect, useRef, useState } from 'react';
import { adminWhatsappApi } from '../../infra/adminWhatsappApi';

const button = 'min-h-11 rounded-lg border border-border px-4 text-sm disabled:opacity-50';
const LABELS: Record<string, string> = {
  open: 'Conectado',
  connecting: 'Aguardando conexão',
  close: 'Desconectado',
  unconfigured: 'Servidor sem configuração',
  unreachable: 'Sem resposta da Evolution',
};
type Status = Awaited<ReturnType<typeof adminWhatsappApi.platformStatus>>['data'];

export function PlatformConnect({ instance, onChange }: { instance?: string; onChange: () => unknown }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [checkedAt, setCheckedAt] = useState('');
  const [phone, setPhone] = useState('');
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const previous = useRef<string | null>(null);
  const changed = useRef(onChange);
  changed.current = onChange;

  const refresh = useCallback(async () => {
    try {
      const { data } = await adminWhatsappApi.platformStatus(instance);
      setStatus(data);
      setCheckedAt(new Date().toLocaleTimeString('pt-BR'));
      if (data.state === 'open') {
        setQr(null);
        setCode(null);
      }
      // Atualiza o restante da página só quando a conexão muda.
      if (previous.current && (previous.current === 'open') !== (data.state === 'open')) void changed.current();
      previous.current = data.state;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível consultar o número');
    }
  }, [instance]);

  const waiting = Boolean(qr || code);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), waiting ? 4_000 : 30_000);
    return () => clearInterval(timer);
  }, [refresh, waiting]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível concluir');
    } finally {
      setBusy(false);
    }
  };

  const connect = (withPhone: boolean) =>
    run(async () => {
      const digits = phone.replace(/\D/g, '');
      const number = withPhone ? (digits.length <= 11 ? `55${digits}` : digits) : undefined;
      setQr(null);
      setCode(null);
      const { data } = await adminWhatsappApi.platformConnect(number, instance);
      setQr(number ? null : data.qrBase64);
      setCode(number ? data.pairingCode : null);
      if (!data.webhookRegistered) setMessage('O recebimento de mensagens não foi ativado. Confira PUBLIC_API_URL e EVOLUTION_WEBHOOK_SECRET.');
      else if (status?.state !== 'open' && !(number ? data.pairingCode : data.qrBase64)) setMessage('O código ainda não apareceu. Tente gerar novamente.');
    });

  if (!status) return <p role="status" className="mt-3 text-sm text-text-muted">{message || 'Consultando o número…'}</p>;
  const open = status.state === 'open';

  return (
    <div className="mt-3 space-y-2 border-t border-border pt-3">
      <p role="status" className={`text-sm font-bold ${open ? 'text-success' : 'text-danger'}`}>
        {LABELS[status.state] ?? status.state}
        {open && status.phone ? ` · +${status.phone}` : ''}
      </p>
      <p className="text-xs text-text-muted">Verificado às {checkedAt}</p>
      {open && (
        <>
          <p className={`text-xs ${status.webhookOk === false ? 'text-danger' : 'text-text-muted'}`}>
            Recebimento de mensagens: {status.webhookOk === null ? 'não confirmado' : status.webhookOk ? 'ativo' : 'desativado'}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={busy} onClick={() => void connect(false)}>Reativar recebimento</button>
            <button type="button" className={button} disabled={busy} onClick={() => (confirming ? void run(async () => { await adminWhatsappApi.platformDisconnect(instance); setConfirming(false); }) : setConfirming(true))}>
              {confirming ? 'Confirmar: o assistente vai parar' : 'Desconectar número'}
            </button>
            {confirming && <button type="button" className={button} onClick={() => setConfirming(false)}>Cancelar</button>}
          </div>
        </>
      )}
      {!open && status.state !== 'unconfigured' && (
        <>
          <input className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm" inputMode="tel" aria-label="Número do gestor com DDD" placeholder="Número com DDD, para conectar por código" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={busy || phone.replace(/\D/g, '').length < 10} onClick={() => void connect(true)}>Gerar código</button>
            <button type="button" className={button} disabled={busy} onClick={() => void connect(false)}>{busy ? 'Gerando…' : 'Gerar QR Code'}</button>
          </div>
          {code && <p className="text-3xl font-bold tracking-widest">{code}</p>}
          {qr && <img className="h-64 w-64 rounded-2xl bg-white p-3" alt="QR code de conexão" src={qr.startsWith('data:') ? qr : `data:image/png;base64,${qr}`} />}
          {(qr || code) && <p className="text-xs text-text-muted">No celular: WhatsApp, Aparelhos conectados, Conectar aparelho.</p>}
        </>
      )}
      {message && <p role="alert" className="text-sm text-danger">{message}</p>}
    </div>
  );
}
