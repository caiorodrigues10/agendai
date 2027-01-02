import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  ReactNode,
} from 'react';
import { barbershopApi } from '../infra/barbershopApi';
import {
  StaffMember,
  Service,
  ShopSettings,
  FeedPost,
  OperationMode,
  OpeningMode,
  ManualShopStatus,
  ShopOpenState,
} from '../types';
import { mapScheduleFromApi, mapStaffFromApi } from '../utils/schedulingUtils';
import { useBarbershopFilters } from './BarbershopFiltersContext';
import { useAuth } from './AuthContext';
import { logger } from '../utils/logger';
import type { ShopStatusPayload } from '../infra/barbershopApi';

export interface BarbershopContextValue {
  loading: boolean;
  services: Service[];
  updateServiceCategory: (id: string, name: string | null) => void;
  staff: StaffMember[];
  settings: ShopSettings | null;
  feed: FeedPost[];
  feedError: string | null;
  setSettings: (settings: ShopSettings) => Promise<void>;
  /** PATCH só das redes sociais (perfil público) + refresh do estado local. */
  setSocialLinks: (
    links: import('../utils/socialLinks').SocialLinks | null
  ) => Promise<import('../utils/socialLinks').SocialLinks | null>;
  /**
   * Atualiza a chave do dono das imagens de referência (ligar/desligar) e
   * espelha no estado local — o bloco "Referências" some/volta na hora.
   */
  setReferenceImagesConfig: (config: import('../types').ReferenceImagesConfig) => void;
  setOperationMode: (mode: OperationMode) => Promise<void>;
  setOpeningMode: (mode: OpeningMode) => Promise<void>;
  setManualStatus: (status: ManualShopStatus) => Promise<void>;
  setQueueClosed: (closed: boolean) => Promise<void>;
  addService: (data: Omit<Service, 'id'>) => Promise<Service>;
  editService: (id: string, data: Omit<Service, 'id'>) => Promise<Service>;
  uploadServiceImage: (id: string, file: File) => Promise<void>;
  deleteService: (id: string) => Promise<void>;
  updateTeam: (team: StaffMember[]) => Promise<void>;
  addPost: (post: FeedPost) => Promise<void>;
  deletePost: (id: string) => Promise<void>;
  likePost: (id: string) => Promise<void>;
  isShopOpen: () => boolean;
  isQueueClosed: () => boolean;
  getTodayScheduleDisplay: () => string;
}

// Exportado cru (sem o throw do useBarbershop) para hooks de vocabulário
// funcionarem também fora do provider — com fallback para o default.
export const BarbershopContext = createContext<BarbershopContextValue | undefined>(undefined);

export function isShopStaffRole(role?: string) {
  const normalized = (role || '').toUpperCase();
  return normalized === 'OWNER' || normalized === 'EMPLOYEE';
}

