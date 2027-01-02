export interface Service {
  categoryId?: string | null;
  categoryName?: string | null;
  id: string;
  name: string;
  price: number;
  avgTimeMinutes: number;
  icon: string;
  imageUrl?: string | null;
  barbershopId?: string;
  commissionPercent?: number;
  /** Agendável pelo cliente na agenda pública (padrão true). */
  publicBookable?: boolean;
  area?: 'HAIR' | 'NAILS' | 'LASH' | null;
  /** A API devolve serviços inativos também; `undefined` conta como ativo. */
  active?: boolean;
}

export interface QueueItem {
  id: string;
  barbershopId?: string;
  customerName: string;
  whatsapp: string;
  serviceId: string;
  joinedAt: number;
  status: 'waiting' | 'in_chair' | 'completed' | 'cancelled';
  estimatedStartTime?: number;
  addedByStaff?: boolean;
  completedAt?: number;
  completedBy?: string;
  finalPrice?: number;
  paymentMethod?: 'pix' | 'credit_card' | 'debit_card' | 'fiado';
  customerId?: string;
  clientId?: string | null;
  responsibleQueueItemId?: string | null;
  responsibleName?: string | null;
  addonNames?: string[];
  addonsTotal?: number;
  addonsMinutes?: number;
}

export interface Appointment {
  addons?: { name: string; quantity: number }[];
  id: string;
  barbershopId?: string;
  customerName: string;
  /** Preenchido quando o atendido é um dependente. */
  responsibleName?: string | null;
  whatsapp: string;
  serviceId: string;
  staffId: string;
  date: string;
  time: string;
  createdAt: number;
  status: 'confirmed' | 'cancelled' | 'completed' | 'checked_in' | 'no_show';
  /** Origem do agendamento — "WHATSAPP_OWNER_BOT" = criado pelo assistente do dono. */
  source?: 'APP' | 'PUBLIC' | 'WHATSAPP_OWNER_BOT';
  serviceName?: string;
  staffName?: string;
  serviceDurationMinutes?: number;
  clientId?: string | null;
  clientPackageId?: string | null;
  /** Só em combo: todos os serviços reservados. */
  comboServiceIds?: string[];
  reservedProducts?: {
    id: string;
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    imageUrl?: string | null;
  }[];
  /**
   * Quantidade de imagens de referência ANEXADAS.
   *
   * Vem do `GET /api/appointments` (só a contagem — as URLs assinadas são
   * geradas sob demanda, na rota da galeria). Existe para o indicador
   * discreto no card da agenda.
   */
  referenceImagesCount?: number;
}

export interface AppointmentResponse extends Omit<
  Appointment,
  'staffId' | 'staffName' | 'serviceName' | 'createdAt' | 'date' | 'status'
> {
  staffId?: string | null;
  staffName?: string | null;
  serviceName?: string | null;
  date: string | Date;
  createdAt?: string | number;
  status?: Uppercase<Appointment['status']> | Appointment['status'];
  comboId?: string | null;
  items?: Array<{ serviceId?: string | null }>;
  addons?: { name: string; quantity: number }[];
}

