import React, { useCallback, useEffect, useState } from 'react';
import {
  LuChevronLeft as ChevronLeft,
  LuChevronRight as ChevronRight,
  LuDownload as Download,
  LuLoaderCircle as Loader2,
  LuMegaphone as Megaphone,
  LuTrash2 as Trash2,
} from 'react-icons/lu';
import { ModalShell, PageHeader, SectionSelect, Tabs } from '../../components/patterns';
import { Skeleton } from '../../components/patterns/skeletons';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Toast } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { isDesignPostsEnabled } from '../../config/features';
import { postsApi, type PostMedia } from '../../infra/postsApi';
import { FeedPost } from '../../types';
import { getErrorMessage } from '../../utils/errorMessage';
import { GalleryManager } from '../gallery';
import { PostEditor } from './PostEditor';
import { PostPreviewBox } from './PostPreviewBox';

type Tab = 'published' | 'draft';
type Section = 'posts' | 'gallery';

/**
 * Liga o gerador de artes ("Criar post"), a lista de posts e os rascunhos.
 *
 * Desligado (default): a tela vira só o envio de fotos (Galeria do perfil),
 * que aparecem em "Publicações" no perfil público. A flag é lida a cada
 * render em `isDesignPostsEnabled()` (`VITE_DESIGN_POSTS_ENABLED`), então os
 * testes alternam o modo com `vi.stubEnv`.
 */

// ─── Utilitários ───────────────────────────────────────────────

