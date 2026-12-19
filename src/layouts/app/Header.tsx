import React, { useEffect, useRef, useState } from 'react';
import {
  LuClock3 as Clock3,
  LuLock as Lock,
  LuLogOut as LogOut,
  LuStore as Store,
  LuWallet as Wallet,
} from 'react-icons/lu';
import { Link } from 'react-router-dom';
import { ThemeToggle } from '../../components/infra/ThemeToggle';
import { Avatar } from '../../components/ui/Avatar';
import { Logo } from '../../components/ui/Logo';
import { useAuth } from '../../contexts/AuthContext';
import { useBarbershop } from '../../contexts/BarbershopContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { StaffMember } from '../../types';

interface HeaderProps {
  currentUser: StaffMember | null;
  onOpenLogin: () => void;
  onLogout: () => void;
  logoUrl?: string;
}

export const Header: React.FC<HeaderProps> = ({ currentUser, onOpenLogin, onLogout, logoUrl }) => {
  const { data: subscriptionData } = useSubscription();
  const { switchOrigin, switchBack } = useAuth();
  const { settings } = useBarbershop();
  const [switchingBack, setSwitchingBack] = useState(false);
  const [switchBackError, setSwitchBackError] = useState('');
  // Altura real do header (varia: quebra no mobile, aviso de troca de salão).
  // Exposta como --app-header-h para elementos sticky por baixo (ex.: barra de
  // Salvar da aparência) se alinharem sem sobrepor o header.
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const apply = () =>
      document.documentElement.style.setProperty('--app-header-h', `${el.offsetHeight}px`);
    apply();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty('--app-header-h');
    };
  }, []);
  const trial = subscriptionData?.trial;
  const trialDays = trial?.daysRemainingInTrial;
  const isTrialActive = Boolean(
    trial?.isInTrial && !trial.isExpired && typeof trialDays === 'number'
  );
  const trialLabel =
    trialDays === 0
      ? 'Trial termina hoje'
      : `${trialDays} ${trialDays === 1 ? 'dia' : 'dias'} de trial`;
  const trialTone =
    trialDays != null && trialDays <= 3
      ? 'border-danger/30 bg-danger/10 text-danger'
      : trialDays != null && trialDays <= 7
        ? 'border-warning/30 bg-warning/10 text-warning'
        : 'border-accent/30 bg-accent/10 text-accent';

  // Sessão em outro salão (troca via Multiunidades) ≠ salão de origem.
  const isSwitched = Boolean(
    switchOrigin &&
    currentUser?.barbershopId &&
    currentUser.barbershopId !== switchOrigin.barbershopId
  );
  const activeShopName = settings?.shopName?.trim() || 'outro salão';

  async function handleSwitchBack() {
    setSwitchingBack(true);
    setSwitchBackError('');
    try {
      const result = await switchBack();
      if (!result.ok) setSwitchBackError(result.message);
    } finally {
      setSwitchingBack(false);
    }
  }

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 bg-bg/95 backdrop-blur-sm border-b border-border shadow-lg shadow-black/5"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 sm:flex-nowrap sm:px-6 sm:py-3 lg:px-8">
        <span className="shrink-0">
          {/* Logo do salão: 44px no celular, 52px a partir de `sm`. */}
          <Logo
            size="md"
            customImageUrl={logoUrl}
            className={logoUrl ? 'sm:h-[3.25rem] sm:w-[3.25rem]' : undefined}
          />
        </span>
        {/* Direita: no celular só o essencial (trial, tema, plano, avatar, sair), sempre em uma linha. */}
        <div className="flex shrink-0 flex-nowrap items-center justify-end gap-1.5 sm:order-last sm:gap-2">
          <ThemeToggle />
          {currentUser && isTrialActive && (
            <span
              aria-label={`Seu acesso de teste termina em ${trialDays} ${trialDays === 1 ? 'dia' : 'dias'}.`}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-bold sm:px-2.5 ${trialTone}`}
            >
              <Clock3 size={13} aria-hidden="true" />
              <span className="sm:hidden">{trialDays}d</span>
              <span className="hidden sm:inline">{trialLabel}</span>
            </span>
          )}
          {currentUser ? (
            <div className="flex shrink-0 flex-nowrap items-center gap-1 rounded-lg border border-border bg-surface p-1 pr-1 sm:gap-2 sm:pr-3">
              {currentUser.role === 'OWNER' && (
                <Link
                  to="/app/subscription"
                  aria-label="Plano"
                  title="Plano"
                  className="hidden h-9 w-9 items-center justify-center gap-1 rounded-md bg-accent text-xs font-bold text-accent-fg hover:bg-accent-hover sm:flex sm:h-auto sm:w-auto sm:px-2 sm:py-1.5"
                >
                  <Wallet size={14} aria-hidden="true" />
                  <span className="hidden sm:inline">Plano</span>
                </Link>
              )}
              <Avatar src={currentUser.avatarUrl} name={currentUser.name} size="xs" />
              <div className="hidden rounded bg-accent/15 px-2 py-1 text-xs font-bold uppercase text-accent sm:block">
                {currentUser.role === 'MASTER_ADMIN'
                  ? 'Admin'
                  : currentUser.role === 'OWNER'
                    ? 'Dono'
                    : 'Funcionário'}
              </div>
              <span className="hidden text-xs font-medium text-text-primary sm:block">
                {currentUser.name}
              </span>
              <button
                onClick={onLogout}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-danger/10 hover:text-danger sm:ml-2 sm:h-11 sm:w-11"
                type="button"
                aria-label="Sair da conta"
                title="Sair"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenLogin}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-surface text-text-secondary border border-border hover:text-accent hover:border-accent/40"
            >
              <Lock size={14} />
              Área da Equipe
            </button>
          )}
        </div>
        {currentUser && isSwitched && (
          <div
            data-testid="active-shop-notice"
            className="order-last flex w-full min-w-0 flex-wrap items-center justify-center gap-1.5 sm:order-none sm:w-auto sm:flex-1"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 text-2xs text-text-secondary">
              <Store size={13} aria-hidden="true" className="shrink-0" />
              <span className="truncate">
                Você está no salão{' '}
                <strong className="font-semibold text-text-primary">{activeShopName}</strong>
              </span>
            </span>
            <button
              type="button"
              onClick={() => void handleSwitchBack()}
              disabled={switchingBack}
              className="shrink-0 rounded-lg border border-border px-2 py-1 text-2xs font-semibold text-text-secondary hover:bg-surface-2 hover:text-text-primary disabled:opacity-50"
            >
              {switchingBack ? 'Voltando…' : 'Voltar ao salão original'}
            </button>
            {switchBackError && (
              <span role="alert" className="w-full text-center text-2xs text-danger">
                {switchBackError}
              </span>
            )}
          </div>
        )}
      </div>
    </header>
  );
};