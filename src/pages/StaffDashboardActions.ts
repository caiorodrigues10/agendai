import { useState } from 'react';
import type { useBarbershop } from '../contexts/BarbershopContext';
import type { useScheduling } from '../contexts/SchedulingContext';
import { getErrorMessage } from '../utils/errorMessage';
import { ApiError } from '../infra/apiClient';
import type { QueueItem } from '../types';

export type StaffDashboardToastType = 'success' | 'bot' | 'error';

export function useStaffDashboardFeedback() {
  const [toast, setToast] = useState<{ message: string; type: StaffDashboardToastType } | null>(null);

  const showToast = (msg: string, type: StaffDashboardToastType = 'success') => {
    setToast({ message: msg, type });
  };

  // Ações destrutivas: aguarda o mutador; falha de rede não confirma nada.
  const runDestructive = async (
    action: () => Promise<unknown>,
    successMessage: string,
    successType: 'success' | 'bot' = 'success'
  ) => {
    try {
      await action();
      showToast(successMessage, successType);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'NETWORK_ERROR') {
        showToast('Sem conexão. Nada foi alterado.', 'error');
        return;
      }
      showToast(getErrorMessage(err, 'Ação não concluída.'), 'error');
    }
  };

  return { toast, setToast, showToast, runDestructive };
}

export interface StaffDashboardQueueActionsInput {
  isShopOpen: ReturnType<typeof useBarbershop>['isShopOpen'];
  joinQueue: ReturnType<typeof useScheduling>['joinQueue'];
  updateQueueStatus: ReturnType<typeof useScheduling>['updateQueueStatus'];
  showToast: (msg: string, type?: StaffDashboardToastType) => void;
}

export function useStaffDashboardQueueActions(input: StaffDashboardQueueActionsInput) {
  const { isShopOpen, joinQueue, updateQueueStatus, showToast } = input;
  const [joinedCount, setJoinedCount] = useState(0);
  const [showClosedSalonModal, setShowClosedSalonModal] = useState(false);
  const [pendingJoin, setPendingJoin] = useState<{
    name: string;
    whatsapp: string;
    serviceId: string;
    petId?: string;
  } | null>(null);
  const [joiningClosedSalon, setJoiningClosedSalon] = useState(false);
  const [dependentResponsible, setDependentResponsible] = useState<QueueItem | null>(null);
  const [returnToQueueItem, setReturnToQueueItem] = useState<QueueItem | null>(null);
  const [returningToQueue, setReturningToQueue] = useState(false);

  const addClientToQueue = async (
    name: string,
    whatsapp: string,
    serviceId: string,
    petId?: string
  ) => {
    await joinQueue(name, whatsapp, serviceId, petId ? { petId } : undefined);
    setJoinedCount(count => count + 1);
    showToast('Cliente adicionado!');
  };

  const handleJoinQueue = async (
    name: string,
    whatsapp: string,
    serviceId: string,
    _isManualEntry?: boolean,
    petId?: string
  ) => {
    if (!isShopOpen()) {
      setPendingJoin({ name, whatsapp, serviceId, petId });
      setShowClosedSalonModal(true);
      return;
    }
    await addClientToQueue(name, whatsapp, serviceId, petId);
  };

  const handleAddWhileClosed = async () => {
    if (!pendingJoin) return;
    setJoiningClosedSalon(true);
    try {
      await addClientToQueue(
        pendingJoin.name,
        pendingJoin.whatsapp,
        pendingJoin.serviceId,
        pendingJoin.petId
      );
      setPendingJoin(null);
      setShowClosedSalonModal(false);
    } catch (error) {
      showToast(getErrorMessage(error, 'Não foi possível adicionar o cliente.'), 'error');
    } finally {
      setJoiningClosedSalon(false);
    }
  };

  const handleAddDependent = async (name: string, whatsapp: string, serviceId: string) => {
    if (!dependentResponsible?.customerId) return;
    await joinQueue(name, whatsapp, serviceId, {
      additionalPerson: true,
      responsibleSessionId: dependentResponsible.customerId,
    });
    showToast(`${name} adicionado como dependente de ${dependentResponsible.customerName}.`);
    setDependentResponsible(null);
  };

  const handleConfirmReturnToQueue = async (insertAt: number) => {
    if (!returnToQueueItem) return;
    setReturningToQueue(true);
    try {
      await updateQueueStatus(returnToQueueItem.id, 'waiting', { insertAt });
      showToast(`${returnToQueueItem.customerName} voltou para a fila.`, 'bot');
      setReturnToQueueItem(null);
    } catch (err) {
      showToast(getErrorMessage(err, 'Não foi possível devolver à fila.'), 'bot');
    } finally {
      setReturningToQueue(false);
    }
  };

  return {
    joinedCount,
    showClosedSalonModal,
    setShowClosedSalonModal,
    pendingJoin,
    setPendingJoin,
    joiningClosedSalon,
    dependentResponsible,
    setDependentResponsible,
    returnToQueueItem,
    setReturnToQueueItem,
    returningToQueue,
    handleJoinQueue,
    handleAddWhileClosed,
    handleAddDependent,
    handleConfirmReturnToQueue,
  };
}
