import React from 'react';
import { LuClock as Clock } from 'react-icons/lu';

const formatTime = (total: number) =>
  `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;

interface CooldownButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  cooldown: { seconds: number; total: number; active: boolean };
  /** Texto antes do tempo: "Reenviar em 0:45". */
  waitLabel?: string;
  /** Versão pequena, para banners e painéis. */
  compact?: boolean;
}

/** Botão que bloqueia e muda de aparência enquanto o cronômetro roda. */
export const CooldownButton: React.FC<CooldownButtonProps> = ({
  cooldown,
  waitLabel = 'Reenviar',
  compact = false,
  className,
  disabled,
  children,
  type = 'button',
  ...props
}) => {
  const { seconds, total, active } = cooldown;
  const size = compact
    ? 'rounded-lg px-3 py-1.5 text-2xs'
    : 'w-full min-h-12 rounded-xl px-4 py-3 text-sm';

  return (
    <button
      {...props}
      type={type}
      disabled={disabled || active}
      className={
        active
          ? `relative flex items-center justify-center gap-2 overflow-hidden border border-dashed border-border-strong bg-surface-2 font-semibold text-text-muted cursor-not-allowed ${size}`
          : className
      }
    >
      {active ? (
        <>
          <Clock size={compact ? 12 : 16} aria-hidden="true" />
          <span>
            {waitLabel} em <span className="tabular-nums">{formatTime(seconds)}</span>
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-0 left-0 h-[3px] bg-accent transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
            style={{ width: `${Math.min(100, (seconds / total) * 100)}%` }}
          />
        </>
      ) : (
        children
      )}
    </button>
  );
};
