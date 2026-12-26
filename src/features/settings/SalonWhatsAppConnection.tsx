import React, { useCallback, useEffect, useRef, useState } from 'react';
import { barbershopApi, ShopWhatsAppStatus } from '../../infra/barbershopApi';
import { ApiError } from '../../infra/apiClient';
import { maskPhone, normalizePhoneBR } from '../../utils/documentUtils';
import { registeredPhone } from '../../utils/phoneDisplay';
import { getErrorMessage } from '../../utils/errorMessage';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { ModalShell } from '../../components/patterns/ModalShell';
import { Button } from '../../components/ui/Button';
import {
  LuLoaderCircle as Loader2,
  LuQrCode as QrCode,
  LuCopy as Copy,
  LuKeyRound as KeyRound,
  LuUnplug as Unplug,
} from 'react-icons/lu';

const WA_POLL_MS = 2000;
const WA_POLL_TIMEOUT_MS = 90_000;
const QR_REFRESH_MS = 20_000;
const QR_MAX_REFRESHES = 9;
const WA_CHANGED = 'salon-whatsapp-changed';

function platformWhatsAppUnavailable(err: unknown): boolean {
  return (
    err instanceof ApiError &&
    (err.statusCode === 503 || err.code === 'EVOLUTION_NOT_CONFIGURED')
  );
}

