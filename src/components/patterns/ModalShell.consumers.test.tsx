/// <reference types="vitest/globals" />
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ServiceForm } from '../../features/catalog/ServiceForm';
import { AddCustomerForm } from '../../features/clients/AddCustomerForm';
import { ProductFormModal } from '../../features/products/ProductFormModal';
import { ClientProfileSheet } from '../../features/clients/ClientProfileSheet';
import { OwnerSubscriptionPanel } from '../../features/subscription/OwnerSubscriptionPanel';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { clientsApi } from '../../infra/clientsApi';
import { crmApi } from '../../infra/crmApi';
import { packagesApi } from '../../infra/packagesApi';
import { plansApi, type Plan } from '../../infra/plansApi';
import { subscriptionsApi } from '../../infra/subscriptionsApi';

vi.mock('../../infra/clientsApi', () => ({
  clientsApi: { get: vi.fn(), list: vi.fn(), listPets: vi.fn(), listVehicles: vi.fn() },
}));
vi.mock('../../infra/crmApi', () => ({ crmApi: { profile: vi.fn() } }));
vi.mock('../../infra/packagesApi', () => ({ packagesApi: { listCatalog: vi.fn() } }));
vi.mock('../../infra/plansApi', () => ({ plansApi: { list: vi.fn() } }));
vi.mock('../../infra/subscriptionsApi', () => ({
  subscriptionsApi: { me: vi.fn(), cancel: vi.fn(), getCancellationContext: vi.fn() },
}));
vi.mock('../../contexts/SubscriptionContext', () => ({ useSubscription: vi.fn() }));
vi.mock('../../features/subscription/SubscriptionCheckout', () => ({
  SubscriptionCheckout: () => <p>Checkout embutido</p>,
}));

const CLIENT_ID = '10000000-0000-4000-8000-000000000001';

const service = {
  id: '30000000-0000-4000-8000-000000000001',
  name: 'Banho',
  price: 60,
  avgTimeMinutes: 45,
  icon: 'scissors',
  active: true,
};

/** Corpo rolável do sheet (o scroller do `ModalShell`). */
const sheetBody = () => screen.getByRole('dialog').querySelector('[data-modal-body="sheet"]');

/**
 * Regressão dos sheets **saudáveis** (os que já passavam `body` ao shell):
 * a mudança do `ModalShell` (children sem `body` vão para o corpo rolável)
 * não pode mexer neles — o conteúdo continua no `body` rolável e, quando
 * existem `children` (abas do `ClientProfileSheet`), eles ficam no header.
 */
describe('sheets saudáveis — contrato do ModalShell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(clientsApi.get).mockResolvedValue({
      id: CLIENT_ID,
      name: 'João',
      whatsapp: '11999999999',
    } as never);
    vi.mocked(clientsApi.list).mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 5, totalPages: 1 },
    } as never);
    vi.mocked(clientsApi.listPets).mockResolvedValue([]);
    vi.mocked(clientsApi.listVehicles).mockResolvedValue([]);
    vi.mocked(crmApi.profile).mockResolvedValue(null);
    vi.mocked(packagesApi.listCatalog).mockResolvedValue([]);
  });

  it('ServiceForm: o formulário continua no body rolável', () => {
    render(<ServiceForm onSave={vi.fn()} onCancel={vi.fn()} />);

    const body = sheetBody() as HTMLElement;
    expect(body).toBeTruthy();
    expect(body).toHaveClass('overflow-y-auto');
    expect(body).toContainElement(screen.getByLabelText('Nome do Serviço'));
  });

  it('AddCustomerForm: o formulário continua no body rolável', () => {
    render(
      <AddCustomerForm
        services={[service]}
        onJoin={vi.fn()}
        onCancel={vi.fn()}
        isStaffMode
      />,
    );

    const body = sheetBody() as HTMLElement;
    expect(body).toBeTruthy();
    expect(body).toContainElement(screen.getByPlaceholderText('Ex: João Silva'));
  });

  it('ProductFormModal: o formulário continua no body rolável', () => {
    render(
      <ProductFormModal
        open
        product={null}
        categories={[]}
        onClose={vi.fn()}
        onSaved={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    const body = sheetBody() as HTMLElement;
    expect(body).toBeTruthy();
    expect(body).toContainElement(screen.getByLabelText('Nome'));
  });

  it('ClientProfileSheet: as abas ficam no header e o painel no body rolável', async () => {
    render(
      <ClientProfileSheet
        clientId={CLIENT_ID}
        onClose={vi.fn()}
        services={[]}
        staff={[]}
        settings={{} as never}
        canCancelSale={false}
        canAnalytics={false}
        onUpdated={vi.fn()}
      />,
    );

    await waitFor(() => expect(screen.getByRole('tab', { name: 'Geral' })).toBeVisible());

    const dialog = screen.getByRole('dialog');
    const body = dialog.querySelector('[data-modal-body="sheet"]') as HTMLElement;

    expect(body).toContainElement(screen.getByRole('tabpanel'));
    // As abas (children) continuam no header — retrocompatibilidade.
    expect(dialog.querySelector('header')).toContainElement(screen.getByRole('tab', { name: 'Geral' }));
    expect(body).not.toContainElement(screen.getByRole('tab', { name: 'Geral' }));
  });

  it('OwnerSubscriptionPanel: o checkout continua no body rolável', async () => {
    const plan: Plan = {
      id: 'plan-essencial',
      name: 'Essencial',
      description: 'Fila + agenda',
      price: 59.9,
      billingCycle: 'MONTHLY',
      maxEmployees: 0,
      hasDashboard: false,
      tierKey: 'essencial',
      features: [],
      active: true,
      createdAt: '2026-01-02T12:00:00.000Z',
    };
    vi.mocked(useSubscription).mockReturnValue({
      data: {
        subscription: {
          id: 'sub-1',
          barbershopId: 'shop-1',
          planId: plan.id,
          planName: plan.name,
          planPrice: plan.price,
          planBillingCycle: 'MONTHLY',
          planHasDashboard: false,
          status: 'ACTIVE',
          startDate: '2026-01-20T12:00:00.000Z',
          endDate: null,
          cancelDate: null,
          createdAt: '2026-01-20T12:00:00.000Z',
          trialEndsAt: null,
          daysRemainingInTrial: null,
          hasPaymentMethod: true,
          cardLast4: '4242',
          cardBrand: 'visa',
          latestInvoice: null,
        },
        plans: [plan],
      },
      loading: false,
      refresh: vi.fn(),
    } as never);
    vi.mocked(plansApi.list).mockResolvedValue([plan]);
    vi.mocked(subscriptionsApi.me).mockResolvedValue({} as never);

    render(
      <MemoryRouter>
        <OwnerSubscriptionPanel />
      </MemoryRouter>,
    );

    const pay = await screen.findByRole('button', { name: /Pagar \/ renovar Essencial/ });
    fireEvent.click(pay);

    await waitFor(() => expect(screen.getByText('Checkout embutido')).toBeVisible());

    const body = sheetBody() as HTMLElement;
    expect(body).toBeTruthy();
    expect(body).toContainElement(screen.getByText('Checkout embutido'));
  });
});
