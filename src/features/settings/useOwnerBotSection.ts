import { ownerBotApi } from '../../infra/ownerBotApi';
import { getErrorMessage } from '../../utils/errorMessage';
import { useOwnerBotData } from './useOwnerBotData';

/** Estado + ações da seção "Assistente no WhatsApp" (bloquear/preferências). */
export function useOwnerBotSection(
  barbershopId: string,
  onNotify: (message: string, type: 'success' | 'error') => void
) {
  const data = useOwnerBotData(barbershopId);
  const { busy, setBusy, setError, loadStatus, loadPrefs } = data;

  const handleBlock = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await ownerBotApi.updatePreferences(barbershopId, { blocked: true });
      data.setShowBlockModal(false);
      await loadPrefs();
      await loadStatus();
      onNotify('WhatsApp desconectado.', 'success');
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível desconectar.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUnblock = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await ownerBotApi.updatePreferences(barbershopId, { blocked: false });
      await loadPrefs();
      await loadStatus();
      onNotify('WhatsApp reconectado.', 'success');
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível reconectar.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePrefs = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const updated = await ownerBotApi.updatePreferences(barbershopId, data.prefsDraft);
      data.setPrefs(updated);
      data.setPrefsDraft({});
      onNotify('Preferências salvas.', 'success');
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível salvar as preferências.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const refreshStatus = () => void loadStatus();

  return {
    ...data,
    refreshStatus,
    handleBlock,
    handleUnblock,
    handleSavePrefs,
  };
}
