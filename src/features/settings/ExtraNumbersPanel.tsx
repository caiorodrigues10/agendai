import React, { useCallback, useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { ownerBotApi, type OwnerBotDevice } from '../../infra/ownerBotApi';
import { getErrorMessage } from '../../utils/errorMessage';

/** Números que falam com o assistente, cada um com sua própria conexão. */
export const ExtraNumbersPanel: React.FC<{
  barbershopId: string;
  onNotify: (message: string, type: 'success' | 'error') => void;
  onChange?: () => void;
}> = ({ barbershopId, onNotify, onChange }) => {
  const [numbers, setNumbers] = useState<OwnerBotDevice[]>([]);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await ownerBotApi.listNumbers(barbershopId);
      setNumbers(Array.isArray(data) ? data : []);
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível carregar os números.'), 'error');
    }
  }, [barbershopId, onNotify]);

  useEffect(() => {
    void load();
    // Carrega só ao trocar de salão; onNotify pode mudar a cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [barbershopId]);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try {
      await action();
      setPhone('');
      await load();
      onChange?.();
      onNotify(success, 'success');
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível salvar.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4">
      <h4 className="text-sm font-bold text-text-primary">Números conectados</h4>
      <p className="text-xs text-text-muted mb-2">
        Cada número tem o mesmo acesso que você, inclusive ao faturamento. Até 5 além do principal.
      </p>
      <ul className="mb-3">
        {numbers.map(item => (
          <li
            key={item.phone}
            className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-border"
          >
            <span className="text-sm text-text-secondary">
              +{item.phone}
              {item.main ? ' (principal)' : ''}
              <span className="block text-xs text-text-muted">
                {item.connected ? 'Conectado' : 'Desconectado'}
              </span>
            </span>
            <span className="flex gap-2">
              <Button
                type="button"
                variant={item.connected ? 'danger' : 'secondary'}
                disabled={busy}
                aria-label={`${item.connected ? 'Desconectar' : 'Reconectar'} +${item.phone}`}
                onClick={() =>
                  void run(
                    () =>
                      ownerBotApi.setNumberConnection(barbershopId, item.phone, !item.connected),
                    item.connected ? 'Número desconectado.' : 'Número reconectado.'
                  )
                }
              >
                {item.connected ? 'Desconectar' : 'Reconectar'}
              </Button>
              {item.id && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  aria-label={`Remover +${item.phone}`}
                  onClick={() =>
                    void run(
                      () => ownerBotApi.removeNumber(barbershopId, item.id as string),
                      'Número removido.'
                    )
                  }
                >
                  Remover
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <input
          type="tel"
          value={phone}
          onChange={event => setPhone(event.target.value)}
          placeholder="(11) 99999-9999"
          aria-label="Novo número com DDD"
          className="flex-1 min-w-0 bg-surface border border-border rounded-lg px-3 py-2 text-sm text-text-primary"
        />
        <Button
          type="button"
          disabled={busy || phone.replace(/\D/g, '').length < 10 || numbers.filter(item => !item.main).length >= 5}
          onClick={() =>
            void run(() => ownerBotApi.addNumber(barbershopId, phone), 'Número adicionado.')
          }
        >
          Adicionar
        </Button>
      </div>
    </div>
  );
};