export const SalonWhatsAppConnection: React.FC<{
  barbershopId: string;
  whatsapp: string;
  /** Versão dentro de outro cartão: sem título nem bloco recolhível, abre no QR Code. */
  embedded?: boolean;
  onConnectedChange?: (connected: boolean) => void;
}> = ({ barbershopId, whatsapp, embedded = false, onConnectedChange }) => {
  const [data, setData] = useState<ShopWhatsAppStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [method, setMethod] = useState<'qr' | 'pairing_code'>(embedded ? 'qr' : 'pairing_code');
  const [phoneDraft, setPhoneNumber] = useState<string>();
  const phoneNumber = phoneDraft ?? registeredPhone(whatsapp);
  const [pairingPhone, setPairingPhone] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showDisconnectModal, setShowDisconnectModal] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingCredentialsRef = useRef<{
    pairingCode: string | null;
    qrcodeBase64: string | null;
    method: ShopWhatsAppStatus['method'];
  }>({ pairingCode: null, qrcodeBase64: null, method: null });

  const stopPoll = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const applyStatus = useCallback(
    (next: ShopWhatsAppStatus, source: 'poll' | 'action' = 'action') => {
      if (next.connected) {
        pendingCredentialsRef.current = { pairingCode: null, qrcodeBase64: null, method: null };
      } else if (source === 'action' && (next.pairingCode || next.qrcodeBase64)) {
        pendingCredentialsRef.current = {
          pairingCode: next.pairingCode,
          qrcodeBase64: next.qrcodeBase64,
          method: next.method,
        };
      }

      setData(prev => {
        if (next.connected) return next;
        const held = pendingCredentialsRef.current;
        if (source !== 'poll') return next;
        return {
          ...next,
          qrcodeBase64: next.qrcodeBase64 ?? prev?.qrcodeBase64 ?? held.qrcodeBase64,
          pairingCode: next.pairingCode ?? prev?.pairingCode ?? held.pairingCode,
          method: next.method ?? prev?.method ?? held.method,
        };
      });
      if (next.connected) stopPoll();
    },
    [stopPoll]
  );

  const loadStatus = useCallback(async () => {
    try {
      const next = await barbershopApi.getWhatsAppStatus(barbershopId);
      applyStatus(next, 'poll');
      setError(null);
      return next;
    } catch (err) {
      setError(
        platformWhatsAppUnavailable(err)
          ? 'WhatsApp da plataforma indisponível.'
          : getErrorMessage(err, 'Não foi possível consultar o WhatsApp do estabelecimento.')
      );
      return null;
    }
  }, [barbershopId, applyStatus]);

  const startPoll = useCallback(() => {
    stopPoll();
    const deadline = Date.now() + WA_POLL_TIMEOUT_MS;
    pollRef.current = setInterval(() => {
      if (Date.now() > deadline) {
        stopPoll();
        return;
      }
      void loadStatus();
    }, WA_POLL_MS);
  }, [loadStatus, stopPoll]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const next = await loadStatus();
      if (!cancelled && next && !next.connected && next.status === 'connecting') {
        startPoll();
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
      stopPoll();
    };
  }, [loadStatus, startPoll, stopPoll]);

  useEffect(() => {
    if (data?.connected) {
      void barbershopApi.updateOnboardingStep(barbershopId, 'WHATSAPP').catch(() => undefined);
    }
  }, [barbershopId, data?.connected]);

  // A tela tem dois blocos de conexão: quando um muda, o outro consulta de novo.
  const connected = data?.connected;
  const lastConnected = useRef<boolean | null>(null);
  useEffect(() => {
    if (connected === undefined) return;
    onConnectedChange?.(connected);
    const changed = lastConnected.current !== null && lastConnected.current !== connected;
    lastConnected.current = connected;
    if (changed) window.dispatchEvent(new Event(WA_CHANGED));
  }, [connected, onConnectedChange]);

  useEffect(() => {
    const reload = () => void loadStatus();
    window.addEventListener(WA_CHANGED, reload);
    return () => window.removeEventListener(WA_CHANGED, reload);
  }, [loadStatus]);

  const handleConnect = async (selectedMethod: 'qr' | 'pairing_code' = method) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    pendingCredentialsRef.current = { pairingCode: null, qrcodeBase64: null, method: selectedMethod };
    setData(prev => (prev ? { ...prev, qrcodeBase64: null, pairingCode: null, method: selectedMethod } : prev));
    try {
      if (selectedMethod === 'pairing_code' && !registeredPhone(phoneNumber)) {
        setError('Informe o número do WhatsApp com DDD para conectar.');
        return;
      }
      const next = await barbershopApi.connectWhatsApp(
        barbershopId,
        selectedMethod === 'qr'
          ? { method: 'qr' }
          : { method: 'pairing_code', phoneNumber: normalizePhoneBR(phoneNumber) }
      );
      setPairingPhone(selectedMethod === 'pairing_code' && next.pairingCode ? maskPhone(phoneNumber) : null);
      applyStatus(next, 'action');
      if (!next.connected) startPoll();
    } catch (err) {
      setError(
        platformWhatsAppUnavailable(err)
          ? 'WhatsApp da plataforma indisponível.'
          : getErrorMessage(err, 'Não foi possível conectar o WhatsApp.')
      );
    } finally {
      setBusy(false);
    }
  };

  // O WhatsApp troca o QR em menos de um minuto: busca o atual enquanto ele está na tela.
  const showingQr = method === 'qr' && Boolean(data?.qrcodeBase64) && !data?.connected;
  useEffect(() => {
    if (!showingQr) return;
    let refreshes = 0;
    let running = false;
    let cancelled = false;
    const timer = setInterval(async () => {
      if (running) return;
      if (refreshes >= QR_MAX_REFRESHES) {
        // Depois de uns 3 minutos, tira o QR vencido e deixa o botão de gerar outro.
        stopPoll();
        pendingCredentialsRef.current = { pairingCode: null, qrcodeBase64: null, method: null };
        setData(prev => (prev ? { ...prev, qrcodeBase64: null } : prev));
        return;
      }
      refreshes += 1;
      running = true;
      try {
        const next = await barbershopApi.connectWhatsApp(barbershopId, { method: 'qr' });
        if (!cancelled) {
          applyStatus(next, 'action');
          if (!next.connected) startPoll();
        }
      } catch {
        // Mantém o QR atual e tenta de novo na próxima volta.
      } finally {
        running = false;
      }
    }, QR_REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [showingQr, barbershopId, applyStatus, startPoll, stopPoll]);

  const handleDisconnect = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await Promise.race([
        barbershopApi.disconnectWhatsApp(barbershopId),
        new Promise<never>((_, reject) => {
          window.setTimeout(
            () => reject(new Error('Tempo esgotado ao desconectar. Tente novamente.')),
            20_000
          );
        }),
      ]);
      stopPoll();
      pendingCredentialsRef.current = { pairingCode: null, qrcodeBase64: null, method: null };
      applyStatus(next, 'action');
      setShowDisconnectModal(false);
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível desconectar o WhatsApp.'));
    } finally {
      setBusy(false);
    }
  };

  const qr = data?.qrcodeBase64;
  const pairingCode = data?.pairingCode;
  const platformDown = error === 'WhatsApp da plataforma indisponível.';

  const editPhone = (value: string) => {
    setPhoneNumber(maskPhone(value));
    setPairingPhone(null);
    setError(null);
    stopPoll();
    pendingCredentialsRef.current = { pairingCode: null, qrcodeBase64: null, method: null };
    setData(prev => prev ? { ...prev, pairingCode: null, qrcodeBase64: null } : prev);
  };

  const chooseMethod = (nextMethod: 'qr' | 'pairing_code') => {
    if (busy || method === nextMethod) return;
    stopPoll();
    pendingCredentialsRef.current = { pairingCode: null, qrcodeBase64: null, method: null };
    setData(prev => prev ? { ...prev, pairingCode: null, qrcodeBase64: null } : prev);
    setPairingPhone(null);
    setError(null);
    setMethod(nextMethod);
  };

  const content = (
    <>
      {loading ? (
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Loader2 size={16} className="animate-spin" /> Consultando sessão...
        </div>
      ) : platformDown ? null : connected ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wide bg-success/10 text-success">
            Conectado
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setError(null);
              setShowDisconnectModal(true);
            }}
            className="px-4 py-3 text-sm font-bold rounded-xl border border-danger/30 text-danger bg-danger/10 hover:bg-danger/20 disabled:opacity-50 flex items-center gap-2"
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Unplug size={16} />}
            Desconectar
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-bg p-1">
            <button type="button" disabled={busy} onClick={() => chooseMethod('pairing_code')} className={`rounded-lg px-3 py-3 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 ${method === 'pairing_code' ? 'bg-accent text-accent-fg' : 'text-text-secondary'}`}><KeyRound size={17} /> Código</button>
            <button type="button" disabled={busy} onClick={() => chooseMethod('qr')} className={`rounded-lg px-3 py-3 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 ${method === 'qr' ? 'bg-accent text-accent-fg' : 'text-text-secondary'}`}><QrCode size={17} /> QR Code</button>
          </div>
          {method === 'pairing_code' && (
            <div className="space-y-3">
              <Field label="Número do WhatsApp que será conectado" hint="Usado para conectar o WhatsApp. Você pode editar o número antes de gerar o código.">
                <input id={embedded ? 'bot-pairing-phone' : 'whatsapp-pairing-phone'} type="tel" inputMode="tel" autoComplete="tel" value={phoneNumber} disabled={busy} onChange={e => editPhone(e.target.value)} placeholder="(11) 99999-9999" className={FIELD_CONTROL} />
              </Field>
              {phoneNumber && (
                <button type="button" disabled={busy} onClick={() => editPhone('')} className="text-sm font-semibold text-text-secondary underline underline-offset-4 hover:text-text-primary disabled:opacity-50">
                  Limpar número e digitar novamente
                </button>
              )}
            </div>
          )}
          {qr && method === 'qr' && (
            <div className="flex flex-col items-center gap-2">
              <img
                src={qr}
                alt="QR Code para conectar o WhatsApp"
                className="w-56 h-56 rounded-xl border border-border bg-white p-3"
              />
              <p className="text-sm text-text-secondary text-center">
                Abra o WhatsApp no celular → Aparelhos conectados → Conectar um aparelho.
              </p>
            </div>
          )}
          {pairingCode && method === 'pairing_code' && (
            <div className="rounded-xl bg-bg border border-accent/40 p-5 text-center space-y-3">
              {pairingPhone && <p className="text-sm text-text-primary">Código gerado para <strong>{pairingPhone}</strong></p>}
              <p className="text-sm font-semibold text-text-secondary">Digite este código no WhatsApp</p>
              <p className="text-3xl sm:text-4xl tracking-[0.28em] font-black text-accent break-all">{pairingCode}</p>
              <button type="button" onClick={() => { void navigator.clipboard?.writeText(pairingCode).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="mx-auto px-4 py-2.5 rounded-lg border border-accent/40 text-accent font-bold flex items-center gap-2"><Copy size={16} /> {copied ? 'Código copiado' : 'Copiar código'}</button>
              <p className="text-xs text-text-muted">WhatsApp → Aparelhos conectados → Conectar um aparelho → Conectar com número de telefone.</p>
              <p className="text-xs text-text-secondary">O código permanece visível até o WhatsApp conectar. Não saia desta tela.</p>
            </div>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleConnect(method)}
            className="w-full py-3.5 bg-accent hover:bg-accent-hover text-accent-fg font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-accent/20 disabled:opacity-50 text-base"
          >
            {busy ? <Loader2 size={20} className="animate-spin" /> : method === 'qr' ? <QrCode size={20} /> : <KeyRound size={20} />}
            {busy
              ? method === 'pairing_code'
                ? 'Gerando código (até ~30s)...'
                : 'Gerando QR...'
              : method === 'qr'
                ? (qr ? 'Gerar QR novamente' : 'Conectar com QR Code')
                : (pairingCode ? 'Gerar novo código' : 'Gerar código para este número')}
          </button>
        </div>
      )}

      {error && (
        <p className="mt-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </>
  );

  return (
    <div className={embedded ? '' : 'bg-surface border border-border rounded-xl p-5'}>
      {embedded ? content : (
        <>
          <h3 className="text-lg font-bold text-text-primary mb-1">Conexão do WhatsApp</h3>
          <p className="mb-4 text-sm text-text-secondary">
            Conecte o número que envia mensagens de fila, agenda e divulgação. Se corrigir o número, gere um novo código para ele.
          </p>
          {content}
        </>
      )}

      <ModalShell
        open={showDisconnectModal}
        title="Desconectar WhatsApp?"
        titleId={embedded ? 'bot-disconnect-title' : 'disconnect-whatsapp-title'}
        role="alertdialog"
        loading={busy}
        onClose={() => setShowDisconnectModal(false)}
        body={
          <>
            <p className="text-sm text-text-secondary">
              Fila, agenda, lembretes e campanhas deixarão de enviar mensagens até uma nova
              conexão.
            </p>
            {error && (
              <p className="mt-3 text-sm text-danger" role="alert">
                {error}
              </p>
            )}
          </>
        }
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setShowDisconnectModal(false)}
              className="ml-auto"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={busy}
              onClick={() => void handleDisconnect()}
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : null}
              Desconectar
            </Button>
          </>
        }
      />
    </div>
  );
};
