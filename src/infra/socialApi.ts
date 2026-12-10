import { apiClient } from './apiClient';
import { authStorage } from './authStorage';
import { isPostsEnabled } from '../config/features';
import type { FeedPost } from '../types';

export type PublicSocialPost = FeedPost & { shopName: string; shopLogoUrl?: string };
export interface PostComment {
  id: string; content: string; createdAt: string; authorId?: string; authorName: string;
}
export interface TaggedPost {
  id: string; postId: string; barbershopId: string; status: 'PENDING' | 'APPROVED'; post: PublicSocialPost;
}
export interface CommentsPage { data: PostComment[]; meta: { page: number; limit: number; total: number } }
export interface GalleryPhoto {
  id: string;
  url: string;
  mimeType: string;
  createdAt: string;
  /** Nome do serviço exibido na foto (opcional). */
  title?: string | null;
  /** Preço em centavos (opcional) — `null` = sem preço informado. */
  priceCents?: number | null;
}

const base = (salonId: string) => `/api/salons/${encodeURIComponent(salonId)}`;
const postPath = (salonId: string, postId: string) => `${base(salonId)}/posts/${encodeURIComponent(postId)}`;
const unwrap = <T,>(response: { data: T }): T => response.data;
const clientToken = () => localStorage.getItem('agendai_client_portal_access') || sessionStorage.getItem('agendai_client_portal_access') || '';
const token = () => authStorage.getAccessToken() || clientToken();
const sessionOptions = () => ({ retried: !authStorage.getAccessToken() && Boolean(clientToken()) });

/**
 * Leitura pública do perfil social do salão.
 *
 * Com o módulo de Posts desligado (default), as LISTAS (stories, gallery,
 * tagged) devolvem lista VAZIA sem tocar a rede; as rotas por id (post,
 * comentários) rejeitam localmente. Nenhum post publicado é exposto e o
 * front não faz requisição de feed social.
 */
export const socialApi = {
  canComment: () => Boolean(token()),
  getPost: (salonId: string, postId: string) => {
    if (!isPostsEnabled()) {
      return Promise.reject(new Error('O módulo de publicações está desativado.'));
    }
    return apiClient<{ data: PublicSocialPost }>(postPath(salonId, postId)).then(unwrap);
  },
  comments: (salonId: string, postId: string, page = 1) => {
    if (!isPostsEnabled()) return Promise.resolve<CommentsPage>({ data: [], meta: { page, limit: 0, total: 0 } });
    return apiClient<CommentsPage>(`${postPath(salonId, postId)}/comments?page=${page}`);
  },
  comment: (salonId: string, postId: string, content: string) => {
    if (!isPostsEnabled()) {
      return Promise.reject(new Error('O módulo de publicações está desativado.'));
    }
    return apiClient<{ data: PostComment }>(`${postPath(salonId, postId)}/comments`, 'POST', { content }, token(), sessionOptions()).then(unwrap);
  },
  deleteComment: async (salonId: string, postId: string, commentId: string) => {
    if (!isPostsEnabled()) {
      throw new Error('O módulo de publicações está desativado.');
    }
    await apiClient(`${postPath(salonId, postId)}/comments/${encodeURIComponent(commentId)}`, 'DELETE', undefined, token(), sessionOptions());
  },
  stories: (salonId: string) => {
    if (!isPostsEnabled()) return Promise.resolve<FeedPost[]>([]);
    return apiClient<{ data: FeedPost[] }>(`${base(salonId)}/stories`).then(unwrap);
  },
  gallery: (salonId: string) => {
    if (!isPostsEnabled()) return Promise.resolve<GalleryPhoto[]>([]);
    return apiClient<{ data: GalleryPhoto[] }>(`${base(salonId)}/gallery`).then(unwrap);
  },
  tagged: (salonId: string, pending = false) => {
    if (!isPostsEnabled()) return Promise.resolve<TaggedPost[]>([]);
    return apiClient<{ data: TaggedPost[] }>(`${base(salonId)}/tagged?pending=${pending}`, 'GET', undefined, pending ? authStorage.getAccessToken() || '' : undefined).then(unwrap);
  },
  requestTag: async (salonId: string, postId: string, targetBarbershopId: string) => {
    if (!isPostsEnabled()) {
      throw new Error('O módulo de publicações está desativado.');
    }
    await apiClient(`${postPath(salonId, postId)}/tags`, 'POST', { targetBarbershopId }, authStorage.getAccessToken() || '');
  },
  moderateTag: async (salonId: string, tagId: string, approve: boolean) => {
    if (!isPostsEnabled()) {
      throw new Error('O módulo de publicações está desativado.');
    }
    await apiClient(`${base(salonId)}/tags/${encodeURIComponent(tagId)}`, 'PATCH', { approve }, authStorage.getAccessToken() || '');
  },
};
