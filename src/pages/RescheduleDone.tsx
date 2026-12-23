import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { LuCheck as Check } from 'react-icons/lu';

const REDIRECT_MS = 2500;

export function isMobileDevice(): boolean {
  const { userAgent, maxTouchPoints } = window.navigator;
  // O iPad se identifica como Mac; o toque é o que o diferencia.
  return /Android|iPhone|iPad|iPod|Mobi/i.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export const whatsappUrl = (phone?: string | null) => (phone ? `whatsapp://send?phone=${phone}` : 'whatsapp://');

interface Props { date: string; time: string; whatsappPhone?: string | null }

/** Tela de concluído. No celular volta ao WhatsApp; no computador para aqui. */
const RescheduleDone: React.FC<Props> = ({ date, time, whatsappPhone }) => {
  const reduce = useReducedMotion();
  const mobile = isMobileDevice();
  const [year, month, day] = date.slice(0, 10).split('-');

  React.useEffect(() => {
    if (!mobile) return;
    const timer = window.setTimeout(() => window.location.assign(whatsappUrl(whatsappPhone)), REDIRECT_MS);
    return () => window.clearTimeout(timer);
  }, [mobile, whatsappPhone]);

  return (
    <main className="min-h-dvh bg-bg text-text-primary flex items-center justify-center px-4">
      <section role="status" className="w-full max-w-sm text-center">
        <motion.div
          initial={reduce ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 14 }}
          className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-success/10 border border-success/30 text-success"
        >
          <motion.span initial={reduce ? false : { opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.25 }}>
            <Check size={48} />
          </motion.span>
        </motion.div>
        <h1 className="text-2xl font-bold">Horário remarcado!</h1>
        <p className="mt-2 text-text-secondary">{`${day}/${month}/${year} às ${time}`}</p>
        {mobile ? (
          <>
            <p className="mt-6 text-sm text-text-muted">Voltando para o WhatsApp...</p>
            <a href={whatsappUrl(whatsappPhone)} className="mt-3 inline-block rounded-xl bg-accent text-accent-fg px-5 py-3 font-bold">Voltar ao WhatsApp</a>
          </>
        ) : (
          <p className="mt-6 text-sm text-text-muted">Tudo certo. Você já pode fechar esta aba.</p>
        )}
      </section>
    </main>
  );
};
export default RescheduleDone;
