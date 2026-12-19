/// <reference types="vitest/globals" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { PublicHome } from './PublicHome';

const { mockJoinQueue, mockOperationMode, mockPublicProducts } = vi.hoisted(() => ({
  mockJoinQueue: vi.fn(),
  mockOperationMode: { value: 'HYBRID' as string },
  mockPublicProducts: vi.fn().mockResolvedValue({
    shop: { name: 'Salão Teste', address: null, city: null, whatsapp: '11999999999' },
    products: [],
  }),
}));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    hasRole: () => false,
  }),
}));

vi.mock('../contexts/BarbershopFiltersContext', () => ({
  useBarbershopFilters: () => ({
    barbershopId: 'shop-1',
    staffId: null,
    dateRange: null,
    setBarbershopId: vi.fn(),
    setStaffId: vi.fn(),
    setDateRange: vi.fn(),
  }),
}));

vi.mock('../contexts/BarbershopContext', async () => {
  const { createContext } = await import('react');
  return {
    useBarbershop: () => ({
      settings: {
        shopName: 'Salão Teste',
        whatsapp: '11999999999',
        schedule: [],
        logoUrl: undefined,
        operationMode: mockOperationMode.value,
      },
      services: [{ id: 's1', name: 'Corte', price: 40, avgTimeMinutes: 30, icon: 'scissors' }],
      staff: [],
      feed: [],
      loading: false,
      isShopOpen: () => true,
      isQueueClosed: () => false,
      addPost: vi.fn(),
      deletePost: vi.fn(),
      likePost: vi.fn(),
      refresh: vi.fn(),
      updateSettings: vi.fn(),
    }),
    BarbershopContext: createContext(undefined),
  };
});

vi.mock('../contexts/SchedulingContext', () => ({
  useScheduling: () => ({
    queue: [
      {
        id: 'q1',
        customerId: 'client-1',
        customerName: 'Cliente principal',
        whatsapp: '11999999999',
        serviceId: 's1',
        joinedAt: Date.now(),
        status: 'waiting',
      },
    ],
    appointments: [],
    availability: [],
    aiInsight: null,
    metrics: null,
    loading: false,
    clientId: 'client-1',
    refresh: vi.fn(),
    joinQueue: mockJoinQueue,
    leaveQueue: vi.fn(),
    bookAppointmentPublic: vi.fn(),
    loadAvailability: vi.fn(),
  }),
}));

vi.mock('../infra/schedulingApi', () => ({
  schedulingApi: {
    getAppointmentSlots: vi.fn(async () => []),
  },
}));

vi.mock('../components/domain/AppointmentScheduler', () => ({
  AppointmentScheduler: () => null,
}));

vi.mock('../features/shop', () => ({
  ShopProfile: () => null,
}));

vi.mock('../infra/publicProductsApi', () => ({
  publicProductsApi: {
    list: mockPublicProducts,
    get: vi.fn(),
    reserve: vi.fn(),
  },
}));

// Tema da página pública: sem tema salvo (null) → visual padrão, sem fetch real.
vi.mock('../features/appearance/usePageTheme', async () => {
  const actual = await vi.importActual<typeof import('../features/appearance/usePageTheme')>(
    '../features/appearance/usePageTheme'
  );
  return {
    ...actual,
    usePageTheme: () => ({ loading: false, theme: null, applyTheme: vi.fn() }),
    clearPageThemeCache: () => actual.clearPageThemeCache(),
  };
});

function renderPublicHome(initialEntry = '/queue/shop-1') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/queue/:id" element={<PublicHome />} />
      </Routes>
    </MemoryRouter>
  );
}

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location-search">{location.search}</div>;
}

