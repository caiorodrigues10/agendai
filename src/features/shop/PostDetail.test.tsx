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
  templateKey: 'advocacia-consumidor', ctaText: 'Salve esta lista',
};

describe('PostDetail action labels', () => {
  it('keeps legal art copy separate from the appointment link', async () => {
    render(<MemoryRouter><PostDetail salonId="office" post={post} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Agendar atendimento' })).toHaveAttribute('href', '/queue/office?tab=appointments');
    expect(screen.queryByRole('link', { name: 'Salve esta lista' })).not.toBeInTheDocument();
    expect(await screen.findByText('Seja a primeira pessoa a comentar.')).toBeInTheDocument();
  });

  it('preserves the custom appointment label for existing generic posts', async () => {
    render(<MemoryRouter><PostDetail salonId="salon" post={{ ...post, templateKey: 'servico-destaque', ctaText: 'Agendar corte' }} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Agendar corte' })).toHaveAttribute('href', '/queue/salon?tab=appointments');
    expect(await screen.findByText('Seja a primeira pessoa a comentar.')).toBeInTheDocument();
  });

  it('exibe título e legenda sem mídia e permite ler outras páginas de comentários como visitante', async () => {
    const first = { id: 'a', content: 'Primeiro comentário', authorName: 'João', createdAt: '2026-10-01' };
    vi.mocked(socialApi.comments)
      .mockResolvedValueOnce({ data: [first], meta: { page: 1, limit: 1, total: 2 } })
      .mockResolvedValueOnce({ data: [{ ...first, id: 'b', content: 'Outro comentário' }], meta: { page: 2, limit: 1, total: 2 } });
    render(<MemoryRouter><PostDetail salonId="salon" post={{ ...post, title: 'Feriado', content: 'Abriremos na segunda-feira.' }} /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Feriado' })).toBeInTheDocument();
    expect(screen.getByText('Abriremos na segunda-feira.')).toBeInTheDocument();
    expect(await screen.findByText(first.content)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excluir comentário/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Próximos' }));
    expect(await screen.findByText('Outro comentário')).toBeInTheDocument();
    expect(socialApi.comments).toHaveBeenLastCalledWith('salon', 'post-1', 2);
    expect(screen.getByRole('button', { name: 'Entrar para comentar' })).toBeInTheDocument();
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
