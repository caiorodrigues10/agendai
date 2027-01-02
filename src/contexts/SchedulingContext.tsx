import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef,
  ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import { Appointment, QueueItem, AIInsight } from '../types';
import { schedulingApi, QueueUpdatePayload } from '../infra/schedulingApi';
import { ApiError } from '../infra/apiClient';
import { authStorage } from '../infra/authStorage';
import { useSchedulingRealtime } from './scheduling/useSchedulingRealtime';
import {
  defaultAppointmentRange,
  loadAppointmentPages,
  type AppointmentRange,
} from './scheduling/appointmentPages';
import { useBarbershopFilters } from './BarbershopFiltersContext';
import { useAuth } from './AuthContext';
import { getQueueInsight } from '../services/geminiService';
import { useBarbershop } from './BarbershopContext';
import type { AppointmentFormData } from '../schemas';
import {
  AvailabilitySlot,
  availabilityKey,
  mapAppointmentFromApi,
  formatDateISO,
} from '../utils/schedulingUtils';
import { logger } from '../utils/logger';
import { readClientId } from '../utils/clientIdStorage';
import { getErrorMessage } from '../utils/errorMessage';

export type ResourceStatus = 'idle' | 'loading' | 'ready' | 'error';

interface SchedulingContextValue {
  loading: boolean;
  queue: QueueItem[];
  queueState: ResourceStatus;
  queueError: string | null;
  queueStale: boolean;
  appointments: Appointment[];
  appointmentsState: ResourceStatus;
  appointmentsError: string | null;
  appointmentsRetryAfter: number | null;
  appointmentsStale: boolean;
  appointmentsTruncated: boolean;
  availability: AvailabilitySlot[];
  availabilityState: ResourceStatus;
  availabilityError: string | null;
  /** Dia + profissional a que `availability` pertence (`availabilityKey`). `null` = nada carregado. */
  availabilityKey: string | null;
  availabilityStale: boolean;
  aiInsight: AIInsight | null;
  clientId: string;
  completedCount: number;
  joinQueue: (
    name: string,
    whatsapp: string,
    serviceId: string,
    opts?: { additionalPerson?: boolean; responsibleSessionId?: string; petId?: string }
  ) => Promise<void>;
  leaveQueue: (id: string) => Promise<void>;
  updateQueueStatus: (
    id: string,
    status: QueueItem['status'],
    extras?: {
      insertAt?: number;
      paymentMethod?: 'pix' | 'credit_card' | 'debit_card' | 'fiado';
      commissionSplits?: { professionalId: string; percentage: number }[];
      retailSale?: import('../infra/productsApi').RetailSalePayload;
      procedure?: {
        title: string;
        formula?: string;
        details?: string;
        serviceName?: string;
        professionalName?: string;
      };
    }
  ) => Promise<void>;
  deleteHistoryItem: (id: string) => Promise<void>;
  bookAppointment: (data: AppointmentFormData) => Promise<void>;
  bookAppointmentPublic: (data: AppointmentFormData) => Promise<unknown>;
  /** Cancela pelo painel (motivo opcional) e avisa o cliente por WhatsApp. */
  cancelAppointment: (id: string, reason?: string) => Promise<void>;
  rescheduleAppointment: (
    id: string,
    change: { date: string; time: string; staffId?: string }
  ) => Promise<void>;
  markAppointmentNoShow: (id: string) => Promise<void>;
  checkInAppointment: (appt: Appointment) => Promise<void>;
  refreshQueue: () => Promise<void>;
  refreshAppointments: (date?: string, options?: { silent?: boolean }) => Promise<void>;
  loadAvailability: (date: string, staffId?: string) => Promise<void>;
}

const SchedulingContext = createContext<SchedulingContextValue | undefined>(undefined);

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

