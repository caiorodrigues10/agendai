import { apiClient } from './apiClient';
import { authStorage } from './authStorage';
import { Plan } from './plansApi';
import { Payment } from './paymentsApi';

export type SubscriptionStatus = 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'UNPAID';
export type PlanBillingCycle = 'MONTHLY' | 'YEARLY';

export interface Invoice {
  id: string;
  subscriptionId: string;
  amount: number;
  dueDate: string;
  paidAt: string | null;
  status: 'PENDING' | 'PAID' | 'OVERDUE' | 'CANCELLED';
  paymentMethod: string | null;
  createdAt: string;
}

export interface PlanEconomics {
  monthlyPlan: { id: string; name: string; price: number; billingCycle: PlanBillingCycle } | null;
  yearlyPlan: { id: string; name: string; price: number; billingCycle: PlanBillingCycle } | null;
  yearlySavingsPerYear: number;
  currentBillingCycle: PlanBillingCycle | null;
  monthsActive: number;
  savedSoFar: number;
  projectedYearlySavings: number;
  missedSavingsSoFar: number;
  missedSavingsPerYear: number;
  platformForegoneRevenueSoFar: number;
  platformForegoneRevenuePerYear: number;
}

export interface Subscription {
  id: string;
  barbershopId: string;
  planId: string;
  planName: string;
  planPrice: number;
  planBillingCycle?: PlanBillingCycle;
  planHasDashboard?: boolean;
  planTierKey?: string;
  status: SubscriptionStatus;
  startDate: string;
  endDate: string | null;
  cancelDate: string | null;
  createdAt: string;
  trialEndsAt: string;
  daysRemainingInTrial: number | null;
  hasPaymentMethod?: boolean;
  cardLast4?: string | null;
  cardBrand?: string | null;
  latestInvoice: Invoice | null;
  /** Presente apenas na resposta de POST /subscriptions (QR PIX, cartão ou checkoutUrl). */
  payment?: Payment;
}

export interface TrialInfo {
  isInTrial: boolean;
  trialEndsAt: string;
  daysRemainingInTrial: number;
  isExpired: boolean;
}

/**
 * Resposta de GET /subscriptions/me.
 * `trial` vem sempre (mesmo com assinatura): 30 dias de Pro desde o cadastro.
 * Se assinar Essencial no meio do trial, o Pro continua até trialEndsAt.
 */
export interface MySubscription {
  subscription: Subscription | null;
  adminPlanGrant?: {
    planId: string;
    planName: string;
    planPrice: number;
    planBillingCycle: PlanBillingCycle;
    planHasDashboard: boolean;
    planTierKey: string | null;
    grantedAt: string;
  } | null;
  trial?: TrialInfo;
  invoices?: Invoice[];
  economics?: PlanEconomics;
  plans?: Plan[];
}

export interface PayerIdentification {
  type: 'CPF' | 'CNPJ';
  number: string;
}

export interface CancellationContext {
  hasUsage: boolean;
  usageDays: number;
  appointmentsTotal: number;
  appointmentsCompleted: number;
  queueCompleted: number;
  postsPublished: number;
  revenue: number;
  uniqueCustomers: number;
  savingsSoFar: number;
  yearlySavingsPerYear: number;
  currentBillingCycle: 'MONTHLY' | 'YEARLY' | null;
  planName: string | null;
  proratedRefundAvailable: boolean;
  refundProvider: 'ABACATEPAY' | 'MERCADOPAGO' | 'ASAAS' | null;
}

export interface SubscribePayload {
  barbershopId?: string;
  planId: string;
  paymentMethod: 'pix' | 'credit_card' | 'payment_link' | 'asaas';
  /** Meio de pagamento embutido do Asaas (PIX por padrão). */
  asaasBillingType?: 'PIX' | 'CREDIT_CARD';
  asaasCreditCard?: AsaasCreditCardPayload;
  cardToken?: string;
  cardPaymentMethodId?: string;
  payerEmail: string;
  payerFirstName?: string;
  payerLastName?: string;
  payerIdentification?: PayerIdentification;
}

export interface AsaasCreditCardPayload {
  holderName: string;
  number: string;
  expiryMonth: string;
  expiryYear: string;
  ccv: string;
  postalCode: string;
  addressNumber: string;
  phone: string;
}

export interface SetupTrialCardPayload {
  barbershopId?: string;
  planId: string;
  payerEmail: string;
  payerFirstName?: string;
  payerLastName?: string;
  payerIdentification: PayerIdentification;
  asaasCreditCard: AsaasCreditCardPayload;
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in res) return (res as { data: T }).data;
  return res as T;
}

interface CancelResponse {
  proratedRefund?: {
    status: 'SUCCEEDED' | 'PENDING' | 'FAILED';
    amount: number;
  };
}

const token = () => authStorage.getAccessToken() || '';

// Login e SubscriptionProvider podem pedir a assinatura no mesmo render.
// Compartilha apenas a requisição em andamento para a mesma sessão.
let pendingSubscription: { accessToken: string; request: Promise<MySubscription> } | undefined;

export const subscriptionsApi = {
  me: ({ sharePending = false } = {}) => {
    const accessToken = token();
    if (sharePending && accessToken && pendingSubscription?.accessToken === accessToken) {
      return pendingSubscription.request;
    }
    const request = apiClient<{ success: boolean; data: MySubscription }>(
      '/api/subscriptions/me',
      'GET',
      undefined,
      accessToken,
      { signal: sharePending ? AbortSignal.timeout?.(10_000) : undefined }
    ).then(res => unwrap<MySubscription>(res));
    if (!sharePending || !accessToken) return request;
    const shared = request.finally(() => {
      if (pendingSubscription?.request === shared) pendingSubscription = undefined;
    });
    pendingSubscription = { accessToken, request: shared };
    return shared;
  },
  subscribe: (payload: SubscribePayload, idempotencyKey = crypto.randomUUID()) =>
    apiClient<{ success: boolean; data: Subscription }>(
      '/api/subscriptions',
      'POST',
      payload,
      token(),
      { headers: { 'Idempotency-Key': idempotencyKey } }
    ).then(res => unwrap<Subscription>(res)),
  setupTrialCard: (payload: SetupTrialCardPayload, idempotencyKey = crypto.randomUUID()) =>
    apiClient<{ success: boolean; data: Subscription }>(
      '/api/subscriptions/setup-trial-card',
      'POST',
      payload,
      token(),
      { headers: { 'Idempotency-Key': idempotencyKey } }
    ).then(res => unwrap<Subscription>(res)),
  cancel: (payload?: { cancelReason?: string; pixKey?: string; pixKeyType?: string }) => {
    const body: Record<string, string> = {};
    if (payload?.cancelReason) body.cancelReason = payload.cancelReason;
    if (payload?.pixKey) body.pixKey = payload.pixKey;
    if (payload?.pixKeyType) body.pixKeyType = payload.pixKeyType;
    return apiClient<{ success: boolean; data: CancelResponse }>(
      '/api/subscriptions/me',
      'DELETE',
      body,
      token()
    ).then(res => unwrap<CancelResponse>(res));
  },
  getCancellationContext: () =>
    apiClient<{ success: boolean; data: CancellationContext }>(
      '/api/subscriptions/cancellation-context',
      'GET',
      undefined,
      token()
    ).then(res => unwrap<CancellationContext>(res)),
};

// Compat: `plans` também aparece embutido nos erros 402 (SUBSCRIPTION_REQUIRED)
export type { Plan };
