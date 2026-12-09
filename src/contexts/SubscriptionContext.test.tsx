/// <reference types="vitest/globals" />
import { render, screen } from '@testing-library/react';
import { SubscriptionProvider, useSubscription } from './SubscriptionContext';
import { subscriptionsApi } from '../infra/subscriptionsApi';

vi.mock('./AuthContext', () => ({
  useAuth: () => ({ user: { id: 'owner-1', barbershopId: 'shop-1' } }),
}));

vi.mock('../infra/subscriptionsApi', () => ({
  subscriptionsApi: { me: vi.fn() },
}));

const SubscriptionProbe: React.FC = () => {
  const { accessState, hasDashboard } = useSubscription();
  return <div>{`${accessState}:${hasDashboard}`}</div>;
};

describe('SubscriptionContext admin plan grants', () => {
  afterEach(() => vi.clearAllMocks());

  it('grants access but respects the dashboard capability of the courtesy plan', async () => {
    vi.mocked(subscriptionsApi.me).mockResolvedValue({
      subscription: {
        id: 'sub-1',
        barbershopId: 'shop-1',
        planId: 'old-plan',
        planName: 'Old plan',
        planPrice: 20,
        status: 'PAST_DUE',
        startDate: '2026-01-01T00:00:00.000Z',
        endDate: null,
        cancelDate: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        trialEndsAt: '2026-01-31T00:00:00.000Z',
        daysRemainingInTrial: null,
        latestInvoice: null,
      },
      trial: {
        isInTrial: false,
        trialEndsAt: '2026-01-31T00:00:00.000Z',
        daysRemainingInTrial: 0,
        isExpired: true,
      },
      adminPlanGrant: {
        planId: 'courtesy-plan',
        planName: 'Essencial',
        planPrice: 99,
        planBillingCycle: 'MONTHLY',
        planHasDashboard: false,
        planTierKey: null,
        grantedAt: '2026-10-01T00:00:00.000Z',
      },
    });

    render(
      <SubscriptionProvider>
        <SubscriptionProbe />
      </SubscriptionProvider>,
    );

    expect(await screen.findByText('active:false')).toBeInTheDocument();
  });
});
