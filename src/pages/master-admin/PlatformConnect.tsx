import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LuCheck, LuCopy, LuQrCode, LuRefreshCw, LuSmartphone, LuTrash2, LuUnplug } from 'react-icons/lu';
import { ModalShell } from '../../components/patterns/ModalShell';
import { adminWhatsappApi } from '../../infra/adminWhatsappApi';
import { useIsMobileViewport } from '../../utils/motion';

const base = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50';
export const outline = `${base} border border-border hover:bg-bg`;
const primary = `${base} bg-accent text-accent-fg hover:opacity-90`;

const STATES: Record<string, { label: string; dot: string; text: string }> = {
  open: { label: 'Conectado', dot: 'bg-success', text: 'text-success' },
  connecting: { label: 'Aguardando conexão', dot: 'bg-accent', text: 'text-accent' },
  close: { label: 'Desconectado', dot: 'bg-danger', text: 'text-danger' },
  unconfigured: { label: 'Servidor sem configuração', dot: 'bg-danger', text: 'text-danger' },
  unreachable: { label: 'Sem resposta da Evolution', dot: 'bg-danger', text: 'text-danger' },
};
type Status = Awaited<ReturnType<typeof adminWhatsappApi.platformStatus>>['data'];
type Props = {
  title: string;
  instance?: string;
  onChange: () => unknown;
  onState: (key: string, open: boolean) => void;
  onRemove?: () => Promise<unknown>;
};

