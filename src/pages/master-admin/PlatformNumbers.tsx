import React, { useCallback, useEffect, useState } from 'react';
import { adminWhatsappApi } from '../../infra/adminWhatsappApi';
import { PlatformConnect } from './PlatformConnect';

const button = 'min-h-11 rounded-lg border border-border px-4 text-sm disabled:opacity-50';

export function PlatformNumbers({ onChange }: { onChange: () => unknown }) {
  const [extras, setExtras] = useState<string[]>([]);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const run = useCallback(async (action?: () => Promise<unknown>) => {
    setBusy(true);
    setMessage('');
    try {
      await action?.();
      setExtras((await adminWhatsappApi.platformNumbers()).data);
      setRemoving(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível concluir');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  return (
    <div className="mt-3 space-y-4">
      <div>
        <p className="text-sm font-bold">Número principal</p>
        <PlatformConnect onChange={onChange} />
      </div>
      {extras.map((name, index) => (
        <div key={name}>
          <p className="text-sm font-bold">Número {index + 2}</p>
          <PlatformConnect instance={name} onChange={onChange} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={button} disabled={busy} onClick={() => (removing === name ? void run(() => adminWhatsappApi.platformRemoveNumber(name)) : setRemoving(name))}>
              {removing === name ? 'Confirmar: os donos voltam ao principal' : 'Remover número'}
            </button>
            {removing === name && <button type="button" className={button} onClick={() => setRemoving(null)}>Cancelar</button>}
          </div>
        </div>
      ))}
      <button type="button" className={button} disabled={busy} onClick={() => void run(() => adminWhatsappApi.platformAddNumber())}>
        Adicionar número
      </button>
      {message && <p role="alert" className="text-sm text-danger">{message}</p>}
    </div>
  );
}
