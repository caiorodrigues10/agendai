import React, { Suspense, lazy } from 'react';

const Nova = lazy(() => import('../pages/HomePage'));

const HomeAlternada: React.FC = () => (
  <Suspense fallback={null}>
    <Nova />
  </Suspense>
);

export default HomeAlternada;
