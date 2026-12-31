import React, { useState } from 'react';
import { isModuleEnabled } from '../../config/segmentGate';
import type { ShopSettings } from '../../types';
import { WhatsAppSetupGuide } from './WhatsAppSetupGuide';

const GUIDES = [
  {
    tab: 'services',
    title: 'Cadastre seus serviços',
    text: 'É o que seus clientes vão escolher na agenda e no WhatsApp.',
    steps: ['Abra a aba Serviços', 'Revise nome, preço e duração', 'Adicione o que estiver faltando'],
    action: 'Ver meus serviços',
  },
  {
    tab: 'offers',
    title: 'Crie um combo promocional',
    text: 'Junte dois ou mais serviços com um preço especial.',
    steps: ['Abra a aba Promoções', 'Escolha os serviços do combo', 'Defina o preço e salve'],
    action: 'Criar um combo',
  },
] as const;

interface Props {
  barbershopId: string;
  businessSegment: ShopSettings['businessSegment'] | null;
  onNavigate: (tab: string) => void;
  onConfigureWhatsApp: () => void;
  /** Configuração concluída ou pulada: só o que falta do WhatsApp continua. */
  onlyWhatsApp?: boolean;
}

/** Tutoriais do primeiro acesso, em ordem: serviços, combos e só então WhatsApp. */
export const FirstAccessGuides: React.FC<Props> = ({
  barbershopId,
  businessSegment,
  onNavigate,
  onConfigureWhatsApp,
  onlyWhatsApp = false,
}) => {
  const key = `services-guide-step:${barbershopId}`;
  const [done, setDone] = useState<Record<string, number>>({});
  const stored = () => {
    try {
      return Number(localStorage.getItem(key)) || 0;
    } catch {
      return 0;
    }
  };
  const step = done[key] ?? stored();
  // Segmento sem promoções não recebe o tutorial de combo.
  const guides = GUIDES.filter(
    guide => guide.tab !== 'offers' || isModuleEnabled(businessSegment, 'offers')
  );
  const guide = onlyWhatsApp ? undefined : guides[step];

  if (!guide) {
    return <WhatsAppSetupGuide barbershopId={barbershopId} onConfigure={onConfigureWhatsApp} hideNews={onlyWhatsApp} />;
  }

  const advance = () => {
    try {
      localStorage.setItem(key, String(step + 1));
    } catch {
      /* sem armazenamento, o tutorial volta na próxima visita */
    }
    setDone(current => ({ ...current, [key]: step + 1 }));
  };

  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <h3 className="font-bold text-text-primary">{guide.title}</h3>
      <p className="mt-1 text-sm text-text-secondary">{guide.text}</p>
      <ol className="my-3 list-decimal pl-5 text-sm text-text-secondary">
        {guide.steps.map(label => <li key={label}>{label}</li>)}
      </ol>
      <button
        type="button"
        onClick={() => {
          advance();
          onNavigate(guide.tab);
        }}
        className="flex w-full items-center justify-center rounded-xl bg-accent px-4 py-3 font-bold text-accent-fg hover:bg-accent-hover"
      >
        {guide.action}
      </button>
      <button type="button" onClick={advance} className="mt-2 w-full py-2 text-sm font-semibold text-text-muted">
        Pular
      </button>
    </section>
  );
};