export function PlatformConnect({ title, instance, onChange, onState, onRemove }: Props) {
  const mobile = useIsMobileViewport();
  const [status, setStatus] = useState<Status | null>(null);
  const [checkedAt, setCheckedAt] = useState('');
  const [sheet, setSheet] = useState(false);
  const [method, setMethod] = useState<'code' | 'qr'>(mobile ? 'code' : 'qr');
  const [phone, setPhone] = useState('');
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<'disconnect' | 'remove' | null>(null);
  const previous = useRef<string | null>(null);
  const callbacks = useRef({ onChange, onState });
  callbacks.current = { onChange, onState };

  const refresh = useCallback(async () => {
    try {
      const { data } = await adminWhatsappApi.platformStatus(instance);
      setStatus(data);
      setCheckedAt(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
      callbacks.current.onState(instance ?? 'main', data.state === 'open');
      if (data.state === 'open') {
        setQr(null);
        setCode(null);
      }
      // Atualiza o restante da página só quando a conexão muda.
      if (previous.current && (previous.current === 'open') !== (data.state === 'open')) void callbacks.current.onChange();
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

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
      setConfirming(null);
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
      setCopied(false);
      const { data } = await adminWhatsappApi.platformConnect(number, instance);
      setQr(number ? null : data.qrBase64);
      setCode(number ? data.pairingCode : null);
      if (!data.webhookRegistered) setMessage('O recebimento de mensagens não foi ativado. Confira PUBLIC_API_URL e EVOLUTION_WEBHOOK_SECRET.');
      else if (status?.state !== 'open' && !(number ? data.pairingCode : data.qrBase64)) setMessage('O código ainda não apareceu. Tente gerar novamente.');
    });

  const open = status?.state === 'open';
  const look = status ? (STATES[status.state] ?? { label: status.state, dot: 'bg-danger', text: 'text-danger' }) : null;
  const alert = message && <p role="alert" className="text-sm text-danger">{message}</p>;

  return (
    <motion.li layout initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="space-y-3 rounded-xl border border-border bg-bg/40 p-4">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="relative mt-1.5 flex h-3 w-3 shrink-0">
          {open && <span className="absolute inset-0 rounded-full bg-success opacity-60 motion-safe:animate-ping" />}
          <span className={`relative h-3 w-3 rounded-full ${look?.dot ?? 'bg-border motion-safe:animate-pulse'}`} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-text-primary">{title}</p>
          <p className="truncate text-lg font-semibold tabular-nums">{open && status?.phone ? `+${status.phone}` : 'Sem número'}</p>
          <p role="status" className={`text-xs ${look?.text ?? 'text-text-muted'}`}>{look?.label ?? 'Consultando…'}</p>
        </div>
        {checkedAt && <p className="text-xs text-text-muted">{checkedAt}</p>}
      </div>

      {open && (
        <p className={`text-xs ${status?.webhookOk === false ? 'text-danger' : 'text-text-muted'}`}>
          Recebimento de mensagens: {status?.webhookOk == null ? 'não confirmado' : status.webhookOk ? 'ativo' : 'desativado'}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {confirming ? (
          <>
            <button type="button" className={`${outline} text-danger`} disabled={busy} onClick={() => void run(() => (confirming === 'remove' ? onRemove!() : adminWhatsappApi.platformDisconnect(instance)))}>
              {confirming === 'remove' ? 'Confirmar: donos voltam ao principal' : 'Confirmar desconexão'}
            </button>
            <button type="button" className={outline} onClick={() => setConfirming(null)}>Cancelar</button>
          </>
        ) : (
          <>
            {open ? (
              <>
                <button type="button" className={outline} disabled={busy} onClick={() => void connect(false)}><LuRefreshCw aria-hidden className={busy ? 'motion-safe:animate-spin' : ''} />Reativar recebimento</button>
                <button type="button" className={outline} onClick={() => setConfirming('disconnect')}><LuUnplug aria-hidden />Desconectar</button>
              </>
            ) : (
              <button type="button" className={`${primary} flex-1`} disabled={!status || status.state === 'unconfigured'} onClick={() => setSheet(true)}><LuSmartphone aria-hidden />Conectar</button>
            )}
            {onRemove && <button type="button" className={outline} aria-label={`Remover ${title}`} onClick={() => setConfirming('remove')}><LuTrash2 aria-hidden /></button>}
          </>
        )}
      </div>
      {!sheet && alert}

      <ModalShell variant="sheet" open={sheet} onClose={() => setSheet(false)} titleId={`connect-${instance ?? 'main'}`} title={<h3 className="font-bold text-text-primary">Conectar {title.toLowerCase()}</h3>}>
        {open ? (
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="space-y-4 py-4 text-center">
            <LuCheck aria-hidden className="mx-auto h-16 w-16 text-success" />
            <p className="font-bold">Número conectado</p>
            {alert}
            <button type="button" className={primary} onClick={() => setSheet(false)}>Concluir</button>
          </motion.div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-bg p-1">
              {(['code', 'qr'] as const).map((key) => (
                <button key={key} type="button" aria-pressed={method === key} className={`${base} relative`} onClick={() => setMethod(key)}>
                  {method === key && <motion.span layoutId={`tab-${instance ?? 'main'}`} className="absolute inset-0 rounded-lg border border-border bg-surface" />}
                  <span className="relative flex items-center gap-2">{key === 'code' ? <LuSmartphone aria-hidden /> : <LuQrCode aria-hidden />}{key === 'code' ? 'Por código' : 'QR Code'}</span>
                </button>
              ))}
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-text-muted">
              <li>{method === 'code' ? 'Digite o número com DDD e gere o código.' : 'Gere o QR Code nesta tela.'}</li>
              <li>No celular, abra WhatsApp, Aparelhos conectados, Conectar aparelho.</li>
              <li>{method === 'code' ? 'Toque em “Conectar com número de telefone” e digite o código.' : 'Aponte a câmera para o QR Code.'}</li>
            </ol>
            {method === 'code' && (
              <input className="min-h-12 w-full rounded-lg border border-border bg-surface px-3 text-base" inputMode="tel" aria-label="Número com DDD" placeholder="Número com DDD" value={phone} onChange={(e) => setPhone(e.target.value)} />
            )}
            <button type="button" className={`${primary} w-full`} disabled={busy || (method === 'code' && phone.replace(/\D/g, '').length < 10)} onClick={() => void connect(method === 'code')}>
              {busy && <LuRefreshCw aria-hidden className="motion-safe:animate-spin" />}
              {busy ? 'Gerando…' : method === 'code' ? 'Gerar código' : 'Gerar QR Code'}
            </button>
            <AnimatePresence mode="wait">
              {method === 'code' && code && (
                <motion.div key={code} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-2 text-center">
                  <p className="text-4xl font-bold tracking-widest">{code}</p>
                  <button type="button" className={outline} onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true), () => setMessage('Não foi possível copiar. Digite o código.'))}>
                    {copied ? <LuCheck aria-hidden /> : <LuCopy aria-hidden />}{copied ? 'Copiado' : 'Copiar código'}
                  </button>
                </motion.div>
              )}
              {method === 'qr' && qr && (
                <motion.img key="qr" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="mx-auto aspect-square w-full max-w-64 rounded-2xl bg-white p-3" alt="QR code de conexão" src={qr.startsWith('data:') ? qr : `data:image/png;base64,${qr}`} />
              )}
            </AnimatePresence>
            {alert}
          </div>
        )}
      </ModalShell>
    </motion.li>
  );
}
