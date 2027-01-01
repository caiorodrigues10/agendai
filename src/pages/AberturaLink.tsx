import { useBeleza } from './beleza';
import React from 'react';
import { motion } from 'framer-motion';

// Abertura do celular do topo: 0 mensagem chega, 1 toque no link, 2 navegador carregando
export const AberturaLink: React.FC<{ fase: number }> = ({ fase }) => {
  const beleza = useBeleza();
  return (
  <motion.div
    className="absolute inset-2 z-10 flex flex-col overflow-hidden rounded-[2.4rem] bg-[#0b141a] text-xs text-white"
    exit={{ opacity: 0, scale: 1.06 }}
    transition={{ duration: 0.4 }}
  >
    <p className="flex justify-between px-6 pt-3 text-[10px] font-semibold"><span>9:41</span><span>5G ▮</span></p>
    {fase < 2 ? (
      <>
        <div className="mt-3 flex items-center gap-3 bg-[#202c33] px-4 py-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-700 text-sm font-bold">{beleza ? 'M' : 'R'}</span>
          <p className="text-sm font-semibold">{beleza ? 'Marina' : 'Rafael'}<span className="block text-[10px] font-normal text-emerald-400">online</span></p>
        </div>
        <div className="flex flex-1 flex-col justify-end gap-2 bg-[radial-gradient(rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[length:14px_14px] p-3">
          <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="w-fit rounded-xl rounded-tl-none bg-[#202c33] px-3 py-2">
            Marca seu horário por aqui:
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: fase === 1 ? [1, 0.93, 1] : 1 }}
            transition={fase === 1 ? { duration: 0.5, delay: 0.4 } : { delay: 1 }}
            className="relative w-[92%] rounded-xl rounded-tl-none bg-[#202c33] p-1.5"
          >
            <div className="flex gap-2 rounded-lg bg-black/30 p-2">
              <img src={beleza ? '/favicon-rosa.png' : '/favicon.png'} alt="" className="h-14 w-14 shrink-0 rounded-lg object-contain" />
              <div className="min-w-0">
                <p className="line-clamp-2 font-semibold leading-tight">AGENDA JÁ — Gestão para salões, barbearias e studios</p>
                <p className="truncate text-[10px] text-neutral-400">Fila digital, agenda e gestão</p>
              </div>
            </div>
            <p className="px-2 py-1.5 text-sky-400 underline">agendaja.dev.br</p>
            {fase === 1 && (
              <motion.span
                className="absolute bottom-0 left-16 h-10 w-10 rounded-full border-2 border-white bg-white/30"
                initial={{ scale: 2, opacity: 0 }}
                animate={{ scale: [2, 0.8, 1.6], opacity: [0, 1, 0] }}
                transition={{ duration: 0.9 }}
              />
            )}
          </motion.div>
        </div>
      </>
    ) : (
      <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 28 }} className="mt-4 flex flex-1 flex-col rounded-t-2xl bg-black">
        <p className="mx-3 mt-3 rounded-full bg-white/10 py-2 text-center text-[11px]">agendaja.dev.br</p>
        <motion.span className="mt-2 h-0.5 bg-emerald-400" initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: 1.5 }} />
        <div className="flex flex-1 flex-col items-center justify-center gap-3">
          <motion.img src={beleza ? '/favicon-rosa.png' : '/favicon.png'} alt="" className="h-20 w-20" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} />
          <p className="text-lg font-bold">Agenda<span className="text-emerald-400">Já</span></p>
        </div>
      </motion.div>
    )}
  </motion.div>
);
};
