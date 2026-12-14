/// <reference types="vitest/globals" />
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ShowcasePanel } from './ShowcasePanel';

const mocks = vi.hoisted(() => ({
  api: {
    listEntries: vi.fn(),
    createEntry: vi.fn(),
    hideEntry: vi.fn(),
    publishEntry: vi.fn(),
    deleteEntry: vi.fn(),
    reorder: vi.fn(),
  },
  barbershop: {
    services: [] as { id: string; name: string }[],
    staff: [] as { id: string; name: string }[],
    feed: [] as { id: string; title?: string; content: string }[],
    loading: false,
    feedError: null as string | null,
  },
}));

vi.mock('../../infra/showcaseApi', () => ({ showcaseApi: mocks.api }));
vi.mock('../../contexts/BarbershopContext', () => ({
  useBarbershop: () => mocks.barbershop,
}));
vi.mock('../../contexts/BarbershopFiltersContext', () => ({
  useBarbershopFilters: () => ({ barbershopId: 'shop-1' }),
}));

const entries = [
  {
    id: 'entry-draft',
    barbershopId: 'shop-1',
    postId: 'post-draft',
    title: 'Resultado em rascunho',
    mode: 'direct_service',
    mediaUrl: '',
    mediaType: 'image',
    status: 'DRAFT',
    position: 0,
  },
  {
    id: 'entry-published',
    barbershopId: 'shop-1',
    postId: 'post-published',
    title: 'Resultado publicado',
    mode: 'direct_service',
    mediaUrl: '',
    mediaType: 'image',
    status: 'PUBLISHED',
    position: 1,
  },
];

function renderPanel() {
  return render(
    <MemoryRouter initialEntries={['/app/showcase']}>
      <Routes>
        <Route path="/app/showcase" element={<ShowcasePanel />} />
        <Route path="/app/posts" element={<p>Publicações</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.barbershop = {
    services: [],
    staff: [],
    feed: [],
    loading: false,
    feedError: null,
  };
  mocks.api.listEntries.mockResolvedValue(entries);
});

describe('ShowcasePanel', () => {
  it('filters the loaded entries without requesting the list again', async () => {
    renderPanel();

    expect(await screen.findByText('Resultado em rascunho')).toBeInTheDocument();
    expect(screen.getByText('Resultado publicado')).toBeInTheDocument();
    expect(mocks.api.listEntries).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Publicados' }));

    expect(screen.getByText('Resultado publicado')).toBeInTheDocument();
    expect(screen.queryByText('Resultado em rascunho')).not.toBeInTheDocument();
    expect(mocks.api.listEntries).toHaveBeenCalledTimes(1);
  });

  it('explains when there are no feed posts and links to create one', async () => {
    renderPanel();
    await screen.findByText('Resultado em rascunho');
    fireEvent.click(screen.getByRole('button', { name: 'Criar resultado' }));

    expect(
      screen.getByText('Não há publicações no feed para mostrar nos Resultados.')
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Criar publicação' })).toHaveAttribute(
      'href',
      '/app/posts?novo=1'
    );
    expect(screen.queryByPlaceholderText('Título do resultado')).not.toBeInTheDocument();
  });

  it('shows that feed posts are still loading instead of reporting an empty feed', async () => {
    mocks.barbershop = { ...mocks.barbershop, loading: true };
    renderPanel();
    await screen.findByText('Resultado em rascunho');
    fireEvent.click(screen.getByRole('button', { name: 'Criar resultado' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Carregando publicações do feed...'
    );
    expect(screen.queryByText(/Não há publicações no feed/)).not.toBeInTheDocument();
  });

  it('shows feed loading failures explicitly instead of suggesting there are no posts', async () => {
    mocks.barbershop = {
      ...mocks.barbershop,
      feedError: 'Não foi possível carregar as publicações do feed.',
    };
    renderPanel();
    await screen.findByText('Resultado em rascunho');
    fireEvent.click(screen.getByRole('button', { name: 'Criar resultado' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar as publicações do feed.'
    );
    expect(screen.queryByRole('link', { name: 'Criar publicação' })).not.toBeInTheDocument();
  });
});
