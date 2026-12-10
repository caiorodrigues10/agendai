import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PostDetail, buildPostShareUrl, buildProfileShareUrl } from './PostDetail';
import { socialApi, type PublicSocialPost } from '../../infra/socialApi';

beforeEach(() => {
  vi.spyOn(socialApi, 'comments').mockResolvedValue({ data: [], meta: { page: 1, total: 0, limit: 20 } });
});

const post: PublicSocialPost = {
  id: 'post-1', type: 'announcement', content: '', createdAt: Date.now(),
  likes: 0, shopName: 'Escritório', postMode: 'appointments',
  ctaText: 'Agendar atendimento',
};

describe('PostDetail', () => {
  it('exibe título e legenda sem mídia, sem bloco de comentários (removidos)', async () => {
    render(
      <MemoryRouter>
        <PostDetail
          salonId="salon"
          post={{ ...post, title: 'Feriado', content: 'Abriremos na segunda-feira.' }}
        />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: 'Feriado' })).toBeInTheDocument();
    expect(screen.getByText('Abriremos na segunda-feira.')).toBeInTheDocument();
    // Comentários (e o login inline de cliente para comentar) saíram do post.
    expect(socialApi.comments).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Ver mais comentários' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Receber código' })).not.toBeInTheDocument();
    expect(screen.queryByText(/comentário/i)).not.toBeInTheDocument();
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('buildProfileShareUrl — link público do perfil', () => {
  it('usa a origem pública (VITE_PUBLIC_SITE_URL) e a rota /s/salon/:id', () => {
    vi.stubEnv('VITE_PUBLIC_SITE_URL', 'https://agendai.example.com');

    expect(buildProfileShareUrl('salão 1')).toBe(
      'https://agendai.example.com/s/salon/sal%C3%A3o%201',
    );
  });

  it('sem a env, cai na origem atual da janela', () => {
    expect(buildProfileShareUrl('salon')).toBe(`${window.location.origin}/s/salon/salon`);
  });

  it('ignora barra final da env e deixa de mandar ?tab=profile (o back faz o redirect)', () => {
    vi.stubEnv('VITE_PUBLIC_SITE_URL', 'https://agendai.example.com/');

    const url = buildProfileShareUrl('salon');

    expect(url).toBe('https://agendai.example.com/s/salon/salon');
    expect(url).not.toContain('//s/');
    expect(url).not.toContain('?tab=profile');
    expect(url).not.toContain('/queue/');
  });
});

describe('buildPostShareUrl', () => {
  it('mantém a rota de post da SPA', () => {
    expect(buildPostShareUrl('salon', 'p1')).toBe(
      `${window.location.origin}/saloes/salon/posts/p1`,
    );
  });
});
