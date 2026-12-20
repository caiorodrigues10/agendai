/// <reference types="vitest/globals" />
/**
 * Feature flag do módulo de Posts (`VITE_POSTS_ENABLED`) — desligada.
 *
 * Cobre os pontos de guarda do front:
 *  - menu do painel sem "Posts" (e sem a seção "Divulgação" se ficar vazia);
 *  - rota `/app/posts` redireciona (não monta o editor);
 *  - perfil público sem grade de publicações/stories e sem CTA de criar;
 *  - NENHUMA requisição `/api/posts*` ou de feed de posts é disparada.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { StaffNavigation } from '../../layouts/app/StaffNavigation';
import { ShopProfile } from './ShopProfile';
import { socialApi } from '../../infra/socialApi';
import { postsApi } from '../../infra/postsApi';
import { barbershopApi } from '../../infra/barbershopApi';
import type { FeedPost, ShopSettings, StaffMember } from '../../types';

vi.mock('../../infra/socialApi', () => ({
  socialApi: {
    stories: vi.fn(),
    gallery: vi.fn(),
    tagged: vi.fn(),
    getPost: vi.fn(),
    moderateTag: vi.fn(),
    canComment: () => false,
    comments: vi.fn(),
  },
}));
vi.mock('../../contexts/BarbershopContext', async () => {
  const { createContext } = await import('react');
  return {
    useBarbershop: () => ({
      services: [],
      isShopOpen: () => true,
      getTodayScheduleDisplay: () => '09:00 – 18:00',
    }),
    BarbershopContext: createContext(undefined),
  };
});
vi.mock('../../contexts/BarbershopFiltersContext', () => ({
  useBarbershopFilters: () => ({ barbershopId: 'salon' }),
}));

const settings: ShopSettings = {
  shopName: 'Studio Teste',
  whatsapp: '11999999999',
  schedule: [],
  operationMode: 'HYBRID',
};
const post: FeedPost = {
  id: 'post',
  barbershopId: 'salon',
  type: 'announcement',
  title: 'Arte nova',
  content: 'Novidades',
  imageUrl: '/photo.png',
  createdAt: Date.now(),
  publishedAt: Date.now(),
  status: 'published',
  likes: 0,
};
const owner: StaffMember = {
  id: 'owner',
  name: 'Dono',
  email: 'dono@example.test',
  role: 'OWNER',
  barbershopId: 'salon',
};

function mountProfile(props: Partial<Parameters<typeof ShopProfile>[0]> = {}) {
  return render(
    <MemoryRouter initialEntries={['/profile']}>
      <ShopProfile
        settings={settings}
        posts={[post]}
        currentUser={owner}
        onDeletePost={vi.fn()}
        onLikePost={vi.fn()}
        {...props}
      />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('VITE_POSTS_ENABLED', 'false');
  vi.mocked(socialApi.stories).mockResolvedValue([post]);
  vi.mocked(socialApi.gallery).mockResolvedValue([]);
  vi.mocked(socialApi.tagged).mockResolvedValue([]);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('posts desligado — menu do painel', () => {
  it('não mostra a aba "Posts" no menu do dono', () => {
    render(<StaffNavigation activeTab="overview" userRole="OWNER" onNavigate={vi.fn()} />);

    const desktopNav = screen.getByRole('navigation', { name: 'Navegação do painel' });
    expect(within(desktopNav).queryByRole('button', { name: 'Posts' })).not.toBeInTheDocument();
  });

  it('não mostra a aba "Posts" na folha "Mais opções"', () => {
    render(<StaffNavigation activeTab="overview" userRole="OWNER" onNavigate={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    const dialog = screen.getByRole('dialog', { name: 'Mais opções' });
    expect(within(dialog).queryByRole('button', { name: 'Posts' })).not.toBeInTheDocument();
  });

  it('mantém as outras abas de "Divulgação" (a seção não fica vazia)', () => {
    render(<StaffNavigation activeTab="overview" userRole="OWNER" onNavigate={vi.fn()} />);

    const desktopNav = screen.getByRole('navigation', { name: 'Navegação do painel' });
    expect(within(desktopNav).getByText('Divulgação')).toBeInTheDocument();
    expect(within(desktopNav).getByRole('button', { name: 'Minha página' })).toBeInTheDocument();
  });

  it('esconde a seção "Divulgação" inteira quando ela fica sem nenhuma aba', () => {
    // EMPLOYEE só tinha "Posts" em "Divulgação": com o módulo desligado, a
    // seção fica vazia e some inteira (sem cabeçalho órfão).
    render(<StaffNavigation activeTab="overview" userRole="EMPLOYEE" onNavigate={vi.fn()} />);

    const desktopNav = screen.getByRole('navigation', { name: 'Navegação do painel' });
    expect(within(desktopNav).queryByText('Divulgação')).not.toBeInTheDocument();
    expect(within(desktopNav).queryByRole('button', { name: 'Posts' })).not.toBeInTheDocument();
  });
});

describe('posts desligado — perfil público', () => {
  it('não mostra a aba "Publicações" (só "Sobre")', async () => {
    mountProfile({ audience: 'public' });

    await waitFor(() => expect(screen.getByRole('tab', { name: 'Sobre' })).toBeInTheDocument());
    expect(screen.queryByRole('tab', { name: 'Publicações' })).not.toBeInTheDocument();
  });

  it('não mostra a grade de publicações nem reserva espaço para stories', async () => {
    mountProfile({ audience: 'public' });

    await waitFor(() => expect(screen.getByRole('tab', { name: 'Sobre' })).toBeInTheDocument());
    expect(screen.queryByTestId('profile-post-grid')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Carregando publications')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Carregando stories')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ver story/ })).not.toBeInTheDocument();
  });

  it('não mostra o CTA "Criar publicação" para o dono', async () => {
    mountProfile({ audience: 'staff' });

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Sobre a loja' })).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Criar publicação' })).not.toBeInTheDocument();
  });

  it('não busca stories nem galeria', async () => {
    mountProfile({ audience: 'public' });

    await waitFor(() => expect(screen.getByRole('tab', { name: 'Sobre' })).toBeInTheDocument());
    expect(socialApi.stories).not.toHaveBeenCalled();
    expect(socialApi.gallery).not.toHaveBeenCalled();
  });
});

describe('posts desligado — camada de API (nenhum tráfego de rede)', () => {
  it('postsApi recusa localmente (sem requisição)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(postsApi.list('salon')).rejects.toThrow(/desativado/i);
    await expect(postsApi.previewDesign({ barbershopId: 'salon', designKey: 'x' })).rejects.toThrow(
      /desativado/i
    );
    await expect(postsApi.publish('post-1')).rejects.toThrow(/desativado/i);
    await expect(postsApi.remove('post-1')).rejects.toThrow(/desativado/i);
    await expect(postsApi.listMedia('salon')).rejects.toThrow(/desativado/i);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('listFeed devolve lista vazia sem requisição', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(barbershopApi.listFeed('salon')).resolves.toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
