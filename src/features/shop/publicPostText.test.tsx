/// <reference types="vitest/globals" />
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ProfileGrid } from './ProfileSections';
import { PostDetail } from './PostDetail';
import { publicPostCta, publicPostTitle, resolvePublicPostText } from './publicPostText';
import type { FeedPost } from '../../types';
import type { PublicSocialPost } from '../../infra/socialApi';
import type { ProfilePublicationItem } from './profilePublications';

/**
 * Post novo salvo pelo editor Design v3: as colunas legadas (`title`/
 * `ctaText`) ficam **nulas** — o texto vive em `designContent`.
 */
function designV3Post(patch: Partial<FeedPost> = {}): FeedPost {
  return {
    id: 'post-v3',
    barbershopId: 'salon',
    type: 'announcement',
    content: '',
    imageUrl: '/arte-v3.png',
    createdAt: Date.now(),
    likes: 0,
    status: 'published',
    format: 'square',
    title: undefined,
    ctaText: undefined,
    designContent: {
      headline: 'Hoje abrimos às 09:00.',
      cta: 'Agende pelo link',
    },
    ...patch,
  };
}

describe('resolvePublicPostText', () => {
  it('usa designContent quando as colunas legadas vieram vazias', () => {
    expect(resolvePublicPostText(designV3Post())).toEqual({
      title: 'Hoje abrimos às 09:00.',
      ctaText: 'Agende pelo link',
    });
  });

  it('a coluna legada tem precedência sobre o designContent', () => {
    const post = designV3Post({ title: 'Título antigo', ctaText: 'CTA antigo' });
    expect(resolvePublicPostText(post)).toEqual({
      title: 'Título antigo',
      ctaText: 'CTA antigo',
    });
  });

  it('trata título só com espaços como vazio e cai no designContent', () => {
    const post = designV3Post({ title: '   ' });
    expect(publicPostTitle(post)).toBe('Hoje abrimos às 09:00.');
  });

  it('não inventa título quando não existe nenhum', () => {
    const post = designV3Post({ designContent: { headline: '   ' } });
    expect(publicPostTitle(post)).toBeUndefined();
    expect(publicPostCta(post)).toBeUndefined();
  });

  it('ignora designContent fora de formato (array/primitive)', () => {
    const post = designV3Post({
      designContent: undefined,
      title: undefined,
      ctaText: undefined,
    });
    expect(publicPostTitle(post)).toBeUndefined();
  });
});

describe('feed e perfil público com post novo (Design v3)', () => {
  function publicationItems(posts: FeedPost[]): ProfilePublicationItem[] {
    return posts.map(post => ({
      kind: 'post',
      key: `post:${post.id}`,
      timestamp: post.publishedAt ?? post.createdAt,
      post,
    }));
  }

  it('o tile do perfil mostra o headline do designContent, sem texto sintético', () => {
    render(
      <ProfileGrid
        items={publicationItems([designV3Post()])}
        onOpenPost={vi.fn()}
        onOpenPhoto={vi.fn()}
      />
    );
    expect(screen.getByText('Hoje abrimos às 09:00.')).toBeInTheDocument();
    expect(screen.queryByText('Publicação do salão')).toBeNull();
    expect(screen.queryByText(/indisponível/i)).toBeNull();
  });

  it('o detalhe mostra o headline e o CTA do designContent', () => {
    const post: PublicSocialPost = { ...designV3Post(), shopName: 'Studio Teste' };
    render(
      <MemoryRouter>
        <PostDetail salonId="salon" post={post} />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: 'Hoje abrimos às 09:00.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Agende pelo link' })).toBeInTheDocument();
  });

  it('o detalhe não mostra campo de título vazio quando não há texto algum', () => {
    const post: PublicSocialPost = {
      ...designV3Post({ designContent: undefined }),
      content: '',
      shopName: 'Studio Teste',
    };
    render(
      <MemoryRouter>
        <PostDetail salonId="salon" post={post} />
      </MemoryRouter>
    );
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });
});