export const BarbershopProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { barbershopId, setBarbershopId } = useBarbershopFilters();
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [settings, setSettingsState] = useState<ShopSettings | null>(null);
  const [feed, setFeed] = useState<FeedPost[]>([]);
  const [feedError, setFeedError] = useState<string | null>(null);
  const shopRevision = useRef(0);
  useEffect(() => {
    // Invalida também as gravações pendentes ao sair da unidade ou trocar de conta.
    return () => { shopRevision.current += 1; };
  }, [barbershopId, user?.id, user?.barbershopId]);

  // Owner/employee always bind to their own tenant — never pick the first public shop.
  useEffect(() => {
    if (authLoading) return;

    if (user?.barbershopId && isShopStaffRole(user.role)) {
      if (barbershopId !== user.barbershopId) {
        setBarbershopId(user.barbershopId);
      }
      return;
    }

    // Anonymous / master: do not auto-select a shop here.
    // PublicHome sets barbershopId from the URL; staff pages require a tenant.
  }, [user, authLoading, barbershopId, setBarbershopId]);

  useEffect(() => {
    // A resposta de uma unidade anterior não pode substituir os dados da conta atual.
    let active = true;
    const load = async () => {
      if (authLoading) {
        setLoading(true);
        return;
      }

      // Limpa a unidade anterior antes de aguardar a sincronização ou carregar a nova.
      setSettingsState(null);
      setServices([]);
      setStaff([]);
      setFeed([]);
      setFeedError(null);
      if (user?.barbershopId && isShopStaffRole(user.role) && user.barbershopId !== barbershopId) {
        setLoading(true);
        return;
      }

      if (!barbershopId) {
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const settle = <T,>(promise: Promise<T>, message: string, fallback: T): Promise<T> =>
          promise.catch(e => {
            logger.error(message, e);
            return fallback;
          });

        const feedRequest = barbershopApi.listFeed(barbershopId).catch(error => {
          logger.error('Falha ao carregar feed', error);
          if (active) setFeedError('Não foi possível carregar as publicações do feed.');
          return [];
        });

        const [servicesData, staffData, feedData, shopData, scheduleData] = await Promise.all([
          settle(barbershopApi.listServices(barbershopId), 'Falha ao carregar serviços', []),
          settle(barbershopApi.listStaff(barbershopId), 'Falha ao carregar equipe', []),
          feedRequest,
          settle(
            barbershopApi.getBarbershop(barbershopId) as Promise<{
              name?: string;
              whatsapp?: string;
              address?: string | null;
              city?: string | null;
              logoUrl?: string | null;
              googleReviewUrl?: string | null;
              latitude?: number | null;
              longitude?: number | null;
              operationMode?: OperationMode;
              openingMode?: OpeningMode;
              businessSegment?: import('../types').BusinessSegment;
              targetAudience?: import('../types').TargetAudience | null;
              manualStatus?: ManualShopStatus;
              openState?: ShopOpenState;
              socialLinks?: import('../utils/socialLinks').SocialLinks | null;
              practiceAreas?: string[];
              oabRegistration?: string | null;
              referenceImages?: import('../types').ReferenceImagesConfig | null;
            } | null>,
            'Falha ao carregar configurações do estabelecimento',
            null
          ),
          settle(
            barbershopApi.getSchedule(barbershopId) as Promise<
              | { dayOfWeek: number; isOpen: boolean; openTime: string; closeTime: string }[]
              | {
                schedule?: {
                  dayOfWeek: number;
                  isOpen: boolean;
                  openTime: string;
                  closeTime: string;
                }[];
              }
              | null
            >,
            'Falha ao carregar horários',
            null
          ),
        ]);

        if (!active) return;
        setServices(Array.isArray(servicesData) ? (servicesData as Service[]) : []);
        setStaff(
          Array.isArray(staffData)
            ? (staffData as Record<string, unknown>[]).map(mapStaffFromApi)
            : []
        );
        setFeed(Array.isArray(feedData) ? (feedData as FeedPost[]) : []);

        const schedule = mapScheduleFromApi(
          Array.isArray(scheduleData) ? scheduleData : scheduleData?.schedule
        );

        if (shopData) {
          setSettingsState({
            shopName: shopData.name ?? 'Salão',
            whatsapp: shopData.whatsapp ?? '',
            address: shopData.address ?? undefined,
            city: shopData.city ?? undefined,
            latitude: shopData.latitude ?? undefined,
            longitude: shopData.longitude ?? undefined,
            operationMode: shopData.operationMode ?? 'HYBRID',
            openingMode: shopData.openingMode ?? 'SCHEDULE',
            businessSegment: shopData.businessSegment ?? 'OTHER',
            targetAudience: shopData.targetAudience ?? null,
            manualStatus: shopData.manualStatus ?? 'AUTO',
            openState: shopData.openState,
            schedule,
            logoUrl: shopData.logoUrl ?? undefined,
            googleReviewUrl: shopData.googleReviewUrl ?? undefined,
            socialLinks: shopData.socialLinks ?? null,
            practiceAreas: shopData.practiceAreas ?? [],
            oabRegistration: shopData.oabRegistration ?? null,
            // Config das imagens de referência (fonte única: o backend).
            // `enabled === false` ⇒ o bloco não é renderizado e nenhuma
            // chamada de rede de referência é feita.
            referenceImages: shopData.referenceImages ?? null,
          });
        } else {
          setSettingsState(null);
        }
      } catch (e) {
        if (!active) return;
        logger.error('Falha ao carregar dados do salão', e);
        setServices([]);
        setStaff([]);
        setFeed([]);
        setSettingsState(null);
      }

      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [barbershopId, authLoading, user]);

  const setSettings = async (newSettings: ShopSettings) => {
    if (!barbershopId) return;
    const revision = shopRevision.current;
    const shopPayload: Record<string, string | number | null | undefined | string[]> = {
      name: newSettings.shopName,
      whatsapp: newSettings.whatsapp,
      address: newSettings.address,
      city: newSettings.city,
    };
    if (newSettings.logoUrl && !newSettings.logoUrl.startsWith('data:')) {
      shopPayload.logoUrl = newSettings.logoUrl;
    }
    const cityChanged =
      (newSettings.city || '').trim().toLowerCase() !== (settings?.city || '').trim().toLowerCase();
    const missingCoords = newSettings.latitude == null || newSettings.longitude == null;
    if (!cityChanged && !missingCoords) {
      shopPayload.latitude = newSettings.latitude;
      shopPayload.longitude = newSettings.longitude;
    }
    if (newSettings.businessSegment) shopPayload.businessSegment = newSettings.businessSegment;
    if (newSettings.targetAudience !== undefined) {
      shopPayload.targetAudience = newSettings.targetAudience;
    }
    if (newSettings.practiceAreas !== undefined) {
      shopPayload.practiceAreas = newSettings.practiceAreas;
    }
    if (newSettings.oabRegistration !== undefined) {
      shopPayload.oabRegistration = newSettings.oabRegistration;
    }
    const updated = await barbershopApi.updateBarbershop(barbershopId, shopPayload);
    await barbershopApi.updateSchedule(barbershopId, newSettings.schedule);
    if (revision !== shopRevision.current) return;
    setSettingsState({
      ...newSettings,
      whatsapp: updated.whatsapp ?? newSettings.whatsapp,
      // O backend normaliza o par (PETSHOP zera o público): o estado local
      // espelha o que voltou, não o que foi enviado.
      targetAudience: updated.targetAudience ?? null,
      practiceAreas: updated.practiceAreas ?? newSettings.practiceAreas ?? [],
      oabRegistration: updated.oabRegistration ?? null,
      city: updated.city ?? newSettings.city,
      latitude: updated.latitude ?? undefined,
      longitude: updated.longitude ?? undefined,
    });
  };

  /**
   * Salva só as redes sociais (PATCH dedicado) e devolve o mapa canônico que
   * voltou do backend — o formulário e o perfil público passam a espelhá-lo.
   */
  const setSocialLinks = async (links: import('../utils/socialLinks').SocialLinks | null) => {
    if (!barbershopId) return null;
    const updated = await barbershopApi.updateBarbershop(barbershopId, { socialLinks: links });
    const saved = updated?.socialLinks ?? null;
    setSettingsState(prev => (prev ? { ...prev, socialLinks: saved } : prev));
    return saved;
  };

  /**
   * Chave do dono das imagens de referência: o PATCH dedicado já devolve a
   * config resolvida — o estado local passa a espelhar o servidor.
   */
  const setReferenceImagesConfig = (config: import('../types').ReferenceImagesConfig) => {
    setSettingsState(prev => (prev ? { ...prev, referenceImages: config } : prev));
  };

  const setOperationMode = async (mode: import('../types').OperationMode) => {
    if (!barbershopId || !settings) return;
    const prev = settings.operationMode;
    setSettingsState({ ...settings, operationMode: mode });
    try {
      await barbershopApi.updateOperationMode(barbershopId, mode);
    } catch {
      setSettingsState({ ...settings, operationMode: prev ?? 'HYBRID' });
      throw new Error('Não foi possível alterar o modo de atendimento.');
    }
  };

  const applyShopStatus = (payload: ShopStatusPayload) => {
    setSettingsState(prev =>
      prev
        ? {
          ...prev,
          openingMode: payload.openingMode,
          manualStatus: payload.manualStatus,
          openState: payload.openState,
        }
        : prev
    );
  };

  const setOpeningMode = async (mode: OpeningMode) => {
    if (!barbershopId || !settings) return;
    const prev = settings.openingMode;
    setSettingsState({ ...settings, openingMode: mode });
    try {
      await barbershopApi.updateBarbershop(barbershopId, { openingMode: mode });
      const shop = await barbershopApi.getBarbershop(barbershopId);
      setSettingsState(current =>
        current
          ? {
            ...current,
            openingMode: shop.openingMode ?? mode,
            manualStatus: shop.manualStatus ?? current.manualStatus,
            openState: shop.openState ?? current.openState,
          }
          : current
      );
    } catch {
      setSettingsState({ ...settings, openingMode: prev ?? 'SCHEDULE' });
      throw new Error('Não foi possível alterar o modo de abertura.');
    }
  };

  const setManualStatus = async (status: ManualShopStatus) => {
    if (!barbershopId) return;
    const payload = await barbershopApi.setManualStatus(barbershopId, status);
    applyShopStatus(payload);
  };

  const setQueueClosed = async (closed: boolean) => {
    if (!barbershopId) return;
    const payload = await barbershopApi.setQueueStatus(barbershopId, closed);
    applyShopStatus(payload);
  };

  const addService = async (data: Omit<Service, 'id'>) => {
    if (!barbershopId) throw new Error('Selecione um estabelecimento.');
    const newService = await barbershopApi.addService({ ...data, barbershopId });
    setServices(prev => [...prev, newService]);
    return newService;
  };

  const editService = async (id: string, data: Omit<Service, 'id'>) => {
    const updated = await barbershopApi.updateService(id, data);
    setServices(prev => prev.map(s => (s.id === id ? updated : s)));
    return updated;
  };

  const uploadServiceImage = async (id: string, file: File) => {
    const { imageUrl } = await barbershopApi.uploadServiceImage(id, file);
    setServices(prev => prev.map(service => service.id === id ? { ...service, imageUrl } : service));
  };

  const deleteService = async (id: string) => {
    await barbershopApi.deleteService(id);
    setServices(prev => prev.filter(s => s.id !== id));
  };

  // Outra tela mudou a equipe (ex.: quem atende cada modalidade): recarrega sem F5.
  useEffect(() => {
    if (!barbershopId) return;
    let active = true;
    const reload = () => {
      barbershopApi
        .listStaff(barbershopId)
        .then(data => {
          if (active && Array.isArray(data)) setStaff((data as Record<string, unknown>[]).map(mapStaffFromApi));
        })
        .catch(() => undefined);
    };
    window.addEventListener('agendai:staff-changed', reload);
    return () => {
      active = false;
      window.removeEventListener('agendai:staff-changed', reload);
    };
  }, [barbershopId]);

  const updateTeam = async (team: StaffMember[]) => {
    if (!barbershopId) return;
    const revision = shopRevision.current;
    const currentIds = new Set(staff.map(member => member.id));
    const newIds = new Set(team.map(member => member.id));
    const toAdd = team.filter(member => !currentIds.has(member.id));
    const toRemove = staff.filter(member => !newIds.has(member.id));
    const toUpdate = team.filter(member => {
      if (!currentIds.has(member.id)) return false;
      const old = staff.find(s => s.id === member.id);
      if (!old) return false;
      const extra = member as StaffMember & { cpf?: string };
      return (
        JSON.stringify(old.permissions) !== JSON.stringify(member.permissions) ||
        old.name !== member.name ||
        old.email !== member.email ||
        old.phone !== member.phone ||
        Boolean(extra.cpf) ||
        Boolean(member.password)
      );
    });
    // Ordem manual: só dos membros que continuam; membro novo entra no fim.
    const keptOrder = team.filter(member => currentIds.has(member.id)).map(member => member.id);
    const previousOrder = staff.filter(member => newIds.has(member.id)).map(member => member.id);
    const orderChanged =
      toAdd.length === 0 && keptOrder.length > 1 && keptOrder.join('|') !== previousOrder.join('|');
    await Promise.all([
      ...toAdd.map(member =>
        barbershopApi.addStaff({
          name: member.name,
          email: member.email,
          password: member.password,
          phone: member.phone ?? undefined,
          cpf: (member as StaffMember & { cpf?: string }).cpf,
          role: 'EMPLOYEE',
          barbershopId,
          permissions: member.permissions,
        })
      ),
      ...toRemove.map(member => barbershopApi.deleteStaff(member.id)),
      ...toUpdate.map(member => {
        const old = staff.find(s => s.id === member.id);
        const extra = member as StaffMember & { cpf?: string };
        return barbershopApi.updateStaff(member.id, {
          permissions: member.permissions,
          ...(old && old.name !== member.name ? { name: member.name } : {}),
          ...(old && old.email !== member.email ? { email: member.email } : {}),
          ...(old && member.phone && old.phone !== member.phone ? { phone: member.phone } : {}),
          ...(extra.cpf ? { cpf: extra.cpf } : {}),
          ...(member.password ? { password: member.password } : {}),
        });
      }),
    ]);
    if (orderChanged) await barbershopApi.reorderStaff(keptOrder);
    if (revision !== shopRevision.current) return;
    const staffData = await barbershopApi.listStaff(barbershopId);
    if (revision !== shopRevision.current) return;
    setStaff(
      Array.isArray(staffData) ? (staffData as Record<string, unknown>[]).map(mapStaffFromApi) : []
    );
  };

  const addPost = async (post: FeedPost) => {
    if (!barbershopId) return;
    const created = await barbershopApi.addPost({ ...post, barbershopId });
    setFeed(prev => [created, ...prev]);
  };

  const deletePost = async (id: string) => {
    await barbershopApi.deletePost(id);
    setFeed(prev => prev.filter(p => p.id !== id));
  };

  const likePost = async (id: string) => {
    const post = feed.find(p => p.id === id);
    if (!post) return;
    const updated = await barbershopApi.updatePost(id, { likes: post.likes + 1 } as Parameters<
      typeof barbershopApi.updatePost
    >[1]);
    setFeed(prev => prev.map(p => (p.id === id ? updated : p)));
  };

  const isShopOpen = () => {
    if (settings?.openState) return settings.openState.open;
    if (!settings?.schedule?.length) return false;
    const now = new Date();
    const dayIndex = now.getDay();
    const today = settings.schedule[dayIndex];
    const yesterday = settings.schedule[(dayIndex + 6) % 7];
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const toMinutes = (time: string) => {
      const [hour, minute] = time.split(':').map(Number);
      return hour * 60 + minute;
    };

    // Madrugada herdada do expediente de ontem (ex.: ontem 09:00–01:00).
    if (yesterday?.isOpen) {
      const yesterdayOpen = toMinutes(yesterday.openTime);
      const yesterdayClose = toMinutes(yesterday.closeTime);
      if (
        Number.isFinite(yesterdayOpen) &&
        Number.isFinite(yesterdayClose) &&
        yesterdayClose < yesterdayOpen &&
        currentMinutes < yesterdayClose
      ) {
        return true;
      }
    }

    if (!today?.isOpen) return false;
    const openMinutes = toMinutes(today.openTime);
    const closeMinutes = toMinutes(today.closeTime);
    if (!Number.isFinite(openMinutes) || !Number.isFinite(closeMinutes)) return true;
    // Expediente que passa da meia-noite vale até 24:00 hoje (o resto é a madrugada de amanhã).
    if (closeMinutes < openMinutes) return currentMinutes >= openMinutes;
    return currentMinutes >= openMinutes && currentMinutes < closeMinutes;
  };

  const isQueueClosed = () => Boolean(settings?.openState?.queueClosed);

  const getTodayScheduleDisplay = () => {
    if (!settings?.schedule?.length) return '';
    const day = new Date().getDay();
    const today = settings.schedule[day];
    if (!today?.isOpen) return 'Fechado hoje';
    return `${today.openTime} - ${today.closeTime}`;
  };

  const value = useMemo(
    () => ({
      loading,
      services,
      staff,
      settings,
      feed,
      feedError,
      setSettings,
      setSocialLinks,
      setReferenceImagesConfig,
      setOperationMode,
      setOpeningMode,
      setManualStatus,
      setQueueClosed,
      updateServiceCategory: (id: string, name: string | null) =>
        setServices(items =>
          items.map(service =>
            service.categoryId === id
              ? { ...service, categoryId: name === null ? null : id, categoryName: name }
              : service
          )
        ),
      addService,
      uploadServiceImage,
      editService,
      deleteService,
      updateTeam,
      addPost,
      deletePost,
      likePost,
      isShopOpen,
      isQueueClosed,
      getTodayScheduleDisplay,
    }),
    [loading, services, staff, settings, feed, feedError]
  );

  return <BarbershopContext.Provider value={value}>{children}</BarbershopContext.Provider>;
};

export const useBarbershop = () => {
  const ctx = useContext(BarbershopContext);
  if (!ctx) throw new Error('useBarbershop must be used within BarbershopProvider');
  return ctx;
};
