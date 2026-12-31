import { apiClient, type HttpMethod } from './apiClient';
import { authStorage } from './authStorage';

export type LeadStatus = 'NEW' | 'SENT' | 'REPLIED' | 'OPTED_OUT' | 'INVALID';
export type CampaignStatus = 'DRAFT' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELED';

export interface OutreachOverview {
  activeCategory?: string;
  nextWindowAt?: string | null;
  utcOffsetHours?: number;
  runningCampaigns?: number;
  workerAlive?: boolean;
  webhookOk?: boolean | null;
  overrideMessage?: boolean;
  photoFailures?: number;
  lastInboundAt?: string | null;
  paused?: boolean;
  instance: { configured: boolean; instanceName: string | null; state: 'open' | 'connecting' | 'close' | 'unreachable' };
  limits: { sendDays?: number[]; dailyLimit: number; windowStartHour: number; windowEndHour: number };
  sentToday: number;
  leads: Partial<Record<LeadStatus, number>>;
}
export interface OutreachLead {
  category?: string;

  id: string;
  phone: string;
  name: string | null;
  source: string | null;
  status: LeadStatus;
  score?: number;
}

export type MinLevel = 1 | 2 | 3;
export interface Funnel {
  minLevel: MinLevel;
  counts: { certeira: number; provavel: number; semConfirmacao: number; fechado: number };
}
export interface OutreachCampaign {
  pendingCount?: number;
  sendingCount?: number;
  sentToday?: number;
  lastSentAt?: string | null;
  category?: string;
  id: string;
  name: string;
  status: CampaignStatus;
  startedAt?: string | null;
  pauseReason: string | null;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  skippedCount: number;
}
export interface OutreachRecipient {
  id: string;
  status: string;
  error: string | null;
  deliveredAt?: string | null;
  lead: { name: string | null; phone: string };
}
export interface ImportResult {
  imported: number;
  alreadyExisted: number;
  optedOutIgnored: number;
  invalid: number;
}
export interface Paged<T> {
  data: T[];
  meta: { page: number; limit: number; total: number };
}

const call = <T>(path: string, method: HttpMethod = 'GET', body?: unknown) =>
  apiClient<T>(`/api/admin/outreach${path}`, method, body, authStorage.getAccessToken() || '');
const data = <T>(path: string, method?: HttpMethod, body?: unknown) =>
  call<{ data: T }>(path, method, body).then((r) => r.data);

/** `channel` = categoria com número próprio; vazio = número principal. */
const on = (path: string, channel?: string) =>
  channel ? `${path}${path.includes('?') ? '&' : '?'}channel=${channel}` : path;

export interface OutreachCategory {
  ownNumber?: boolean;
  id: string;
  name: string;
  active: boolean;
  newCount?: number;
  running?: boolean;
  paused?: boolean;
}

export interface OutreachSettings {
  name?: string;
  firstMessage: string;
  followUpMessage: string;
  firstImage: string | null;
  secondImage?: string | null;
  extraImages: string[];
  overrideCampaigns: boolean;
  interestWords: string;
}

export interface QueueContact { id: string; name: string | null; phone: string }
export type DeliveryStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'ERROR';
export interface OutreachQueue {
  campaign: { id: string; name: string; category?: string } | null;
  nextAt: string | null;
  reason: string | null;
  pending: number;
  upcoming: (QueueContact & { eta: string })[];
  failures: (QueueContact & { error: string | null })[];
}

export interface NumberSummary {
  channel: string;
  state: OutreachOverview['instance']['state'];
  sentToday: number;
  dailyLimit: number;
  pending: number;
  failures: number;
  running: boolean;
  pauseReason: string | null;
}
export interface ManualSend {
  id: string;
  category: string;
  kind?: 'send' | 'test' | 'followUp' | 'photo' | 'recovered';
  phone: string;
  name: string | null;
  status: DeliveryStatus | 'REPLY' | 'OPTOUT';
  error: string | null;
  createdAt: string;
}

export interface ConnectionEvent { state: 'open' | 'close'; at: string; reason: string | null }

export interface HealthAlert { channel: string; kind: 'recovery' | 'risk'; message: string }

export interface CategoryLimit { limit: number | null; sentToday: number; effectiveLimit: number }

export interface SystemError { source: string; message: string; at: string; count: number }

export interface CategorySchedule { own: boolean; windowStartHour: number; windowEndHour: number; sendDays: number[] }

export interface FinderStatus {
  receita: { month: string | null; filesDone: number; files: number; linesRead: number; added: number; lastRunAt: number | null; error: string | null };
  map: { statesDone: number; lastRunAt: number | null };
  sites?: { read: number; added: number; lastRunAt: number | null };
  overture?: { release: string | null; filesDone: number; files: number; added: number; lastRunAt: number | null; error: string | null };
  link: string | null;
}