export interface DaySchedule {
  dayName: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export type OperationMode = 'QUEUE_ONLY' | 'APPOINTMENTS_ONLY' | 'HYBRID';
export type OpeningMode = 'SCHEDULE' | 'MANUAL';
// Derivado do config central: a union à mão já ficou para trás (faltava PETSHOP)
// e quebrava Records como o de ícones do catálogo de produtos.
export type { BusinessSegment, TargetAudience } from './shared/segments';
import type { BusinessSegment, TargetAudience } from './shared/segments';
export type ManualShopStatus = 'AUTO' | 'OPEN' | 'CLOSED';

export interface ShopOpenState {
  open: boolean;
  reason: string;
  queueClosed: boolean;
}

export interface ShopSettings {
  shopName: string;
  whatsapp: string;
  schedule: DaySchedule[];
  logoUrl?: string;
  address?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  operationMode?: OperationMode;
  openingMode?: OpeningMode;
  businessSegment?: BusinessSegment;
  /** Público atendido. Em PETSHOP não se aplica (o backend zera). */
  targetAudience?: TargetAudience | null;
  manualStatus?: ManualShopStatus;
  openState?: ShopOpenState;
  googleReviewUrl?: string | null;
  /** Redes sociais do dono no perfil público: mapa rede → URL canônica. */
  socialLinks?: import('./utils/socialLinks').SocialLinks | null;
  /** Áreas de atuação do escritório (tags) — exibidas no perfil público. */
  practiceAreas?: string[];
  /** Registro na OAB do estabelecimento (texto livre opcional). */
  oabRegistration?: string | null;
  /**
   * Configuração das imagens de referência (fonte única: o backend).
   *
   * Vem no `GET /api/barbershops/:id` — o front NÃO duplica a tabela de 23
   * segmentos, ele consome o que o backend resolveu. `enabled === false` ⇒
   * o bloco "Referências" não é renderizado (e nenhuma chamada de rede de
   * referência é feita).
   */
  referenceImages?: ReferenceImagesConfig | null;
}

/**
 * Configuração pública das imagens de referência.
 *
 * Espelha `ReferenceImagesConfig` do backend
 * (`src/shared/segments/referenceImagesPolicy.ts`).
 */
export interface ReferenceImagesConfig {
  /** O salão aceita imagens de referência agora? */
  enabled: boolean;
  /** O SEGMENTO aceita (independente da chave do dono)? */
  segmentAvailable: boolean;
  /** Chave do dono em estado bruto: `null` = herda o padrão do segmento. */
  ownerEnabled: boolean | null;
  /** Rótulo do bloco (derivado do segmento — nunca genérico). */
  label: string;
  /** Rótulo do segmento do salão. */
  segmentLabel: string;
  /** Máximo de imagens por agendamento. */
  maxImages: number;
  /** Máximo de bytes por imagem. */
  maxBytes: number;
  /** MIME types aceitos. */
  allowedMimeTypes: string[];
  /** Formatos normalizados aceitos. */
  allowedFormats: string[];
  /** Máximo da legenda (caracteres). */
  maxCaptionLength: number;
  /** Dimensão máxima por lado (px). */
  maxDimension: number;
  /** Aviso curto de consentimento. */
  privacyNotice: string;
  /** HEIC é aceito? (hoje não). */
  heicSupported: boolean;
}

export interface AIInsight {
  estimatedWait: string;
  message: string;
  busyLevel: 'low' | 'medium' | 'high';
}

export type StaffRole = 'MASTER_ADMIN' | 'OWNER' | 'EMPLOYEE' | 'CUSTOMER';

export const EMPLOYEE_PERMISSIONS = [
  'QUEUE_MANAGE',
  'APPOINTMENTS_MANAGE',
  'APPOINTMENTS_VIEW_ALL',
  'APPOINTMENTS_CANCEL',
  'CLIENTS_MANAGE',
  'PACKAGES_SELL',
  'FINANCE_VIEW',
  'FINANCE_CREATE',
  'FINANCE_EDIT',
  'FINANCE_MANAGE',
  'REPORTS_VIEW',
  'MARKETING_MANAGE',
  'CRM_ANALYTICS_VIEW',
  'CRM_CAMPAIGNS_MANAGE',
  'PRODUCTS_VIEW',
  'PRODUCTS_MANAGE',
  'INVENTORY_MANAGE',
  'RETAIL_SELL',
  'RETAIL_REFUND',
  'PRODUCT_REPORTS_VIEW',
] as const;

export type EmployeePermission = (typeof EMPLOYEE_PERMISSIONS)[number];

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: StaffRole;
  barbershopId?: string;
  emailVerified?: boolean;
  avatarUrl?: string | null;
  phone?: string | null;
  /** Modalidades que atende. Vazio = todas. */
  serviceAreas?: Array<'HAIR' | 'NAILS' | 'LASH'>;
  permissions?: EmployeePermission[];
  /** Permissões internas do painel master (MASTER_ADMIN). Vazio = acesso total. */
  internalPermissions?: string[];
}

export interface FeedPost {
  id: string;
  barbershopId?: string;
  type: 'haircut' | 'beard' | 'announcement';
  title?: string;
  content: string;
  imageUrl?: string;
  videoUrl?: string;
  createdAt: number;
  likes: number;
  commentsCount?: number;
  authorName?: string;
  status?: 'draft' | 'published';
  publishedAt?: number | null;
  postMode?: 'queue' | 'appointments' | 'both';
  ctaText?: string | null;
  format?: 'square' | 'portrait' | 'story';
  primaryMediaId?: string | null;
  secondaryMediaId?: string | null;
  designKey?: string;
  designVersion?: number;
  designOverrides?: import('./infra/postsApi').DesignOverrides;
  designContent?: import('./infra/postsApi').DesignContent;
}

export type PostMode = 'queue' | 'appointments' | 'both';

export interface PostConfig {
  autoPostEnabled: boolean;
}

export type PostFormat = 'square' | 'portrait' | 'story';
export interface PostMedia {
  id: string;
  url: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

export type PackagePaymentMethod = 'cash' | 'pix' | 'card' | 'other';
export type ClientPackageStatus = 'ACTIVE' | 'DEPLETED' | 'EXPIRED' | 'CANCELLED';

export interface ServicePackage {
  id: string;
  barbershopId: string;
  serviceId: string;
  serviceName: string | null;
  servicePrice: number | null;
  name: string;
  sessionCount: number;
  price: number;
  validityDays: number | null;
  active: boolean;
}

export interface ClientPackage {
  id: string;
  barbershopId: string;
  clientId: string;
  clientName: string | null;
  clientWhatsapp: string | null;
  packageId: string;
  packageName: string | null;
  serviceId: string;
  serviceName: string | null;
  serviceDurationMinutes: number | null;
  totalSessions: number;
  remainingSessions: number;
  pricePaid: number;
  paymentMethod: PackagePaymentMethod;
  status: ClientPackageStatus;
  purchasedAt: string;
  expiresAt: string | null;
}

export interface SalonClientPackageSummary {
  id: string;
  packageId: string;
  packageName: string | null;
  serviceId: string;
  serviceName: string | null;
  totalSessions: number;
  remainingSessions: number;
  status: string;
  purchasedAt: string;
  expiresAt: string | null;
  pricePaid: number;
  paymentMethod: string;
}

export interface SalonClientAppointment {
  paymentMethod?: string | null;
  id: string;
  serviceId: string;
  serviceName: string | null;
  date: string;
  time: string;
  status: string;
  clientPackageId: string | null;
}

export interface SalonClient {
  id: string;
  barbershopId: string;
  name: string;
  whatsapp: string;
  notes: string | null;
  remainingSessions: number;
  activePackageCount: number;
  createdAt: string;
  updatedAt: string;
  packages?: SalonClientPackageSummary[];
  queueVisits?: {
    id: string;
    completedAt: string;
    appointmentId: string | null;
    serviceName: string;
    paymentMethod: string | null;
  }[];
  appointments?: SalonClientAppointment[];
}
