import { LuBell, LuBellOff, LuSend } from 'react-icons/lu';
import { Button } from '../../components/ui/Button';
import { usePushSubscription } from './usePushSubscription';

interface PushNotificationsPanelProps {
  onNotify: (message: string, type: 'success' | 'error') => void;
}

export function PushNotificationsPanel({ onNotify }: PushNotificationsPanelProps) {
  const { status, pending, perform, retry } = usePushSubscription(onNotify);
  const enabled = status === 'enabled';
  const Bell = enabled ? LuBell : LuBellOff;

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        <Bell
          aria-hidden="true"
          className={`mt-0.5 shrink-0 ${enabled ? 'text-accent' : 'text-text-muted'}`}
          size={20}
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-text-primary">Notificações no dispositivo</h3>
          <p className="text-sm text-text-secondary">
            Receba novos agendamentos, remarcações e cancelamentos mesmo com o aplicativo fechado.
            A ativação vale só para este aparelho.
          </p>
        </div>
      </div>
      {status === 'loading' && (
        <p role="status" className="text-sm text-text-secondary">
          Verificando dispositivo…
        </p>
      )}
      {status === 'ios-needs-install' && (
        <p className="text-sm text-text-secondary">
          No iPhone ou iPad com iOS 16.4 ou superior, abra o menu Compartilhar do Safari e toque em
          “Adicionar à Tela de Início”. Abra o Agenda Já pelo ícone e volte aqui para ativar.
        </p>
      )}
      {status === 'unsupported' && (
        <p className="text-sm text-text-secondary">
          Instale o Agenda Já como aplicativo ou use um navegador compatível com notificações.
        </p>
      )}
      {status === 'blocked' && (
        <p className="text-sm text-text-secondary">
          As notificações estão bloqueadas. Libere a permissão nas configurações do navegador ou do
          aparelho.
        </p>
      )}
      {status === 'unavailable' && (
        <>
          <p className="text-sm text-text-secondary">
            Não foi possível verificar as notificações neste dispositivo.
          </p>
          <Button variant="secondary" onClick={() => void retry()}>
            Tentar novamente
          </Button>
        </>
      )}
      {(enabled || status === 'disabled') && (
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={Boolean(pending)}
            loading={pending === 'enable' || pending === 'disable'}
            onClick={() => void perform(enabled ? 'disable' : 'enable')}
          >
            {enabled ? 'Desativar neste dispositivo' : 'Ativar notificações'}
          </Button>
          {enabled && (
            <Button
              variant="secondary"
              disabled={Boolean(pending)}
              loading={pending === 'test'}
              onClick={() => void perform('test')}
            >
              <LuSend aria-hidden="true" size={16} />
              Enviar teste
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