describe('PublicHome smoke', () => {
  beforeEach(() => {
    mockOperationMode.value = 'HYBRID';
  });

  it('renderiza perfil público da barbearia', () => {
    renderPublicHome();
    expect(screen.getByText(/salão teste/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /adicionar dependente/i })).toBeInTheDocument();
  });

  it('abre o perfil em Publicações para o link legado ?tab=fotos', () => {
    renderPublicHome('/queue/shop-1?tab=fotos');
    const profileTab = screen.getByRole('tab', { name: 'Perfil' });
    expect(profileTab).toHaveAttribute('aria-selected', 'true');
    expect(profileTab).toHaveClass(
      'bg-accent-active-bg',
      'text-accent-active-fg',
      '!border-accent-active-border'
    );
  });

  it('grava a aba na URL ao trocar, para o F5 continuar nela', () => {
    render(
      <MemoryRouter initialEntries={['/queue/shop-1']}>
        <LocationProbe />
        <Routes>
          <Route path="/queue/:id" element={<PublicHome />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Agenda' }));
    expect(screen.getByTestId('location-search')).toHaveTextContent('?tab=appointments');
    expect(screen.getByRole('tab', { name: 'Agenda' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('tab', { name: 'Perfil' }));
    expect(screen.getByTestId('location-search')).toHaveTextContent('?tab=profile');
    expect(screen.getByRole('tab', { name: 'Perfil' })).toHaveAttribute('aria-selected', 'true');
  });

  it('reconcilia o deep link da fila quando o salão Works somente com agenda', () => {
    mockOperationMode.value = 'APPOINTMENTS_ONLY';
    renderPublicHome('/queue/shop-1?tab=queue');

    expect(screen.queryByRole('tab', { name: 'Fila' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Agenda' })).toHaveAttribute('aria-selected', 'true');
  });

  it('envia dependente como pessoa adicional na fila', async () => {
    mockJoinQueue.mockClear();
    renderPublicHome();

    expect(screen.getByText(/salão teste/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /adicionar dependente/i }));
    fireEvent.change(screen.getByPlaceholderText(/ex: joão silva/i), {
      target: { value: 'Maria Silva' },
    });
    fireEvent.click(screen.getByRole('button', { name: /adicionar à fila/i }));

    await waitFor(() => {
      expect(mockJoinQueue).toHaveBeenCalledWith('Maria Silva', '', 's1', {
        additionalPerson: true,
      });
    });
  });
});

const PRODUCT = {
  id: 'p1',
  name: 'Pomada modeladora',
  description: null,
  imageUrl: null,
  price: 30,
  unitLabel: 'un',
  category: null,
  available: 2,
};

describe('PublicHome — carrossel de produtos', () => {
  beforeEach(() => {
    mockOperationMode.value = 'HYBRID';
    mockPublicProducts.mockReset();
    mockPublicProducts.mockResolvedValue({
      shop: { name: 'Salão Teste', address: null, city: null, whatsapp: '11999999999' },
      products: [PRODUCT],
    });
  });

  afterEach(() => {
    mockOperationMode.value = 'HYBRID';
  });

  it('não mostra o carrossel na aba Fila e mostra nas abas Agenda e Perfil', async () => {
    renderPublicHome();

    expect(screen.queryByRole('region', { name: 'Produtos para reserva' })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Agenda' }));
    expect(
      await screen.findByRole('region', { name: 'Produtos para reserva' })
    ).toBeInTheDocument();
    expect(screen.getByText('Pomada modeladora')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Perfil' }));
    expect(
      await screen.findByRole('region', { name: 'Produtos para reserva' })
    ).toBeInTheDocument();
    expect(screen.getByText('Pomada modeladora')).toBeInTheDocument();
  });

  it('mostra os produtos pela aba Perfil quando o salão é só com fila (QUEUE_ONLY)', async () => {
    mockOperationMode.value = 'QUEUE_ONLY';
    renderPublicHome();

    expect(screen.queryByRole('button', { name: 'Agenda' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Produtos para reserva' })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Perfil' }));
    expect(
      await screen.findByRole('region', { name: 'Produtos para reserva' })
    ).toBeInTheDocument();
    expect(screen.getByText('Pomada modeladora')).toBeInTheDocument();
    expect(mockPublicProducts).toHaveBeenCalledWith('shop-1');
  });
});