function downloadPostImage(imageUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = imageUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function statusBadge(status?: FeedPost['status']) {
  switch (status) {
    case 'published':
      return { label: 'Publicado', className: 'bg-success/15 text-success' };
    default:
      return { label: 'Rascunho', className: 'bg-bg text-text-muted' };
  }
}

function formatDate(ts?: number | null) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ─── Componente principal ─────────────────────────────────────

interface PostsManagerProps {
  openNewPost?: boolean;
  onCloseNewPost?: () => void;
}

export const PostsManager: React.FC<PostsManagerProps> = ({
  openNewPost = false,
  onCloseNewPost,
}) => {
  const { barbershopId } = useBarbershopFilters();
  const { user } = useAuth();
  const userId = user?.id ?? 'anon';

  const [tab, setTab] = useState<Tab>('published');
  const [section, setSection] = useState<Section>(isDesignPostsEnabled() ? 'posts' : 'gallery');
  const [page, setPage] = useState(1);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [total, setTotal] = useState(0);
  const [loadingList, setLoadingList] = useState(true);
  const [mediaLibrary, setMediaLibrary] = useState<PostMedia[]>([]);
  const [mediaLoading, setMediaLoading] = useState(true);
  const [mediaError, setMediaError] = useState(false);
  const [mediaVersion, setMediaVersion] = useState(0);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Ação WhatsApp
  const [whatsappPost, setWhatsappPost] = useState<FeedPost | null>(null);
  const [whatsappAudience, setWhatsappAudience] = useState<{
    eligible: number;
    whatsappConnected: boolean;
  } | null>(null);
  const [sendingWhatsapp, setSendingWhatsapp] = useState(false);

  // Exclusão
  const [deletingPost, setDeletingPost] = useState<FeedPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Editor
  const [editingPost, setEditingPost] = useState<FeedPost | 'new' | null>(null);
  const [actionInFlight, setActionInFlight] = useState<string | null>(null);

  useEffect(() => {
    if (openNewPost) setEditingPost('new');
  }, [openNewPost]);

  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ message: msg, type });
  }, []);

  const loadTab = useCallback(
    async (t: Tab, p: number) => {
      if (!barbershopId) return;
      setLoadingList(true);
      try {
        const res = await postsApi.list(barbershopId, { status: t, page: p, limit: 12 });
        setPosts(res.data);
        setTotal(res.meta.total);
        setPage(p);
      } catch (err) {
        showToast(getErrorMessage(err, 'Não foi possível carregar os posts.'), 'error');
      } finally {
        setLoadingList(false);
      }
    },
    [barbershopId, showToast]
  );

  const loadMeta = useCallback(async () => {
    if (!barbershopId) return;
    setMediaLoading(true);
    setMediaError(false);
    try {
      // Só as fotos da biblioteca do post: as fotos da galeria do perfil
      // (inGallery=true) são enviadas na sub-aba "Galeria do perfil" e não
      // aparecem aqui.
      setMediaLibrary(await postsApi.listMedia(barbershopId, { inGallery: false }));
    } catch {
      setMediaError(true);
    } finally {
      setMediaLoading(false);
    }
  }, [barbershopId]);

  useEffect(() => {
    if (!isDesignPostsEnabled()) return;
    void loadTab(tab, 1);
  }, [tab, loadTab]);
  useEffect(() => {
    if (!isDesignPostsEnabled()) return;
    void loadMeta();
  }, [loadMeta, mediaVersion]);

  const pageCount = Math.max(1, Math.ceil(total / 12));

  // ── Ações de linha ──────────────────────────────────────────

  const handlePublish = async (post: FeedPost) => {
    const key = `publish-${post.id}`;
    if (actionInFlight) return;
    setActionInFlight(key);
    try {
      await postsApi.publish(post.id);
      showToast('Post publicado no perfil.');
      void loadTab(tab, page);
    } catch (err) {
      showToast(getErrorMessage(err, 'Não foi possível publicar.'), 'error');
    } finally {
      setActionInFlight(null);
    }
  };

  const handleDelete = async () => {
    if (!deletingPost || deleting) return;
    setDeleting(true);
    try {
      await postsApi.remove(deletingPost.id);
      setDeletingPost(null);
      showToast('Rascunho removido.');
      void loadTab(tab, page);
    } catch (err) {
      showToast(getErrorMessage(err, 'Não foi possível excluir.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const openWhatsappConfirm = async (post: FeedPost) => {
    setWhatsappPost(post);
    setWhatsappAudience(null);
    try {
      const aud = await postsApi.whatsappAudience(post.id);
      setWhatsappAudience(aud);
    } catch (err) {
      showToast(getErrorMessage(err, 'Não foi possível verificar o público.'), 'error');
    }
  };

  const handleSendWhatsapp = async () => {
    if (!whatsappPost || sendingWhatsapp) return;
    setSendingWhatsapp(true);
    try {
      const res = await postsApi.sendWhatsapp(whatsappPost.id);
      showToast(`Enviando para ${res.queued} cliente${res.queued === 1 ? '' : 's'} no WhatsApp.`);
      setWhatsappPost(null);
    } catch (err) {
      showToast(getErrorMessage(err, 'Não foi possível iniciar o envio.'), 'error');
    } finally {
      setSendingWhatsapp(false);
    }
  };

  /** Reutilizar: cria um novo rascunho copiando conteúdo/visual. */
  const handleReuse = (post: FeedPost) => {
    setEditingPost(post);
  };

  // ── Render ──────────────────────────────────────────────────

  if (!isDesignPostsEnabled()) {
    return (
      <section className="flex flex-col gap-5">
        <PageHeader
          title="Fotos"
          description="Envie as fotos dos trabalhos do seu salão. Elas aparecem em Publicações no seu perfil."
        />
        <GalleryManager />
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <PageHeader
        title="Posts"
        description="Crie e publique artes do seu salão."
        actions={
          section === 'posts' ? (
            <button
              type="button"
              onClick={() => setEditingPost('new')}
              className="min-h-11 rounded-xl bg-accent px-4 font-bold text-accent-fg"
            >
              Criar post
            </button>
          ) : undefined
        }
      />

      {/* Seções: publicações do salão x fotos do perfil público */}
      <SectionSelect<Section>
        label="Área de conteúdo"
        options={[
          {
            id: 'posts',
            label: 'Publicações',
            description: 'Crie e acompanhe as artes publicadas no perfil.',
          },
          {
            id: 'gallery',
            label: 'Galeria do perfil',
            description: 'Organize as fotos que aparecem no perfil público.',
          },
        ]}
        value={section}
        onChange={setSection}
      />

      <div role="region" aria-label={section === 'gallery' ? 'Galeria do perfil' : 'Publicações'}>
        {section === 'gallery' ? (
          <GalleryManager />
        ) : (
          <>
            {/* Abas */}
            <Tabs<Tab>
              ariaLabel="Status dos posts"
              value={tab}
              onChange={value => {
                setTab(value);
                setPage(1);
              }}
              items={[
                { id: 'published', label: 'Publicados' },
                { id: 'draft', label: 'Rascunhos' },
              ]}
            />

            <div role="tabpanel" id={`tabpanel-${tab}`} aria-labelledby={`tab-${tab}`}>
              {/* Lista */}
              {loadingList ? (
                <div
                  className="grid grid-cols-2 gap-3 sm:grid-cols-3"
                  aria-busy
                  aria-label="Carregando posts"
                >
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-border bg-surface p-3 space-y-2"
                    >
                      <Skeleton variant="rounded" width="100%" height="8rem" />
                      <Skeleton width="75%" height="0.875rem" />
                      <Skeleton width="50%" height="0.625rem" />
                    </div>
                  ))}
                </div>
              ) : posts.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface p-10 text-center">
                  <Megaphone size={28} className="mx-auto text-text-muted" aria-hidden />
                  <p className="mt-3 text-sm font-semibold text-text-secondary">
                    {tab === 'published'
                      ? 'Nenhum post publicado ainda.'
                      : 'Nenhum rascunho salvo.'}
                  </p>
                  <p className="mt-1 text-xs text-text-muted">
                    {tab === 'draft'
                      ? 'Crie um post e salve como rascunho para continuar depois.'
                      : 'Use “Criar post” para começar.'}
                  </p>
                </div>
              ) : (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {posts.map(post => {
                    const badge = statusBadge(post.status);
                    return (
                      <li
                        key={post.id}
                        className="group rounded-xl border border-border bg-surface overflow-hidden"
                      >
                        <div className="relative bg-bg">
                          <PostPreviewBox
                            format={(post.format as any) ?? 'square'}
                            previewUrl={post.imageUrl ?? null}
                            className="!rounded-none !border-0"
                          />
                          <span
                            className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <span className="absolute right-2 bottom-2 rounded-full bg-black/50 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            {post.format === 'portrait'
                              ? '4:5'
                              : post.format === 'story'
                                ? '9:16'
                                : '1:1'}
                          </span>
                        </div>
                        <div className="p-3 space-y-1.5">
                          <p className="truncate text-sm font-semibold text-text-primary">
                            {post.title || 'Sem título'}
                          </p>
                          <p className="text-[11px] text-text-muted">
                            {post.status === 'published'
                              ? `Publicado: ${formatDate(post.publishedAt)}`
                              : `Editado: ${formatDate(post.createdAt)}`}
                          </p>
                          <PostRowActions
                            post={post}
                            busy={actionInFlight !== null}
                            onEdit={() => setEditingPost(post)}
                            onReuse={() => handleReuse(post)}
                            onPublish={() => void handlePublish(post)}
                            onDelete={() => setDeletingPost(post)}
                            onWhatsapp={() => void openWhatsappConfirm(post)}
                            onDownload={() =>
                              post.imageUrl &&
                              downloadPostImage(post.imageUrl, `post-${post.id}.png`)
                            }
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Paginação */}
              {pageCount > 1 && (
                <nav
                  aria-label="Paginação de posts"
                  className="flex items-center justify-center gap-2"
                >
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => void loadTab(tab, page - 1)}
                    className="flex min-h-11 items-center gap-1 rounded-xl border border-border px-3 text-sm font-semibold text-text-secondary disabled:opacity-40"
                  >
                    <ChevronLeft size={15} aria-hidden /> Anterior
                  </button>
                  <span className="text-xs text-text-muted" aria-current="page">
                    {page} de {pageCount}
                  </span>
                  <button
                    type="button"
                    disabled={page >= pageCount}
                    onClick={() => void loadTab(tab, page + 1)}
                    className="flex min-h-11 items-center gap-1 rounded-xl border border-border px-3 text-sm font-semibold text-text-secondary disabled:opacity-40"
                  >
                    Próxima <ChevronRight size={15} aria-hidden />
                  </button>
                </nav>
              )}
            </div>
          </>
        )}
      </div>
      {/* Editor */}
      {editingPost && (
        <PostEditor
          post={editingPost === 'new' ? null : editingPost}
          barbershopId={barbershopId!}
          userId={userId}
          mediaLibrary={mediaLibrary}
          onClose={() => {
            setEditingPost(null);
            if (openNewPost) onCloseNewPost?.();
          }}
          onSaved={newStatus => {
            setEditingPost(null);
            if (openNewPost) onCloseNewPost?.();
            setTab(newStatus);
            void loadTab(newStatus, 1);
          }}
          showToast={showToast}
          onMediaUploaded={m => setMediaLibrary(prev => [m, ...prev])}
          mediaLoading={mediaLoading}
          mediaError={mediaError}
          onRetryMedia={() => setMediaVersion(v => v + 1)}
          onMediaRemoved={id => setMediaLibrary(prev => prev.filter(m => m.id !== id))}
        />
      )}

      {/* Confirmação WhatsApp */}
      {whatsappPost && (
        <WhatsAppConfirm
          post={whatsappPost}
          audience={whatsappAudience}
          sending={sendingWhatsapp}
          onCancel={() => setWhatsappPost(null)}
          onConfirm={() => void handleSendWhatsapp()}
        />
      )}

      {/* Exclusão */}
      <ConfirmDialog
        open={!!deletingPost}
        title="Excluir rascunho"
        message="O rascunho será removido permanentemente. Deseja continuar?"
        confirmLabel="Excluir"
        variant="danger"
        loading={deleting}
        onCancel={() => setDeletingPost(null)}
        onConfirm={() => void handleDelete()}
      />

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </section>
  );
};

// ─── Ações por linha ───────────────────────────────────────────

interface RowActionsProps {
  post: FeedPost;
  busy: boolean;
  onEdit: () => void;
  onReuse: () => void;
  onPublish: () => void;
  onDelete: () => void;
  onWhatsapp: () => void;
  onDownload: () => void;
}

const PostRowActions: React.FC<RowActionsProps> = ({
  post,
  busy,
  onEdit,
  onReuse,
  onPublish,
  onDelete,
  onWhatsapp,
  onDownload,
}) => {
  if (post.status === 'published') {
    return (
      <div className="flex gap-1 pt-1">
        <button
          type="button"
          onClick={onWhatsapp}
          disabled={busy}
          title="Enviar pelo WhatsApp"
          className="flex-1 min-h-10 rounded-lg border border-border text-xs font-semibold text-text-secondary hover:border-accent/40 hover:text-accent disabled:opacity-40"
        >
          WhatsApp
        </button>
        <button
          type="button"
          onClick={onDownload}
          disabled={busy}
          title="Baixar PNG"
          className="min-h-10 rounded-lg border border-border px-2 text-text-secondary hover:border-accent/40 hover:text-accent disabled:opacity-40"
        >
          <Download size={14} aria-hidden />
        </button>
        <button
          type="button"
          onClick={onEdit}
          disabled={busy}
          title="Editar"
          className="min-h-10 rounded-lg border border-border px-2 text-xs font-semibold text-text-secondary hover:border-accent/40 hover:text-accent disabled:opacity-40"
        >
          Editar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-1 pt-1">
      <button
        type="button"
        onClick={onEdit}
        disabled={busy}
        className="flex-1 min-h-10 rounded-lg border border-border text-xs font-semibold text-text-secondary hover:border-accent/40 hover:text-accent disabled:opacity-40"
      >
        Editar
      </button>
      {post.status === 'draft' && (
        <button
          type="button"
          onClick={onPublish}
          disabled={busy}
          className="flex-1 min-h-10 rounded-lg bg-accent text-xs font-bold text-accent-fg hover:bg-accent-hover disabled:opacity-40"
        >
          Publicar
        </button>
      )}
      <button
        type="button"
        onClick={onDelete}
        disabled={busy}
        className="min-h-10 rounded-lg border border-border px-2 text-text-muted hover:border-danger/40 hover:text-danger disabled:opacity-40"
        aria-label="Excluir rascunho"
      >
        <Trash2 size={14} aria-hidden />
      </button>
    </div>
  );
};

// ─── Confirmação WhatsApp ─────────────────────────────────────

const WhatsAppConfirm: React.FC<{
  post: FeedPost;
  audience: { eligible: number; whatsappConnected: boolean } | null;
  sending: boolean;
  error?: string | null;
  onRetry?: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({ post, audience, sending, error, onRetry, onCancel, onConfirm }) => (
  <ModalShell
    open
    role="alertdialog"
    titleId="wa-title"
    title="Enviar pelo WhatsApp"
    loading={sending}
    onClose={onCancel}
    body={
      <>
        <p className="mt-1 text-sm text-text-secondary">
          A arte de “{post.title || 'Sem título'}” será enviada para os clientes do salão.
        </p>
        {error ? (
          <div className="mt-3">
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
            <button
              type="button"
              onClick={onRetry}
              disabled={sending}
              className="min-h-11 text-sm font-semibold text-accent disabled:opacity-50"
            >
              Tentar verificar clientes novamente
            </button>
          </div>
        ) : audience === null ? (
          <p className="mt-2 flex items-center gap-2 text-sm text-text-muted">
            <Loader2 size={14} className="animate-spin" aria-hidden /> Verificando clientes…
          </p>
        ) : !audience.whatsappConnected ? (
          <p className="mt-2 text-sm text-warning">
            O WhatsApp do salão não está conectado. Conecte nas configurações antes de enviar.
          </p>
        ) : (
          <p className="mt-2 text-sm text-text-secondary">
            <strong className="text-text-primary">{audience.eligible}</strong> cliente
            {audience.eligible === 1 ? '' : 's'} com WhatsApp receberão a mensagem.
          </p>
        )}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={sending}
            className="min-h-11 flex-1 rounded-xl border border-border font-bold text-text-secondary disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={sending || !!error || !audience?.whatsappConnected || audience.eligible === 0}
            className="min-h-11 flex-1 rounded-xl bg-accent font-bold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
          >
            {sending ? (
              <Loader2 size={16} className="mx-auto animate-spin" aria-hidden />
            ) : (
              'Enviar agora'
            )}
          </button>
        </div>
      </>
    }
  />
);