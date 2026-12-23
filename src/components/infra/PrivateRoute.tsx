import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader } from '../ui/Loader';
import { SessionRecovery } from './SessionRecovery';
import { useAuth } from '../../contexts/AuthContext';

interface PrivateRouteProps {
  roles?: ('MASTER_ADMIN' | 'OWNER' | 'EMPLOYEE')[];
  children: React.ReactNode;
  /** Sobrescreve o redirect padrão; quando omitido, vai para /login preservando a rota tentada (`state.from`). */
  fallback?: React.ReactNode;
}

export const PrivateRoute: React.FC<PrivateRouteProps> = ({ roles, children, fallback }) => {
  const { user, loading, hasRole, restoreFailed } = useAuth();
  const location = useLocation();
  if (loading) return <Loader />;
  if (restoreFailed) return <SessionRecovery />;
  if (!user || (roles && !hasRole(roles))) {
    return <>{fallback ?? <Navigate to="/login" replace state={{ from: location }} />}</>;
  }
  return <>{children}</>;
};
