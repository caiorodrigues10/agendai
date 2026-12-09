import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  LuCircleCheck as CheckCircle,
  LuCircleAlert as AlertCircle,
  LuBot as Bot,
} from 'react-icons/lu';
import { SPRING_SHEET } from '../../utils/motion';

interface ToastProps {
  message: string;
  type?: 'success' | 'error' | 'bot';
  duration?: number;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({
  message,
  type = 'success',
  duration = 4000,
  onClose,
}) => {
  useEffect(() => {
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [onClose, duration]);

  const getIcon = () => {
    if (type === 'bot') return <Bot className="text-support" size={20} />;
    if (type === 'error') return <AlertCircle className="text-danger" size={20} />;
    return <CheckCircle className="text-success" size={20} />;
  };

  const isError = type === 'error';

  return (
    <motion.div
      className="fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-[60] mx-auto w-full max-w-sm px-4"
      initial={{ opacity: 0, y: -28, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -18, scale: 0.98, transition: { duration: 0.18, ease: 'easeIn' } }}
      transition={SPRING_SHEET}
      // Deslizar para cima dispensa o aviso (útil no mobile).
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.5, bottom: 0 }}
      onDragEnd={(_event, info) => {
        if (info.offset.y < -24 || info.velocity.y < -400) onClose();
      }}
    >
      <div
        role={isError ? 'alert' : 'status'}
        aria-live={isError ? 'assertive' : 'polite'}
        className={`bg-surface border shadow-2xl rounded-xl p-4 flex items-center gap-3 ${isError
            ? 'border-danger/40 shadow-danger/10'
            : type === 'bot'
              ? 'border-border shadow-black/5'
              : 'border-success/30 shadow-success/10'
          }`}
      >
        <div
          aria-hidden="true"
          className={`p-2 rounded-full ${isError ? 'bg-danger/10' : type === 'bot' ? 'bg-surface-2' : 'bg-success/10'
            }`}
        >
          {getIcon()}
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-text-primary">{message}</p>
        </div>
      </div>
    </motion.div>
  );
};