export const adminOutreachApi = {
  funnel: (channel?: string) => data<Funnel>(on('/funnel', channel)),
  saveFunnel: (minLevel: MinLevel, channel?: string) => data<Funnel>(on('/funnel', channel), 'PUT', { minLevel }),
  finder: () => data<FinderStatus>('/finder'),
  saveFinderLink: (link: string) => data<FinderStatus>('/finder', 'PUT', { link }),
  categoryLimit: (category: string) => data<CategoryLimit>(`/category-limit?category=${category}`),
  saveCategoryLimit: (category: string, limit: number | null) => data<CategoryLimit>(`/category-limit?category=${category}`, 'PUT', { limit }),
  schedule: (category: string) => data<CategorySchedule>(`/schedule?category=${category}`),
  saveSchedule: (category: string, schedule: Omit<CategorySchedule, 'own'>) => data<CategorySchedule>(`/schedule?category=${category}`, 'PUT', schedule),
  resetSchedule: (category: string) => data<CategorySchedule>(`/schedule?category=${category}`, 'DELETE'),
  health: () => data<HealthAlert[]>('/health'),
  errors: (limit = 50) => data<SystemError[]>(`/errors?limit=${limit}`),
  connectionLog: (channel?: string, limit = 50) => data<ConnectionEvent[]>(on(`/connection-log?limit=${limit}`, channel)),
  numbers: () => data<NumberSummary[]>('/numbers'),
  history: (channel?: string, limit = 50) => data<ManualSend[]>(on(`/send/history?limit=${limit}`, channel)),
  queue: (channel?: string) => data<OutreachQueue>(on('/queue', channel)),
  addNumber: (category: string) => data(`/numbers/${category}`, 'POST'),
  removeNumber: (category: string) => data(`/numbers/${category}`, 'DELETE'),
  retry: (id: string) => data(`/recipients/${id}/retry`, 'POST'),
  test: (phone: string, kind: 'first' | 'followUp', message: string, category: string) => data<{ providerId: string | null }>('/test', 'POST', { phone, kind, message, category }),
  send: (body: { phone: string; name?: string; category: string; message: string; force?: boolean }) =>
    data<{ providerId: string }>('/send', 'POST', body),
  delivery: (id: string, category: string) =>
    data<{ status: DeliveryStatus }>(`/delivery?id=${encodeURIComponent(id)}&category=${category}`),
  categories: () => data<OutreachCategory[]>('/categories'),
  activate: (category: string) => data(`/categories/${category}/activate`, 'POST'),
  settings: (category = 'global') => data<OutreachSettings>(`/settings?category=${category}`),
  defaultImage: () => data<{ image: string | null }>('/settings/default-image'),
  saveSettings: async (s: OutreachSettings, category = 'global') => {
    const saved = await data<OutreachSettings>(`/settings?category=${category}`, 'PUT', s);
    window.dispatchEvent(new Event('outreach:settings-saved'));
    return saved;
  },
  overview: (channel?: string) => data<OutreachOverview>(on('/overview', channel)),
  provision: (phoneNumber?: string, replacePending = false, channel?: string) =>
    data<{ qrBase64: string | null; pairingCode: string | null; webhookRegistered: boolean }>(
      on('/instance/provision', channel), 'POST', phoneNumber ? { phoneNumber, replacePending } : {},
    ),
  logout: (channel?: string) => data(on('/instance/logout', channel), 'POST'),
  leads: (page: number, status: string, search: string, channel?: string, level?: number) => {
    const qs = new URLSearchParams({ page: String(page), limit: '20' });
    if (status) qs.set('status', status);
    if (search) qs.set('search', search);
    if (level !== undefined) qs.set('level', String(level));
    return call<Paged<OutreachLead>>(on(`/leads?${qs}`, channel));
  },
  importLeads: (text: string, source: string, category?: string) =>
    data<ImportResult>('/leads/import', 'POST', { text, ...(source ? { source } : {}), ...(category ? { category } : {}) }),
  optOut: (id: string) => data(`/leads/${id}/opt-out`, 'POST'),
  campaigns: (page: number, channel?: string) => call<Paged<OutreachCampaign>>(on(`/campaigns?page=${page}&limit=10`, channel)),
  create: (body: { category: string; name: string; message: string; imageUrl?: string }) => data<{ id: string }>('/campaigns', 'POST', body),
  preview: (message: string) => data<{ text: string }>('/campaigns/preview', 'POST', { message, name: 'Maria' }),
  action: (id: string, action: 'start' | 'pause' | 'resume' | 'cancel', body: object = {}) =>
    data(`/campaigns/${id}/${action}`, 'POST', body),
  remove: (id: string) => data(`/campaigns/${id}`, 'DELETE'),
  recipients: (id: string, page: number) =>
    call<Paged<OutreachRecipient>>(`/campaigns/${id}/recipients?page=${page}&limit=20`),
};
