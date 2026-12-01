/// <reference types="vitest/globals" />
/**
 * Feature flag do módulo de Posts (`VITE_POSTS_ENABLED`) — camada de API.
 *
 * Garante que, com o módulo DESLIGADO, NENHUMA requisição de posts sai do
 * navegador: `/api/posts*`, `/api/feed` e o feed social público.
 *
 * A garantia é local (antes do `fetch`): o spy em `globalThis.fetch` prova
 * que nenhuma chamada de rede aconteceu.
 */
import { postsApi } from './postsApi';
import { barbershopApi } from './barbershopApi';
import { socialApi } from './socialApi';

beforeEach(() => {
  vi.stubEnv('VITE_POSTS_ENABLED', 'false');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('posts desligado — postsApi', () => {
  it('nenhuma operação de posts sai para a rede', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const file = new File(['x'], 'x.png', { type: 'image/png' });

    await expect(postsApi.list('salon')).rejects.toThrow(/desativado/i);
    await expect(postsApi.listDesigns('salon')).rejects.toThrow(/desativado/i);
    await expect(
      postsApi.previewDesign({ barbershopId: 'salon', designKey: 'x' })
    ).rejects.toThrow(/desativado/i);
    await expect(
      postsApi.create({ barbershopId: 'salon', type: 'announcement', content: 'oi' })
    ).rejects.toThrow(/desativado/i);
    await expect(postsApi.update('post-1', { content: 'x' })).rejects.toThrow(/desativado/i);
    await expect(postsApi.publish('post-1')).rejects.toThrow(/desativado/i);
    await expect(postsApi.whatsappAudience('post-1')).rejects.toThrow(/desativado/i);
    await expect(postsApi.sendWhatsapp('post-1')).rejects.toThrow(/desativado/i);
    await expect(postsApi.remove('post-1')).rejects.toThrow(/desativado/i);
    await expect(postsApi.listMedia('salon')).rejects.toThrow(/desativado/i);
    await expect(postsApi.uploadMedia('salon', file)).rejects.toThrow(/desativado/i);
    await expect(postsApi.deleteMedia('media-1')).rejects.toThrow(/desativado/i);

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('posts desligado — barbershopApi (feed e config)', () => {
  it('listFeed devolve lista vazia sem requisição', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(barbershopApi.listFeed('salon')).resolves.toEqual([]);
    await expect(barbershopApi.listFeed()).resolves.toEqual([]);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('escrita no feed e config de posts é recusada sem requisição', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(
      barbershopApi.addPost({ barbershopId: 'salon', type: 'announcement', content: 'oi' })
    ).rejects.toThrow(/desativado/i);
    await expect(barbershopApi.deletePost('post-1')).rejects.toThrow(/desativado/i);
    await expect(barbershopApi.updatePost('post-1', { content: 'oi' })).rejects.toThrow(/desativado/i);
    await expect(barbershopApi.getPostConfig('salon')).rejects.toThrow(/desativado/i);
    await expect(barbershopApi.savePostConfig('salon', true)).rejects.toThrow(/desativado/i);

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('posts desligado — socialApi (leitura pública)', () => {
  it('listas voltam vazias sem requisição', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(socialApi.stories('salon')).resolves.toEqual([]);
    await expect(socialApi.gallery('salon')).resolves.toEqual([]);
    await expect(socialApi.tagged('salon')).resolves.toEqual([]);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('post por id e comentários são recusados sem requisição', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(socialApi.getPost('salon', 'post-1')).rejects.toThrow(/desativado/i);
    await expect(socialApi.comment('salon', 'post-1', 'oi')).rejects.toThrow(/desativado/i);
    await expect(socialApi.deleteComment('salon', 'post-1', 'c-1')).rejects.toThrow(/desativado/i);
    await expect(socialApi.requestTag('salon', 'post-1', 'other')).rejects.toThrow(/desativado/i);
    await expect(socialApi.moderateTag('salon', 'tag-1', true)).rejects.toThrow(/desativado/i);

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('posts ligado — o módulo continua funcionando', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_POSTS_ENABLED', 'true');
  });

  it('listFeed volta a consultar a API', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    await expect(barbershopApi.listFeed('salon')).resolves.toEqual([]);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0]?.[0])).toContain('/api/feed');
  });
});
