import type React from 'react';
import { useContext } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { BarbershopContext } from '../contexts/BarbershopContext';
import { useFeminineTheme } from '../features/appearance/feminine';
import { useSearchParams } from 'react-router-dom';
import { SubscriptionCheckout } from '../features/subscription/SubscriptionCheckout';

export { SubscriptionCheckout };
export type { SubscriptionCheckoutProps } from '../features/subscription/SubscriptionCheckout';

export const CheckoutPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const shop = useContext(BarbershopContext);
  useFeminineTheme(user?.barbershopId, shop?.settings?.businessSegment);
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
