import React, { useState } from 'react';
import {
  LuBadgeCheck as BadgeCheck,
  LuCircleAlert as AlertCircle,
  LuLoaderCircle as Loader2,
  LuTag as Tag,
} from 'react-icons/lu';
import { offersApi } from '../../infra/offersApi';

interface CouponFieldProps {
  barbershopId: string;
  /** Código digitado (sem espaços). */
  value: string;
  onChange: (value: string) => void;
  /** Data civil do atendimento (YYYY-MM-DD) — usada na validação. */
  date?: string;
  /** Horário do atendimento (HH:MM) — usado na validação. */
  time?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Campo de cupom (promoção por código).
 *
 * A validação é do **servidor** (`POST /offers/coupon`): o front nunca decide
 * se o cupom vale. O desconto final vem da cotação, não deste campo.
 */
export const CouponField: React.FC<CouponFieldProps> = ({
  barbershopId,
  value,
  onChange,
  date,
  time,
  disabled,
  className,
}) => {
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const apply = async () => {
    const code = value.trim().toUpperCase();
    if (!code) {
      setFeedback({ ok: false, message: 'Informe o cupom' });
      return;
    }
    setChecking(true);
    setFeedback(null);
    try {
      const result = await offersApi.validateCoupon(barbershopId, code, date, time);
      if (result.valid) {
        setFeedback({ ok: true, message: `Cupom ${result.code} aplicado` });
        onChange(code);
      } else {
        setFeedback({ ok: false, message: result.reason ?? 'Cupom inválido' });
      }
    } catch (err) {
      setFeedback({
        ok: false,
        message: err instanceof Error ? err.message : 'Não foi possível validar o cupom',
      });
    } finally {
      setChecking(false);
    }
  };

  const inputClass = `w-full bg-bg border rounded-xl px-4 py-3 pr-24 text-text-primary text-sm outline-none transition-all placeholder:text-text-muted focus:ring-2 focus:ring-accent/40 ${
    feedback?.ok ? 'border-success' : feedback ? 'border-danger' : 'border-border'
  }`;

  return (
    <div className={className}>
      <div className="relative">
        <input
          type="text"
          value={value}
          disabled={disabled}
          onChange={e => {
            onChange(e.target.value.toUpperCase());
            setFeedback(null);
          }}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void apply();
            }
          }}
          placeholder="Cupom de desconto"
          aria-label="Cupom de desconto"
          autoCapitalize="characters"
          className={inputClass}
        />
        <button
          type="button"
          onClick={() => void apply()}
          disabled={disabled || checking}
          aria-label="Aplicar cupom"
          className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-lg bg-accent/15 px-3 py-1.5 text-2xs font-bold text-accent disabled:opacity-50"
        >
          {checking ? (
            <Loader2 className="animate-spin" size={12} />
          ) : (
            <Tag size={12} />
          )}
          Aplicar
        </button>
      </div>
      {feedback && (
        <p
          role="status"
          className={`mt-1 flex items-center gap-1 text-xs ${
            feedback.ok ? 'text-success' : 'text-danger'
          }`}
        >
          {feedback.ok ? <BadgeCheck size={12} /> : <AlertCircle size={12} />}
          {feedback.message}
        </p>
      )}
    </div>
  );
};
