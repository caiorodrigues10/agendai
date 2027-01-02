import type { AreaTab } from '../features/shop/queueAreas';
import type { ReactNode } from 'react';
import type { useAuth } from '../contexts/AuthContext';
import type { useBarbershop } from '../contexts/BarbershopContext';
import type { useBarbershopFilters } from '../contexts/BarbershopFiltersContext';
import type { usePermissions } from '../hooks/usePermissions';
import type { useScheduling } from '../contexts/SchedulingContext';

type Auth = ReturnType<typeof useAuth>;
type Barbershop = ReturnType<typeof useBarbershop>;
type Scheduling = ReturnType<typeof useScheduling>;

/** Dados e ações do painel repassados aos grupos de abas do dashboard. */
export interface StaffDashboardTabContext {
  user: Auth['user'];
  updateUserAvatar: Auth['updateUserAvatar'];
  services: Barbershop['services'];
  settings: Barbershop['settings'];
  staff: Barbershop['staff'];
  feed: Barbershop['feed'];
  addService: Barbershop['addService'];
  editService: Barbershop['editService'];
  deleteService: Barbershop['deleteService'];
  setSettings: Barbershop['setSettings'];
  updateTeam: Barbershop['updateTeam'];
  deletePost: Barbershop['deletePost'];
  likePost: Barbershop['likePost'];
  queue: Scheduling['queue'];
  availability: Scheduling['availability'];
  bookAppointment: Scheduling['bookAppointment'];
  deleteHistoryItem: Scheduling['deleteHistoryItem'];
  barbershopId: ReturnType<typeof useBarbershopFilters>['barbershopId'];
  hasDashboard: boolean;
  isOwnerOrAdmin: boolean;
  hasPermission: ReturnType<typeof usePermissions>['hasPermission'];
  businessSegment: NonNullable<Barbershop['settings']>['businessSegment'] | null;
  operationMode: NonNullable<Barbershop['settings']>['operationMode'];
  showToast: (message: string, type?: 'success' | 'bot' | 'error') => void;
  openPanelArea: (destination: string) => void;
  navigateTab: (tab: string) => void;
  onJoinQueue: (
    name: string,
    whatsapp: string,
    serviceId: string,
    isManualEntry?: boolean,
    petId?: string
  ) => Promise<void>;
  onOnboardingCompleted: () => void | Promise<void>;
  setupProgress: number;
  setupPending: boolean;
  setupClosed: boolean;
  setupLoaded: boolean;
  queueList: (area: AreaTab) => ReactNode;
  joinedCount: number;
  peopleWaiting: number;
  financeView: string;
  supportView: string | undefined;
  postsEnabled: boolean;
}

export interface StaffDashboardTabGroupProps {
  activeTab: string;
  dashboard: StaffDashboardTabContext;
}
