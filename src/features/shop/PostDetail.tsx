/* eslint-disable jsx-a11y/media-has-caption -- mídia enviada pelo salão não possui trilha de legenda separada */
import React, { useState } from 'react';
import { LuShare2 as Share2, LuX as X } from 'react-icons/lu';
import type { PublicSocialPost } from '../../infra/socialApi';
import { Link } from 'react-router-dom';
import { getPublicSiteUrl } from '../../marketing/siteUrl';
import { publicPostCta, publicPostTitle } from './publicPostText';

export function buildPostShareUrl(salonId: string, postId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/saloes/${encodeURIComponent(salonId)}/posts/${encodeURIComponent(postId)}`;
}

/**
 * Link público do perfil: a rota `/s/salon/:id` é servida pelo backend (fora do
 * prefixo /api) com as meta tags Open Graph e só então redireciona para o app —
 * sem ela o crawler lê o index.html da SPA e não vê prévia nenhuma. O host do
 * frontend precisa reescrever `/s/*` para a API (ver docs/agents/BUSINESS_RULES.md).
 */
export function buildProfileShareUrl(salonId: string): string {
  return `${getPublicSiteUrl()}/s/salon/${encodeURIComponent(salonId)}`;
}

export async function shareUrl(url: string, title?: string): Promise<'shared' | 'copied' | 'cancelled'> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  if (nav?.share) {
    try {
      await nav.share({ title: title || 'Agenda Já', url });
      return 'shared';
    } catch (err) {
      if ((err as Error | null)?.name === 'AbortError') return 'cancelled';
    }
  }
  if (!nav?.clipboard?.writeText) throw new Error('Compartilhamento indisponível neste navegador');
  await nav.clipboard.writeText(url);
  return 'copied';
}


function formatDate(value: string | number): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}


function shopInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(w => w[0])
      .join('')
      .toUpperCase() || 'S'
  );
}


export interface PostDetailProps {
  salonId: string;
  post: PublicSocialPost;
  /** @deprecated Curtidas foram removidas da publicação; a prop é ignorada. */
  onLike?: (postId: string) => void | Promise<void>;
  /** Quando presente, renderiza botão de fechar (uso em modal). */
  onClose?: () => void;
  /** @deprecated Comentários foram removidos da publicação; a prop é ignorada. */
  onDeletedComment?: (postId: string) => void;
}

export const PostDetail: React.FC<PostDetailProps> = ({ salonId, post, onClose }) => {
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const handleShare = async () => {
    try {
      const result = await shareUrl(buildPostShareUrl(salonId, post.id), publicPostTitle(post));
      setShareFeedback(result === 'copied' ? 'Link copiado!' : null);
      window.setTimeout(() => setShareFeedback(null), 2500);
    } catch {
      setShareFeedback('Não foi possível compartilhar.');
    }
  };

  // Título e CTA públicos: fallback do Design v3 (`designContent`) quando as
  // colunas legadas vieram vazias — sem texto sintético de post.
  const publicTitle = publicPostTitle(post);
  const publicCta = publicPostCta(post);

  return (
    <div className="flex flex-col bg-surface" data-testid="post-detail">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
        <div className="w-9 h-9 rounded-full bg-accent/10 border border-border overflow-hidden flex items-center justify-center shrink-0">
          {post.shopLogoUrl ? (
            <img src={post.shopLogoUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="text-xs font-black text-accent">{shopInitials(post.shopName)}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <Link to={`/queue/${encodeURIComponent(salonId)}?tab=profile`} className="text-sm font-bold text-text-primary truncate hover:underline">{post.shopName}</Link>
          <p className="text-2xs text-text-muted">{formatDate(post.createdAt)}</p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-text-muted hover:text-text-primary"
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {(post.imageUrl || post.videoUrl) && (
        <div className="bg-black flex items-center justify-center max-h-[70dvh] overflow-hidden">
          {post.videoUrl ? (
            <video
              src={post.videoUrl}
              poster={post.imageUrl}
              controls
              preload="metadata"
              className="max-h-[70dvh] w-auto max-w-full object-contain"
            />
          ) : (
            <img src={post.imageUrl} alt={publicTitle || 'Publicação'} className="max-h-[70dvh] w-auto max-w-full object-contain" />
          )}
        </div>
      )}

      <div className="px-4 py-3 flex items-center border-b border-border">
        <button
          type="button"
          onClick={() => void handleShare()}
          className="flex items-center gap-1.5 text-xs font-bold text-text-secondary hover:text-accent ml-auto"
        >
          <Share2 size={18} />
          <span>{shareFeedback || 'Compartilhar'}</span>
        </button>
      </div>

      {(publicTitle || post.content) && (
        <div className="px-4 py-3 border-b border-border">
          {publicTitle && <h2 className="text-sm font-bold text-text-primary">{publicTitle}</h2>}
          {post.content && (
            <p className="mt-1 break-words text-sm text-text-secondary leading-relaxed whitespace-pre-line">
              {post.content}
            </p>
          )}
        </div>
      )}

      {(post.postMode || publicCta) && <div className="flex gap-2 px-4 py-3">
        {post.postMode !== 'queue' && <Link to={`/queue/${encodeURIComponent(salonId)}?tab=appointments`} className="flex-1 rounded-xl bg-accent px-3 py-3 text-center text-xs font-bold text-accent-fg">{publicCta || 'Agendar'}</Link>}
        {post.postMode !== 'appointments' && <Link to={`/queue/${encodeURIComponent(salonId)}?tab=queue`} className="flex-1 rounded-xl border border-border px-3 py-3 text-center text-xs font-bold text-text-primary">{post.postMode === 'queue' ? publicCta || 'Entrar na fila' : 'Entrar na fila'}</Link>}
      </div>}
    </div>
  );
};