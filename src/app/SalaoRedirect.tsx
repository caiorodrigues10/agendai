import React from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';

/** `/salao.html` quando o service worker entrega o app no lugar do arquivo estático. */
export const SalaoRedirect: React.FC = () => {
  const [q] = useSearchParams();
  const id = q.get('salao');
  const tab = q.get('tab');
  const destino = id ? `/queue/${encodeURIComponent(id)}${tab ? `?tab=${encodeURIComponent(tab)}` : ''}` : '/';
  return <Navigate to={destino} replace />;
};
