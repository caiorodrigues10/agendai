import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { LuPlus } from 'react-icons/lu';
import { adminWhatsappApi } from '../../infra/adminWhatsappApi';
import { outline, PlatformConnect } from './PlatformConnect';

export function PlatformNumbers({ onChange }: { onChange: () => unknown }) {
  const [extras, setExtras] = useState<string[]>([]);
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => setExtras((await adminWhatsappApi.platformNumbers()).data), []);
  const fail = (error: unknown) => setMessage(error instanceof Error ? error.message : 'Não foi possível concluir');
  useEffect(() => {
    load().catch(fail);
  }, [load]);

  const onState = useCallback((key: string, open: boolean) => setOpened((all) => ({ ...all, [key]: open })), []);
  const total = extras.length + 1;
  const connected = ['main', ...extras].filter((key) => opened[key]).length;

  const add = async () => {
    setBusy(true);
    setMessage('');
    try {
      await adminWhatsappApi.platformAddNumber();
      await load();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="mt-4 space-y-3">
        <div>
          <p className="text-sm font-bold text-text-primary">{connected} de {total} {total === 1 ? 'número conectado' : 'números conectados'}</p>
          <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-bg">
            <motion.div className="h-full rounded-full bg-success" initial={{ width: 0 }} animate={{ width: `${(connected / total) * 100}%` }} />
          </div>
        </div>
        <ul className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr))]">
          <AnimatePresence>
            <PlatformConnect key="main" title="Número principal" onChange={onChange} onState={onState} />
            {extras.map((name) => (
              <PlatformConnect
                key={name}
                title={`Número ${name.slice(name.lastIndexOf('-bot') + 4)}`}
                instance={name}
                onChange={onChange}
                onState={onState}
                onRemove={async () => {
                  await adminWhatsappApi.platformRemoveNumber(name);
                  await load();
                }}
              />
            ))}
          </AnimatePresence>
        </ul>
        <button type="button" className={`${outline} w-full border-dashed`} disabled={busy} onClick={() => void add()}>
          <LuPlus aria-hidden />{busy ? 'Adicionando…' : 'Adicionar número'}
        </button>
        {message && <p role="alert" className="text-sm text-danger">{message}</p>}
      </div>
    </MotionConfig>
  );
}
