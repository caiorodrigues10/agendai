import React, { useEffect, useState } from 'react';
import { ownerBotApi, type OwnerBotStatus } from '../../infra/ownerBotApi';
import { ManualActivation } from './ManualActivation';
import { LuMessageCircle as MessageCircle } from 'react-icons/lu';

export const AssistantConnectPanel: React.FC<{
  status: OwnerBotStatus | null;
  barbershopId: string;
  onRefresh: () => void;
  onChangePhone?: () => void;
}> = ({ status, barbershopId, onRefresh, onChangePhone }) => {
  const waiting = Boolean(status) && !status?.linked;

  useEffect(() => {
    if (!waiting) return;
    const check = () => {
      if (document.visibilityState === 'visible') onRefresh();
    };
    document.addEventListener('visibilitychange', check);
    return () => {
      document.removeEventListener('visibilitychange', check);
    };
  }, [waiting, onRefresh]);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const linked = Boolean(status?.linked);
  const phone = linked ? status?.phoneMasked : status?.shopPhoneMasked;
  // A aba é aberta já no clique para o navegador não bloquear como pop-up.
  const activate = async () => {
    setOpening(true);
    setError(null);
    const tab = window.open('', '_blank');
    try {
      const { code } = await ownerBotApi.createLinkCode(barbershopId);
      const url = `https://wa.me/${status?.botPhone}?text=${encodeURIComponent(`VINCULAR ${code}`)}`;
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch {
      tab?.close();
      setError('Não foi possível gerar o código. Tente de novo.');
    } finally {
      setOpening(false);
    }
  };
  const buttonClass =
    'mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-base font-bold text-accent-fg shadow-lg shadow-accent/20 transition hover:bg-accent-hover active:scale-[0.98] disabled:opacity-60';

  return (
    <div className="rounded-2xl border border-accent/40 bg-bg p-5 mb-4" data-testid="owner-bot-connect">
      <p className="font-bold text-text-primary">
        {linked ? 'Assistente ativo' : 'Falta ativar'}
      </p>
      <p className="mt-2 text-sm text-text-secondary">
        {linked ? `Envie “menu” pelo WhatsApp ${phone ?? ''} para consultar a agenda.` :
          phone ? 'Abra a conversa com o Agenda Já e envie a mensagem pronta para ativar o assistente.' :
          'Cadastre o telefone do salão antes de ativar o assistente.'}
      </p>
      {!linked && !phone && onChangePhone && (
        <button type="button" className="min-h-11 font-bold text-accent" onClick={onChangePhone}>Cadastrar telefone</button>
      )}
      {status?.botPhone && linked && (
        <a
          href={`https://wa.me/${status.botPhone}?text=menu`}
          target="_blank"
          rel="noreferrer noopener"
          className={buttonClass}
        >
          <MessageCircle size={20} /> Abrir WhatsApp
        </a>
      )}
      {status?.botPhone && !linked && (
        <button type="button" onClick={() => void activate()} disabled={opening} className={buttonClass}>
          <MessageCircle size={20} /> {opening ? 'Abrindo...' : 'Abrir WhatsApp e ativar'}
        </button>
      )}
      {!linked && status?.shopPhoneMasked && (
        <p className="mt-3 text-center text-sm text-text-secondary">
          Envie pelo WhatsApp {status.shopPhoneMasked}.{' '}
          {onChangePhone && (
            <button type="button" onClick={onChangePhone} className="font-bold text-accent underline">
              Usar outro número
            </button>
          )}
        </p>
      )}
      {error && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {!linked && status?.botPhone && (
        <ManualActivation barbershopId={barbershopId} botPhone={status.botPhone} />
      )}
    </div>
  );
};
