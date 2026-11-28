import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient, apiFetch } from './apiClient';
import { postsApi, type DesignCatalog } from './postsApi';

vi.mock('./apiClient', async importOriginal => {
  const actual = await importOriginal<typeof import('./apiClient')>();
  return {
    ...actual,
    apiClient: vi.fn(),
    apiFetch: vi.fn(),
  };
});

const catalogPayload = {
  success: true,
  data: {
    segment: 'BARBERSHOP',
    designs: [],
    etag: '"etag-1"',
    advertisingRestricted: false,
    icons: ['scissors'],
  },
};

function jsonResponse(status: number, body?: unknown): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: new Headers({ etag: '"etag-1"' }),
    json: async () => body,
    text: async () => JSON.stringify(body ?? {}),
  } as unknown as Response;
}

beforeEach(() => {
  postsApi.clearDesignCache();
});

describe('postsApi — contrato Design v3', () => {
  it('cria post somente com os campos vivos do Design v3', async () => {
    vi.mocked(apiClient).mockResolvedValue({ success: true, data: { id: 'post-1' } });
    const payload = {
      barbershopId: 'shop-1',
      type: 'announcement' as const,
      postMode: 'both' as const,
      content: 'Legenda',
      format: 'portrait' as const,
      primaryMediaId: null,
      status: 'draft' as const,
      designKey: 'barbershop-ouro-escuro',
      designVersion: 1,
      designOverrides: { textScale: 1.1 },
      designContent: { headline: 'Título' },
    };

    await postsApi.create(payload);

    expect(apiClient).toHaveBeenCalledWith(
      '/api/posts',
      'POST',
      payload,
      expect.any(String),
    );
    expect(payload).not.toHaveProperty('templateKey');
    expect(payload).not.toHaveProperty('paletteKey');
    expect(payload).not.toHaveProperty('designOptions');
    expect(payload).not.toHaveProperty('priceSplit');
    expect(payload).not.toHaveProperty('title');
    expect(payload).not.toHaveProperty('ctaText');
    expect(payload).not.toHaveProperty('secondaryMediaId');
  });

  it('atualiza post somente com os campos vivos do Design v3', async () => {
    vi.mocked(apiClient).mockResolvedValue({ success: true, data: { id: 'post-1' } });
    const payload = {
      content: 'Legenda',
      postMode: 'both' as const,
      format: 'portrait' as const,
      primaryMediaId: null,
      designKey: 'barbershop-ouro-escuro',
      designVersion: 1,
      designOverrides: {},
      designContent: { headline: 'Título' },
    };

    await postsApi.update('post-1', payload);

    expect(apiClient).toHaveBeenCalledWith(
      '/api/posts/post-1',
      'PATCH',
      payload,
      expect.any(String),
    );
    expect(payload).not.toHaveProperty('templateKey');
    expect(payload).not.toHaveProperty('paletteKey');
    expect(payload).not.toHaveProperty('designOptions');
    expect(payload).not.toHaveProperty('priceSplit');
  });
});

describe('postsApi.listDesigns — revalidação ETag/304', () => {
  it('reaproveita o payload cacheado quando o servidor responde 304', async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce(jsonResponse(200, catalogPayload))
      .mockResolvedValueOnce(jsonResponse(304));

    const first = await postsApi.listDesigns('shop-1');
    const second = await postsApi.listDesigns('shop-1');

    expect(first.notModified).toBeUndefined();
    expect(second.notModified).toBe(true);
    expect(second.designs).toEqual(first.designs);
    expect(vi.mocked(apiFetch).mock.calls[1]?.[1]?.headers).toEqual({
      'If-None-Match': '"etag-1"',
    });
  });

  it('refaz a requisição sem ETag quando recebe 304 sem cache local', async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce(jsonResponse(304))
      .mockResolvedValueOnce(jsonResponse(200, catalogPayload));

    const result = await postsApi.listDesigns('shop-1', { etag: '"etag-1"' });

    expect(result.segment).toBe('BARBERSHOP');
    expect(result.designs).toEqual([]);
    expect(vi.mocked(apiFetch).mock.calls[0]?.[1]?.headers).toEqual({
      'If-None-Match': '"etag-1"',
    });
    expect(vi.mocked(apiFetch).mock.calls[1]?.[1]?.headers).toBeUndefined();
  });

  it('não transforma 304 repetido em catálogo vazio', async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce(jsonResponse(304))
      .mockResolvedValueOnce(jsonResponse(304));

    await expect(
      postsApi.listDesigns('shop-1', { etag: '"etag-1"' }),
    ).rejects.toMatchObject({ statusCode: 304 });
  });

  it('mantém o catálogo em memória por salão', async () => {
    const result: DesignCatalog = {
      segment: 'BARBERSHOP',
      designs: [],
      etag: '"etag-1"',
      advertisingRestricted: false,
      icons: [],
    };
    vi.mocked(apiFetch).mockResolvedValueOnce(jsonResponse(200, catalogPayload));
    await postsApi.listDesigns('shop-1');
    expect(result.designs).toEqual([]);
  });
});
