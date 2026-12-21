import React, { useEffect, useState } from 'react';
import { ownerBotApi, type OwnerBotLinkCode } from '../../infra/ownerBotApi';

/** "5511999998888" → "+55 11 99999-8888" */
const formatBotPhone = (digits: string) => {
  const match = digits.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return match ? `+55 ${match[1]} ${match[2]}-${match[3]}` : `+${digits}`;
};

const CopyButton: React.FC<{ value: string }> = ({ value }) => {
  const [copied, setCopied] = useState(false);
  useEffect(() => setCopied(false), [value]);
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard?.writeText(value).then(() => setCopied(true), () => undefined)}
      className="rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-accent"
    >
      {copied ? 'Copiado ✓' : 'Copiar'}
    </button>
  );
};

export const ManualActivation: React.FC<{ barbershopId: string; botPhone: string }> = ({
  barbershopId,
  botPhone,
}) => {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState<OwnerBotLinkCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!link) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [link]);

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await ownerBotApi.createLinkCode(barbershopId);
      setNow(Date.now());
      setLink(next);
    } catch {
      setError('Não foi possível gerar o código. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  const left = link ? Math.max(0, Math.floor((new Date(link.expiresAt).getTime() - now) / 1000)) : 0;
  const message = link ? `VINCULAR ${link.code}` : '';
  const step = (number: number, title: string, children: React.ReactNode) => (
    <li className="flex gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/15 text-sm font-black text-accent">
        {number}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-text-primary">{title}</p>
        {children}
      </div>
    </li>
  );

  return (
    <div className="mt-4 border-t border-border pt-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="w-full py-2 text-sm font-bold text-accent"
      >
        {open ? 'Fechar o passo a passo manual' : 'Prefiro fazer manualmente'}
      </button>
      {open && (
        <ol className="mt-3 space-y-5">
          {step(1, 'Gere o seu código', (
            <>
              <p className="mb-2 text-sm text-text-secondary">Ele vale por 10 minutos e só funciona uma vez.</p>
              {link && left > 0 && (
                <div className="mb-2 rounded-xl border border-accent/40 bg-surface p-3 text-center">
                  <p className="font-mono text-3xl font-black tracking-widest text-text-primary" data-testid="manual-code">
                    {link.code}
                  </p>
                  <p className="text-xs text-text-muted">
                    Expira em {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
                  </p>
                </div>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void generate()}
                className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-accent-fg disabled:opacity-60"
              >
                {busy ? 'Gerando...' : link ? 'Gerar novo código' : 'Gerar código'}
              </button>
              {error && <p className="mt-2 text-sm text-danger" role="alert">{error}</p>}
            </>
          ))}
          {step(2, 'No celular do salão, abra o WhatsApp', (
            <p className="text-sm text-text-secondary">Use o mesmo número cadastrado no salão. Outro número é recusado.</p>
          ))}
          {step(3, 'Abra uma conversa com o robô', (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-bold text-text-primary">{formatBotPhone(botPhone)}</span>
              <CopyButton value={`+${botPhone}`} />
              <p className="w-full text-sm text-text-secondary">Salve como contato ou cole o número em "Nova conversa".</p>
            </div>
          ))}
          {step(4, 'Envie esta mensagem', (
            link && left > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-2xl rounded-br-sm bg-accent/15 px-3 py-2 font-mono text-sm font-bold text-accent">{message}</span>
                <CopyButton value={message} />
              </div>
            ) : (
              <p className="text-sm text-text-secondary">Gere o código no passo 1 para ver a mensagem.</p>
            )
          ))}
          {step(5, 'Pronto!', (
            <p className="text-sm text-text-secondary">
              O robô confirma, e esta tela muda para "Assistente ativo". Envie "ajuda" quando precisar. Se tocar no botão verde depois, um novo código substitui este.
            </p>
          ))}
        </ol>
      )}
    </div>
  );
};
