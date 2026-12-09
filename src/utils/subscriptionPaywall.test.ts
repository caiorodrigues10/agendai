/// <reference types="vitest/globals" />
import { describe, expect, it } from 'vitest';
import type { MySubscription } from '../infra/subscriptionsApi';
import { hasPanelAccess, needsPaywallAfterAuth } from './subscriptionPaywall';

describe('subscriptionPaywall', () => {
  it('does not show paywall for an active admin plan grant after trial expiration', () => {
    const data: MySubscription = {
      subscription: null,
      adminPlanGrant: {
        planId: 'plan-1',
        planName: 'Pro',
        planPrice: 0,
        planBillingCycle: 'MONTHLY',
        planHasDashboard: true,
        planTierKey: 'pro',
        grantedAt: '2026-12-01T00:00:00.000Z',
      },
      trial: {
        isInTrial: false,
        trialEndsAt: '2026-11-01T00:00:00.000Z',
        daysRemainingInTrial: 0,
        isExpired: true,
      },
    };

    expect(needsPaywallAfterAuth(data)).toBe(false);
    expect(hasPanelAccess(data, 'OWNER')).toBe(true);
  });
});
