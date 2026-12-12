import type React from 'react';
import { useSearchParams } from 'react-router-dom';
import { SubscriptionCheckout } from '../features/subscription/SubscriptionCheckout';

export { SubscriptionCheckout };
export type { SubscriptionCheckoutProps } from '../features/subscription/SubscriptionCheckout';

export const CheckoutPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  return (
    <SubscriptionCheckout
      planId={searchParams.get('planId')}
      billing={searchParams.get('billing') === 'MONTHLY' ? 'MONTHLY' : 'YEARLY'}
      setupTrial={searchParams.get('setup') === 'trial'}
      variant="page"
    />
  );
};

export default CheckoutPage;
