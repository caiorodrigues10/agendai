import React, { useEffect, useState } from 'react';
import { ownerBotApi, type OwnerBotStatus } from '../../infra/ownerBotApi';
import { ManualActivation } from './ManualActivation';
import { LuCheck as Check, LuMessageCircle as MessageCircle } from 'react-icons/lu';

/** Animações só rodam para quem não pediu menos movimento no sistema. */
const ANIMATIONS = `
@media (prefers-reduced-motion: no-preference) {
  .ob-msg { opacity: 0; animation: ob-pop 8s ease-out infinite both; }
  .ob-msg-2 { animation-name: ob-pop-2; }
  .ob-msg-3 { animation-name: ob-pop-3; }
}
@keyframes ob-pop { 0%, 6% { opacity: 0; transform: translateY(10px) scale(.96) } 12%, 92% { opacity: 1; transform: none } 100% { opacity: 0 } }
@keyframes ob-pop-2 { 0%, 24% { opacity: 0; transform: translateY(10px) scale(.96) } 30%, 92% { opacity: 1; transform: none } 100% { opacity: 0 } }
@keyframes ob-pop-3 { 0%, 42% { opacity: 0; transform: translateY(10px) scale(.96) } 48%, 92% { opacity: 1; transform: none } 100% { opacity: 0 } }
`;

export const AssistantConnectPanel: React.FC<{
  status: OwnerBotStatus | null;
  barbershopId: string;
  onRefresh: () => void;
  onChangePhone?: () => void;
}> = ({ status, barbershopId, onRefresh, onChangePhone }) => {
  const waiting = Boolean(status) && !status?.linked;

  // Enquanto não conecta, confere ao voltar para a tela e a cada 5 s.
  useEffect(() => {
    if (!waiting) return;
    const check = () => {
      if (document.visibilityState === 'visible') onRefresh();
    };
    const timer = window.setInterval(check, 5000);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [waiting, onRefresh]);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const linked = Boolean(status?.linked);
  const phone = linked ? status?.phoneMasked : status?.shopPhoneMasked;
  const steps = [
    {
      title: 'Pegue o celular do salão',
      text: phone ? `O número cadastrado: ${phone}` : 'Antes, salve o telefone em Configurações → Estabelecimento.',
    },
    { title: 'Toque no botão verde', text: 'O WhatsApp abre com o código já escrito.' },
    { title: 'Aperte enviar', text: 'O robô confirma e mostra o que fazer. Depois, envie "ajuda" quando quiser.' },
  ];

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
      <style>{ANIMATIONS}</style>

      <p className="text-xs font-bold uppercase tracking-wider text-accent">
        {linked ? 'Assistente ativo' : 'Pronto para usar'}
      </p>
      <h4 className="mt-2 text-xl font-bold text-text-primary">
        {linked ? 'Seu salão já está no WhatsApp' : 'Fale com seu salão pelo WhatsApp'}
      </h4>

      <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-center">
        <ol className="flex-1 space-y-4">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-black text-accent-fg">
                {linked ? <Check size={16} /> : index + 1}
              </span>
              <span>
                <span className="block text-sm font-bold text-text-primary">{step.title}</span>
                <span className="block text-sm text-text-secondary">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>

        {/* Exemplo ilustrativo da conversa; leitores de tela ficam com os passos. */}
        <div aria-hidden="true" className="w-full shrink-0 rounded-3xl border border-border bg-surface p-3 lg:w-64">
          <p className="border-b border-border pb-2 text-xs font-bold text-text-muted">Exemplo da conversa</p>
          <div className="flex min-h-[11rem] flex-col justify-end gap-2 pt-3 text-sm">
            <span className="ob-msg self-end rounded-2xl rounded-br-sm bg-accent px-3 py-2 font-semibold text-accent-fg">
              VINCULAR ••••••
            </span>
            <span className="ob-msg ob-msg-2 self-start rounded-2xl rounded-bl-sm bg-bg px-3 py-2 text-text-primary">
              Tudo certo! ✅
            </span>
            <span className="ob-msg ob-msg-3 self-start rounded-2xl rounded-bl-sm bg-bg px-3 py-2 text-text-primary">
              📅 Agenda de hoje
              <br />➕ Novo horário
              <br />💰 Faturamento
            </span>
          </div>
        </div>
      </div>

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
