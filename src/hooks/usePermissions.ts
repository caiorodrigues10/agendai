import { useAuth } from '../contexts/AuthContext';
import { EMPLOYEE_PERMISSIONS, type EmployeePermission } from '../types';

export type { EmployeePermission } from '../types';
export const ALL_PERMISSIONS: EmployeePermission[] = [...EMPLOYEE_PERMISSIONS];

export const PERMISSION_LABELS: Record<EmployeePermission, string> = {
  QUEUE_MANAGE: 'Gerenciar fila',
  APPOINTMENTS_MANAGE: 'Gerenciar agendamentos',
  APPOINTMENTS_VIEW_ALL: 'Ver agenda de todos',
  APPOINTMENTS_CANCEL: 'Cancelar agendamentos',
  CLIENTS_MANAGE: 'Gerenciar clientes',
  PACKAGES_SELL: 'Vender pacotes',
  FINANCE_VIEW: 'Ver financeiro',
  FINANCE_CREATE: 'Lançar no financeiro',
  FINANCE_EDIT: 'Editar valores financeiros',
  FINANCE_MANAGE: 'Gerenciar financeiro',
  REPORTS_VIEW: 'Ver relatórios',
  MARKETING_MANAGE: 'Gerenciar marketing',
  CRM_ANALYTICS_VIEW: 'Ver inteligência do CRM',
  CRM_CAMPAIGNS_MANAGE: 'Gerenciar campanhas CRM',
  PRODUCTS_VIEW: 'Ver produtos',
  PRODUCTS_MANAGE: 'Gerenciar catálogo',
  INVENTORY_MANAGE: 'Ajustar estoque e compras',
  RETAIL_SELL: 'Vender produtos',
  RETAIL_REFUND: 'Estornar vendas de produtos',
  PRODUCT_REPORTS_VIEW: 'Ver relatórios de produtos',
};

/**
 * Returns effective permissions for the current user.
 * OWNER and MASTER_ADMIN get all permissions implicitly.
 */
export function usePermissions() {
  const { user } = useAuth();

  const isOwnerOrAdmin = user?.role === 'OWNER' || user?.role === 'MASTER_ADMIN';
  // EMPLOYEE sem o campo carregado cai em [] — negação silenciosa é proposital
  // (fail-closed); OWNER/MASTER_ADMIN têm o conjunto completo implícito.
  const permissions = isOwnerOrAdmin ? ALL_PERMISSIONS : (user?.permissions ?? []);

  function hasPermission(perm: EmployeePermission): boolean {
    return permissions.includes(perm);
  }

  function hasAny(...perms: EmployeePermission[]): boolean {
    return perms.some(p => permissions.includes(p));
  }

  return { permissions, hasPermission, hasAny, isOwnerOrAdmin };
}
