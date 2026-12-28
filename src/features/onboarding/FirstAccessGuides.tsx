import React, { useState } from 'react';
import { ModalShell } from '../../components/patterns/ModalShell';
import { isModuleEnabled } from '../../config/segmentGate';
import type { ShopSettings } from '../../types';
import { ANIMATIONS, WhatsAppSetupGuide } from './WhatsAppSetupGuide';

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
    <ModalShell open title={guide.title} titleId="services-guide-title" onClose={advance}>
      <style>{ANIMATIONS}</style>
      <p className="mb-4 text-sm text-text-secondary">{guide.text}</p>
      <div className="mx-auto mb-5 w-full max-w-[16rem] rounded-[2rem] border-4 border-border-strong bg-bg p-3">
        <ol className="flex min-h-[12rem] flex-col justify-center gap-3">
          {guide.steps.map((label, index) => (
            <li
              key={label}
              className={`wg-item wg-item-${index + 1} flex items-center gap-2 rounded-2xl bg-surface p-3 text-sm font-bold text-text-primary`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-fg">
                {index + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>
      </div>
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
    </ModalShell>
  );
};