function sameSnapshot(a: unknown, b: unknown): boolean {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

export const SchedulingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  const { barbershopId } = useBarbershopFilters();
  const { user } = useAuth();
  const { services } = useBarbershop();
  const [loading, setLoading] = useState(true);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [queueState, setQueueState] = useState<ResourceStatus>('idle');
  const [queueError, setQueueError] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [appointmentsState, setAppointmentsState] = useState<ResourceStatus>('idle');
  const [appointmentsError, setAppointmentsError] = useState<string | null>(null);
  const [appointmentsRetryAfter, setAppointmentsRetryAfter] = useState<number | null>(null);
  const [appointmentsTruncated, setAppointmentsTruncated] = useState(false);
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const [availabilityState, setAvailabilityState] = useState<ResourceStatus>('idle');
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [loadedAvailabilityKey, setLoadedAvailabilityKey] = useState<string | null>(null);
  const [aiInsight, setAiInsight] = useState<AIInsight | null>(null);
  const [clientId] = useState(readClientId);
  const [completedCount, setCompletedCount] = useState(0);
  const shouldPoll = pathname.startsWith('/app') || pathname.startsWith('/queue');
  const needsQueueHistory = pathname.startsWith('/app/reports');
  const lastAppointmentQueryRef = useRef<AppointmentRange | null>(null);
  const appointmentsInFlight = useRef<string | null>(null);

  // Corrida/cancelamento: cada ciclo incrementa o requestId e aborta o fetch anterior.
  // Respostas antigas são descartadas (não setam estado) e aborts são ignorados.
  const queueRequestIdRef = useRef(0);
  const queueAbortRef = useRef<AbortController | null>(null);
  const appointmentsRequestIdRef = useRef(0);
  const appointmentsAbortRef = useRef<AbortController | null>(null);
  const availabilityRequestIdRef = useRef(0);
  const availabilityAbortRef = useRef<AbortController | null>(null);

  // Has-data refs p/ calcular stale sem depender dos arrays nas callbacks.
  const queueHasDataRef = useRef(false);
  const appointmentsHasDataRef = useRef(false);
  useEffect(() => {
    queueHasDataRef.current = queue.length > 0;
  }, [queue]);
  useEffect(() => {
    appointmentsHasDataRef.current = appointments.length > 0;
  }, [appointments]);

  // Troca de salão: aborta fetches em voo, descarta a última consulta da agenda
  // e reseta os recursos (o efeito principal recarrega tudo em seguida).
  useEffect(() => {
    lastAppointmentQueryRef.current = null;
    queueAbortRef.current?.abort();
    appointmentsAbortRef.current?.abort();
    availabilityAbortRef.current?.abort();
    queueRequestIdRef.current += 1;
    appointmentsRequestIdRef.current += 1;
    availabilityRequestIdRef.current += 1;
    setCompletedCount(0);
    setAiInsight(null);
    setQueue([]);
    setQueueState('idle');
    setQueueError(null);
    setAppointments([]);
    setAppointmentsState('idle');
    setAppointmentsError(null);
    setAppointmentsRetryAfter(null);
    setAppointmentsTruncated(false);
    setAvailability([]);
    setLoadedAvailabilityKey(null);
    setAvailabilityState('idle');
    setAvailabilityError(null);
  }, [barbershopId]);

  const loadAvailability = useCallback(
    async (date: string, staffId?: string, options?: { silent?: boolean }) => {
      if (!barbershopId) return;
      const requestId = ++availabilityRequestIdRef.current;
      availabilityAbortRef.current?.abort();
      const controller = new AbortController();
      availabilityAbortRef.current = controller;
      if (!options?.silent) {
        setAvailabilityState('loading');
        setAvailabilityError(null);
      }
      try {
        const slots = await schedulingApi.getAvailability(
          barbershopId,
          date,
          staffId,
          controller.signal
        );
        if (requestId !== availabilityRequestIdRef.current) return;
        setAvailability(Array.isArray(slots) ? slots : []);
        setLoadedAvailabilityKey(availabilityKey(date, staffId));
        setAvailabilityState('ready');
        setAvailabilityError(null);
      } catch (error) {
        if (requestId !== availabilityRequestIdRef.current || isAbortError(error)) return;
        if (options?.silent) return; // polling: mantém dados anteriores (stale via estado)
        logger.error('Falha ao carregar disponibilidade', error);
        setAvailabilityState('error');
        setAvailabilityError(getErrorMessage(error, 'Não foi possível carregar os horários.'));
        // Regra de ouro: nunca zera os dados — o stale é derivado de hasData + erro.
      }
    },
    [barbershopId]
  );

  const refreshQueue = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!barbershopId) return;
      const requestId = ++queueRequestIdRef.current;
      queueAbortRef.current?.abort();
      const controller = new AbortController();
      queueAbortRef.current = controller;
      if (!options?.silent) {
        setQueueState('loading');
        setQueueError(null);
      }
      try {
        const queueData = (await schedulingApi.listQueue(
          barbershopId,
          clientId,
          controller.signal
        )) as QueueItem[];
        if (needsQueueHistory && authStorage.getAccessToken()) {
          for (let page = 1; page <= 5; page++) {
            const history = await schedulingApi.listQueue(
              barbershopId,
              undefined,
              controller.signal,
              page
            );
            if (controller.signal.aborted) return;
            queueData.push(...history);
            if (history.length < 100) break;
          }
        }
        if (requestId !== queueRequestIdRef.current) return;
        setQueue(prev => (sameSnapshot(prev, queueData) ? prev : queueData));
        setQueueState('ready');
        setQueueError(null);
      } catch (error) {
        if (requestId !== queueRequestIdRef.current || isAbortError(error)) return;
        if (options?.silent) {
          // Fetch silencioso (WS/poll) falho: marca erro sem apagar conteúdo.
          if (queueHasDataRef.current) {
            setQueueState('error');
            setQueueError(getErrorMessage(error, 'Falha ao atualizar a fila.'));
          }
          return;
        }
        logger.error('Falha ao carregar fila', error);
        setQueueState('error');
        setQueueError(getErrorMessage(error, 'Não foi possível carregar a fila.'));
      }
    },
    [barbershopId, clientId, needsQueueHistory]
  );

  const refreshAppointments = useCallback(
    async (date?: string, options?: { silent?: boolean }) => {
      if (!barbershopId) return;
      if (!authStorage.getAccessToken()) return;
      const range = date
        ? { date }
        : (lastAppointmentQueryRef.current ?? defaultAppointmentRange());
      const queryKey = JSON.stringify([barbershopId, range]);
      if (options?.silent && appointmentsInFlight.current === queryKey) return;
      appointmentsInFlight.current = queryKey;
      const requestId = ++appointmentsRequestIdRef.current;
      appointmentsAbortRef.current?.abort();
      const controller = new AbortController();
      appointmentsAbortRef.current = controller;
      if (!options?.silent) {
        setAppointmentsState('loading');
        setAppointmentsError(null);
        setAppointmentsRetryAfter(null);
      }
      try {
        lastAppointmentQueryRef.current = range;
        const result = await loadAppointmentPages(barbershopId, range, controller.signal);
        if (!result || requestId !== appointmentsRequestIdRef.current) return;
        setAppointmentsTruncated(result.truncated);
        setAppointments(prev =>
          sameSnapshot(prev, result.appointments) ? prev : result.appointments
        );
        setAppointmentsState('ready');
        setAppointmentsError(null);
      } catch (error) {
        if (requestId !== appointmentsRequestIdRef.current || isAbortError(error)) return;
        const retryAfter =
          error instanceof ApiError && typeof error.retryAfter === 'number'
            ? error.retryAfter
            : null;
        if (options?.silent) {
          if (appointmentsHasDataRef.current) {
            setAppointmentsState('error');
            setAppointmentsError(getErrorMessage(error, 'Falha ao atualizar a agenda.'));
            setAppointmentsRetryAfter(retryAfter);
          }
          return;
        }
        logger.error('Falha ao carregar agenda', error);
        setAppointmentsState('error');
        setAppointmentsError(getErrorMessage(error, 'Não foi possível carregar a agenda.'));
        setAppointmentsRetryAfter(retryAfter);
      } finally {
        if (requestId === appointmentsRequestIdRef.current) appointmentsInFlight.current = null;
      }
    },
    [barbershopId]
  );

  useEffect(() => {
    if (!shouldPoll) return;
    if (!barbershopId) {
      setLoading(false);
      return;
    }

    let disposed = false;
    const initialQuery = lastAppointmentQueryRef.current;
    const initialAvailability = availabilityRequestIdRef.current;
    const load = async () => {
      setLoading(true);
      const queueRequest = refreshQueue();
      if (authStorage.getAccessToken()) {
        try {
          const metrics = await schedulingApi.getQueueMetrics(barbershopId);
          if (!disposed) setCompletedCount(metrics.completedCount);
        } catch (error) {
          if (!disposed) logger.error('Falha ao carregar métricas', error);
        }
        if (disposed) return;
        // Um evento de sincronização pode ter iniciado a consulta padrão nesse intervalo.
        // Somente uma escolha explícita de dia substitui a carga inicial.
        const currentQuery = lastAppointmentQueryRef.current;
        if (!currentQuery || initialQuery === currentQuery || !('date' in currentQuery)) {
          await refreshAppointments();
        }
      }

      await queueRequest;
      if (disposed) return;
      if (initialAvailability === availabilityRequestIdRef.current) {
        await loadAvailability(formatDateISO(new Date()));
      }
      if (!disposed) setLoading(false);
    };
    void load();
    return () => {
      disposed = true;
    };
  }, [barbershopId, refreshQueue, refreshAppointments, loadAvailability, shouldPoll]);

  useSchedulingRealtime({ barbershopId, shouldPoll, refreshQueue, refreshAppointments });

  useEffect(() => {
    if (!services.length || !shouldPoll) return;
    let disposed = false;
    const fetchInsight = async () => {
      const insight = await getQueueInsight(queue, services);
      if (!disposed) setAiInsight(insight);
    };
    void fetchInsight();
    const interval = setInterval(fetchInsight, 30000);
    return () => {
      disposed = true;
      clearInterval(interval);
    };
  }, [queue, services, shouldPoll]);

  const joinQueue = async (
    name: string,
    whatsapp: string,
    serviceId: string,
    opts?: { additionalPerson?: boolean; responsibleSessionId?: string; petId?: string }
  ) => {
    if (!barbershopId) return;
    const payload = {
      customerName: name,
      whatsapp,
      serviceId,
      barbershopId,
      ...(opts?.additionalPerson
        ? { responsibleSessionId: opts.responsibleSessionId ?? clientId }
        : { sessionId: clientId }),
      ...(opts?.petId ? { petId: opts.petId } : {}),
    };

    try {
      const newItem = await schedulingApi.joinQueue(payload);
      setQueue(prev => [...prev, newItem]);
    } catch (error) {
      logger.error('Falha ao entrar na fila', error);
      throw error;
    }
  };

  const leaveQueue = async (id: string) => {
    await schedulingApi.deleteQueueItem(id);
    setQueue(prev => prev.filter(item => item.id !== id));
    try {
      const metrics = await schedulingApi.getQueueMetrics(barbershopId);
      setCompletedCount(metrics.completedCount);
    } catch (e) {
      logger.error('Erro ao atualizar métricas após remoção', e);
    }
  };

  const updateQueueStatus = async (
    id: string,
    status: QueueItem['status'],
    extras?: {
      insertAt?: number;
      paymentMethod?: 'pix' | 'credit_card' | 'debit_card' | 'fiado';
      commissionSplits?: { professionalId: string; percentage: number }[];
      retailSale?: import('../infra/productsApi').RetailSalePayload;
      procedure?: {
        title: string;
        formula?: string;
        details?: string;
        serviceName?: string;
        professionalName?: string;
      };
    }
  ) => {
    const target = queue.find(item => item.id === id);
    if (!target) return;
    const payload: QueueUpdatePayload = { status };
    if (status === 'completed') {
      const service = services.find(s => s.id === target.serviceId);
      payload.finalPrice = (service?.price || 0) + (target.addonsTotal ?? 0);
      payload.completedBy = user?.id || undefined;
      payload.paymentMethod = extras?.paymentMethod;
      payload.commissionSplits = extras?.commissionSplits;
      payload.retailSale = extras?.retailSale;
      payload.procedure = extras?.procedure;
    }
    if (status === 'waiting' && extras?.insertAt != null) {
      payload.insertAt = extras.insertAt;
    }
    const updated = await schedulingApi.updateQueueItem(id, payload);
    setQueue(prev =>
      [...prev.map(item => (item.id === id ? updated : item))].sort(
        (a, b) => a.joinedAt - b.joinedAt
      )
    );

    if (status === 'completed') {
      try {
        const metrics = await schedulingApi.getQueueMetrics(barbershopId);
        setCompletedCount(metrics.completedCount);
      } catch (e) {
        logger.error('Erro ao atualizar contagem', e);
      }
    }
  };

  const deleteHistoryItem = async (id: string) => {
    await schedulingApi.deleteQueueItem(id);
    setQueue(prev => prev.filter(item => item.id !== id));
    try {
      const metrics = await schedulingApi.getQueueMetrics(barbershopId);
      setCompletedCount(metrics.completedCount);
    } catch (e) {
      logger.error('Erro ao atualizar métricas após remoção', e);
    }
  };

  const bookAppointment = async (data: AppointmentFormData) => {
    if (!barbershopId) return;
    const payload = {
      ...data,
      barbershopId,
      staffId: data.staffId === 'any' ? null : data.staffId,
    };
    const created = await schedulingApi.bookAppointment(payload);
    const mapped = mapAppointmentFromApi(created);
    setAppointments(prev => [...prev, mapped]);
    await loadAvailability(data.date, data.staffId !== 'any' ? data.staffId : undefined);
  };

  // Public booking (no auth) – used on the public barbershop page.
  const bookAppointmentPublic = useCallback(
    async (data: AppointmentFormData) => {
      if (!barbershopId) throw new Error('Estabelecimento não selecionado');

      const created = await schedulingApi.bookAppointmentPublic({
        ...data,
        barbershopId,
        staffId: data.staffId === 'any' ? null : data.staffId,
      });
      await loadAvailability(data.date, data.staffId !== 'any' ? data.staffId : undefined);
      return created;
    },
    [barbershopId, loadAvailability]
  );

  const cancelAppointment = async (id: string, reason?: string) => {
    await schedulingApi.cancelAppointment(id, reason);
    setAppointments(prev => prev.filter(a => a.id !== id));
  };

  const rescheduleAppointment = async (
    id: string,
    change: { date: string; time: string; staffId?: string }
  ) => {
    await schedulingApi.updateAppointment(id, change);
    setAppointments(prev =>
      prev.map(item =>
        item.id === id
          ? {
              ...item,
              date: change.date,
              time: change.time,
              staffId: change.staffId ?? item.staffId,
              // O nome antigo não vale se o profissional mudou.
              staffName:
                change.staffId && change.staffId !== item.staffId ? undefined : item.staffName,
            }
          : item
      )
    );
    void refreshAppointments(undefined, { silent: true });
  };

  const markAppointmentNoShow = async (id: string) => {
    await schedulingApi.updateAppointment(id, { status: 'NO_SHOW' });
    setAppointments(prev =>
      prev.map(item => (item.id === id ? { ...item, status: 'no_show' as const } : item))
    );
  };

  const checkInAppointment = async (appt: Appointment) => {
    await schedulingApi.checkInAppointment(appt.id);
    setAppointments(prev =>
      prev.map(a => (a.id === appt.id ? { ...a, status: 'checked_in' as const } : a))
    );
    await refreshQueue();
  };

  const value = useMemo(
    () => ({
      loading,
      queue,
      // stale: havia dados e o último fetch falhou (erro visível ou atualização silenciosa).
      queueState,
      queueError,
      queueStale: queue.length > 0 && queueState === 'error',
      appointments,
      appointmentsState,
      appointmentsError,
      appointmentsRetryAfter,
      appointmentsStale: appointments.length > 0 && appointmentsState === 'error',
      appointmentsTruncated,
      availability,
      availabilityState,
      availabilityError,
      availabilityKey: loadedAvailabilityKey,
      availabilityStale: availability.length > 0 && availabilityState === 'error',
      aiInsight,
      clientId,
      completedCount,
      joinQueue,
      leaveQueue,
      updateQueueStatus,
      deleteHistoryItem,
      bookAppointment,
      cancelAppointment,
      rescheduleAppointment,
      markAppointmentNoShow,
      checkInAppointment,
      refreshQueue,
      refreshAppointments,
      loadAvailability,
      bookAppointmentPublic,
    }),
    [
      loading,
      queue,
      queueState,
      queueError,
      appointments,
      appointmentsState,
      appointmentsError,
      appointmentsRetryAfter,
      appointmentsTruncated,
      availability,
      availabilityState,
      availabilityError,
      loadedAvailabilityKey,
      aiInsight,
      clientId,
      completedCount,
      refreshQueue,
      refreshAppointments,
      loadAvailability,
      bookAppointmentPublic,
    ]
  );

  return <SchedulingContext.Provider value={value}>{children}</SchedulingContext.Provider>;
};

export const useScheduling = () => {
  const ctx = useContext(SchedulingContext);
  if (!ctx) throw new Error('useScheduling must be used within SchedulingProvider');
  return ctx;
};
