import React, { useId, useState } from 'react';
import { LuBell, LuBot, LuChevronDown, LuCircleHelp, LuMessagesSquare, LuUsers } from 'react-icons/lu';
import type { IconType } from 'react-icons';
import { OwnerNotificationsPanel, PushNotificationsPanel } from '../notifications';
import { QueueAlertSettings } from './QueueAlertSettings';
import { SalonWhatsAppConnection } from './SalonWhatsAppConnection';
import { SalonBotSection } from './SalonBotSection';
import { WhatsAppGuideCard } from './WhatsAppGuideCard';
import { OwnerBotSection } from './OwnerBotSection';
import { WhatsAppAiSection } from './WhatsAppAiSection';

interface SectionProps {
  icon: IconType;
  title: string;
  description: string;
  initialOpen?: boolean;
  children: React.ReactNode;
}

function Section({ icon: Icon, title, description, initialOpen = false, children }: SectionProps) {
  const id = useId();
  // Montar apenas ao primeiro toque e conservar os rascunhos ao recolher.
  const [state, setState] = useState<'idle' | 'open' | 'closed'>(initialOpen ? 'open' : 'idle');
  const open = state === 'open';
  return (
    <section className="min-w-0 rounded-2xl border border-border bg-surface">
      <button
        type="button"
        className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left focus-visible:ring-2 focus-visible:ring-focus"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setState(open ? 'closed' : 'open')}
      >
        <Icon size={20} className="shrink-0 text-text-secondary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-text-primary">{title}</span>
          <span className="block text-xs leading-5 text-text-secondary">{description}</span>
        </span>
        <LuChevronDown aria-hidden className={open ? 'rotate-180' : ''} />
      </button>
      <div id={id} hidden={!open} className="space-y-3 border-t border-border [overflow-wrap:anywhere]">
        {state !== 'idle' && children}
      </div>
    </section>
  );
}

interface Props {
  barbershopId?: string;
  whatsapp: string;
  showNotifications?: boolean;
  openNotifications?: boolean;
  onNotify: (message: string, type: 'success' | 'error') => void;
  onChangePhone: () => void;
}

export function SalonWhatsAppPanel({
  barbershopId, whatsapp, onNotify, onChangePhone, showNotifications, openNotifications,
}: Props) {
  const [connected, setConnected] = useState<boolean | null>(null);
  if (!barbershopId) return <p>Conecte um estabelecimento para configurar o WhatsApp.</p>;

  const notifications = showNotifications && (
    <Section icon={LuBell} title="Avisos e notificações" description="Escolha quais alertas receber e em qual dispositivo." initialOpen={openNotifications}>
      <OwnerNotificationsPanel onNotify={onNotify} />
      <PushNotificationsPanel onNotify={onNotify} />
      <QueueAlertSettings barbershopId={barbershopId} whatsapp={whatsapp} onNotify={onNotify} />
    </Section>
  );

  return (
    <div className="min-w-0 space-y-3">
      <h2 className="text-xl font-bold text-text-primary">WhatsApp</h2>
      {openNotifications && notifications}
      <SalonWhatsAppConnection barbershopId={barbershopId} whatsapp={whatsapp} onConnectedChange={setConnected} />
      <Section icon={LuMessagesSquare} title="Atendimento aos clientes" description="Configure as respostas automáticas do salão.">
        <WhatsAppAiSection barbershopId={barbershopId} onNotify={onNotify} />
      </Section>
      <Section icon={LuBot} title="Assistente Agenda Já" description="Consulte sua agenda conversando com o Agenda Já.">
        <OwnerBotSection barbershopId={barbershopId} onNotify={onNotify} onChangePhone={onChangePhone} />
      </Section>
      <Section icon={LuUsers} title="Acesso da equipe" description="Autorize quem pode enviar comandos ao número do salão.">
        <SalonBotSection barbershopId={barbershopId} whatsapp={whatsapp} whatsappConnected={connected} />
      </Section>
      {!openNotifications && notifications}
      <Section icon={LuCircleHelp} title="Como usar o WhatsApp" description="Veja exemplos e tire dúvidas sobre cada número.">
        <WhatsAppGuideCard />
      </Section>
    </div>
  );
}
