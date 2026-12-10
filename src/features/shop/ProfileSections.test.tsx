/// <reference types="vitest/globals" />
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ProfileAbout, ProfileGrid, ProfileSkeleton } from './ProfileSections';
import { PostDetail } from './PostDetail';
import type { FeedPost, Service, ShopSettings } from '../../types';
import type { PublicSocialPost } from '../../infra/socialApi';
import type { ProfilePublicationItem } from './profilePublications';

const FORMATS = ['square', 'portrait', 'story'] as const;

function feedPost(format: FeedPost['format']): FeedPost {
  return {
    id: `post-${format}`,
    barbershopId: 'salon',
    type: 'announcement',
    title: `Post ${format}`,
    content: 'Conteúdo',
    imageUrl: `/arte-${format}.png`,
    createdAt: Date.now(),
    likes: 0,
    status: 'published',
    format,
  };
}

function detailPost(format: FeedPost['format']): PublicSocialPost {
  return { ...feedPost(format), shopName: 'Studio Teste' };
}

/** Opção B: célula 4:5 fixa; cover só no 4:5, contain em 1:1 e 9:16. */
const FIT: Record<FeedPost['format'], string> = {
  square: 'object-contain',
  portrait: 'object-cover',
  story: 'object-contain',
};

function publicationItems(posts: FeedPost[]): ProfilePublicationItem[] {
  return posts.map(post => ({
    kind: 'post',
    key: `post:${post.id}`,
    timestamp: post.publishedAt ?? post.createdAt,
    post,
  }));
}

function renderGrid(posts: FeedPost[]) {
  return render(
    <ProfileGrid
      items={publicationItems(posts)}
      onOpenPost={vi.fn()}
      onOpenPhoto={vi.fn()}
    />
  );
}

function settings(patch: Partial<ShopSettings> = {}): ShopSettings {
  return {
    shopName: 'Escritório Teste',
    whatsapp: '11999999999',
    schedule: [],
    businessSegment: 'LAW_FIRM',
    ...patch,
  };
}

function service(patch: Partial<Service> = {}): Service {
  return {
    id: 'svc-1',
    barbershopId: 'shop-1',
    name: 'Consulta inicial',
    price: 350,
    avgTimeMinutes: 60,
    icon: 'user',
    active: true,
    ...patch,
  } as Service;
}

describe('ProfileAbout', () => {
  it('não divulga preços no perfil público de segmento restrito', () => {
    render(<ProfileAbout settings={settings()} services={[service()]} />);
    expect(screen.getByText('Consulta inicial')).toBeInTheDocument();
    expect(screen.queryByText(/R\$\s*350/)).toBeNull();
  });

  it('mostra o preço no perfil público de segmento sem restrição', () => {
    render(
      <ProfileAbout
        settings={settings({ businessSegment: 'BARBERSHOP' })}
        services={[service({ name: 'Corte', price: 60 })]}
      />
    );
    expect(screen.getByText(/R\$\s*60/)).toBeInTheDocument();
  });

  it('lista apenas os serviços agendáveis pelo público', () => {
    render(
      <ProfileAbout
        settings={settings()}
        services={[service(), service({ id: 'svc-2', name: 'Audiência interna', publicBookable: false })]}
      />
    );
    expect(screen.getByText('Consulta inicial')).toBeInTheDocument();
    expect(screen.queryByText('Audiência interna')).toBeNull();
  });

  it('mostra registro da OAB e áreas de atuação', () => {
    render(
      <ProfileAbout
        settings={settings({ oabRegistration: 'SP 123456', practiceAreas: ['Trabalhista'] })}
        services={[service()]}
      />
    );
    expect(screen.getByText('OAB/SP nº 123456')).toBeInTheDocument();
    expect(screen.getByText('Trabalhista')).toBeInTheDocument();
  });
});

describe('ProfileGrid — tiles responsivos', () => {
  it('post só de texto usa tile quadrado e título limitado (sem rodapé de métricas)', () => {
    renderGrid([{ ...feedPost('square'), imageUrl: undefined, title: 'Corte + barba Agenda de sexta abriu' }]);
    const card = screen.getByRole('button');
    const title = card.querySelector('span.line-clamp-3');

    expect(card.className).toContain('aspect-square');
    expect(card.className).not.toContain('aspect-[4/5]');
    expect(title).toHaveClass('break-words', 'hyphens-auto', 'text-sm', 'font-semibold');
    // Curtidas/comentários saíram da grade: o tile fica só com o título.
    expect(card.querySelector('[data-testid="profile-post-footer"]')).toBeNull();
    expect(title?.parentElement).toBe(card);
  });

  it.each(FORMATS)('%s: célula 4:5 com fundo e o fit do formato', format => {
    renderGrid([feedPost(format)]);
    const card = screen.getByRole('button');
    expect(card.className).toContain('aspect-[4/5]');
    expect(card.className).toContain('bg-surface-2');
    expect(card.className).not.toContain('aspect-square');

    const img = card.querySelector('img');
    expect(img?.className).toContain(FIT[format]);
    if (format === 'portrait') expect(img?.className).not.toContain('object-contain');
    else expect(img?.className).not.toContain('object-cover');
  });

  it('grade mista mantém a célula 4:5 para os 3 formatos', () => {
    renderGrid(FORMATS.map(feedPost));
    const cards = screen.getAllByRole('button');
    expect(cards).toHaveLength(3);
    for (const card of cards) expect(card.className).toContain('aspect-[4/5]');
    expect(cards.filter(c => (c.querySelector('img')?.className ?? '').includes('object-cover'))).toHaveLength(1);
    expect(cards.filter(c => (c.querySelector('img')?.className ?? '').includes('object-contain'))).toHaveLength(2);
  });

  it('vídeo também respeita o fit do formato (sem corte em 1:1/9:16)', () => {
    const video: FeedPost = { ...feedPost('story'), imageUrl: undefined, videoUrl: '/clip.mp4' };
    renderGrid([video]);
    expect(screen.getByRole('button').querySelector('video')?.className).toContain('object-contain');
  });

  it('esqueleto de carregamento acompanha o 4:5 da grade', () => {
    const { container } = render(<ProfileSkeleton />);
    expect(container.querySelectorAll('[class*="aspect-[4/5]"]').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('[class*="aspect-square"]').length).toBe(0);
  });
});

describe('PostDetail — detalhe mostra a arte inteira', () => {
  it.each(FORMATS)('post %s é exibido com object-contain (sem corte)', format => {
    render(
      <MemoryRouter>
        <PostDetail salonId="salon" post={detailPost(format)} />
      </MemoryRouter>
    );
    const img = screen.getByAltText(`Post ${format}`);
    expect(img.className).toContain('object-contain');
    expect(img.className).toContain('max-h-[70dvh]');
    expect(img.className).not.toContain('object-cover');
  });
});
