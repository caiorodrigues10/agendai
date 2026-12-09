import { useEffect, useState } from 'react';
import { LuTrash2 as Trash2 } from 'react-icons/lu';
import { SectionError } from '../../components/patterns';
import { useAuthOptional } from '../../contexts/AuthContext';
import { ApiError } from '../../infra/apiClient';
import { authStorage } from '../../infra/authStorage';
import { clientPortalApi } from '../../infra/clientPortalApi';
import { socialApi, type CommentsPage } from '../../infra/socialApi';
import { getErrorMessage } from '../../utils/errorMessage';
import { ClientPortalLogin } from '../client-portal/ClientPortalLogin';

export function PostComments({
  salonId,
  postId,
  onDeletedComment,
}: {
  salonId: string;
  postId: string;
  onDeletedComment?: (postId: string) => void;
}) {
  const auth = useAuthOptional();
  const staff = authStorage.getAccessToken() ? auth?.user ?? authStorage.getUser() : null;
  const [clientId, setClientId] = useState<string>();
  const [sessionExpired, setSessionExpired] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const canComment = socialApi.canComment() && !sessionExpired;
  const usesClientSession = canComment && !staff;
  const canModerate = staff?.role === 'MASTER_ADMIN' || (staff?.role === 'OWNER' && staff.barbershopId === salonId);
  const viewerId = staff?.id ?? clientId;

  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [comments, setComments] = useState<CommentsPage | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!usesClientSession) return;
    let active = true;
    void clientPortalApi.getMe().then(identity => {
      if (active) setClientId(identity.id);
    }).catch(() => {
      // A sessão ainda pode comentar. A API valida o token em cada mutação.
      if (active) setClientId(undefined);
    });
    return () => { active = false; };
  }, [usesClientSession]);

  useEffect(() => {
    let active = true;
    setComments(null);
    setLoadError(false);
    void socialApi.comments(salonId, postId, page).then(result => {
      if (!active) return;
      const lastPage = Math.max(1, Math.ceil(result.meta.total / result.meta.limit));
      if (page > lastPage) setPage(lastPage);
      else setComments(result);
    }).catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [salonId, postId, page, revision]);

  async function saveComment(commentId?: string) {
    const content = draft.trim();
    if (saving || !comments || (!commentId && !content)) return;
    setSaving(true);
    setError('');
    try {
      if (commentId) {
        await socialApi.deleteComment(salonId, postId, commentId);
        onDeletedComment?.(postId);
      } else {
        await socialApi.comment(salonId, postId, content);
        setDraft('');
        // A API ordena por criação crescente. Mostra a página do novo comentário.
        setPage(Math.ceil((comments.meta.total + 1) / comments.meta.limit));
      }
      setRevision(value => value + 1);
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 401) {
        setSessionExpired(true);
        setShowLogin(true);
      }
      setError(getErrorMessage(err, commentId ? 'Não foi possível excluir o comentário.' : 'Não foi possível publicar o comentário.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Comentários" className="space-y-3 px-4 py-4">
      <h3 className="text-sm font-bold text-text-primary">
        Comentários{comments && ` (${comments.meta.total})`}
      </h3>
      {loadError ? (
        <SectionError message="Não foi possível carregar os comentários." onRetry={() => setRevision(value => value + 1)} />
      ) : !comments ? (
        <p role="status" className="text-sm text-text-muted">Carregando comentários…</p>
      ) : (
        <>
          {comments.data.length === 0 ? (
            <p className="text-sm text-text-muted">Seja a primeira pessoa a comentar.</p>
          ) : (
            <ul className="space-y-3">
              {comments.data.map(comment => (
                <li key={comment.id} className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold text-text-primary">{comment.authorName}</p>
                    <p className="whitespace-pre-line break-words text-sm text-text-secondary">{comment.content}</p>
                  </div>
                  {canComment && (canModerate || (viewerId && viewerId === comment.authorId)) && (
                    <button
                      type="button"
                      className="grid min-h-11 min-w-11 place-items-center rounded-lg text-text-muted hover:text-danger disabled:opacity-50"
                      disabled={saving}
                      aria-label={`Excluir comentário de ${comment.authorName}`}
                      onClick={() => void saveComment(comment.id)}
                    >
                      <Trash2 size={16} aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {comments.meta.total > comments.meta.limit && (
            <nav aria-label="Páginas de comentários" className="flex justify-between gap-2">
              <button type="button" className="min-h-11 text-sm font-semibold text-accent disabled:opacity-50" disabled={saving || page === 1} onClick={() => setPage(page - 1)}>Anteriores</button>
              <button type="button" className="min-h-11 text-sm font-semibold text-accent disabled:opacity-50" disabled={saving || page * comments.meta.limit >= comments.meta.total} onClick={() => setPage(page + 1)}>Próximos</button>
            </nav>
          )}
        </>
      )}

      {canComment ? (
        <form onSubmit={event => { event.preventDefault(); void saveComment(); }}>
          <label className="block text-sm font-medium text-text-secondary">
            Adicionar comentário
            <textarea
              rows={2}
              maxLength={500}
              value={draft}
              disabled={saving}
              onChange={event => setDraft(event.target.value)}
              className="mt-1 block w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text-primary focus:border-accent"
            />
          </label>
          <button type="submit" disabled={!comments || saving || !draft.trim()} className="mt-2 min-h-11 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg disabled:opacity-50">
            Enviar comentário
          </button>
        </form>
      ) : showLogin ? (
        <ClientPortalLogin commentSalonId={salonId} onAuthenticated={() => {
          setSessionExpired(false);
          setShowLogin(false);
          setError('');
        }} />
      ) : (
        <button type="button" onClick={() => setShowLogin(true)} className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold text-text-primary hover:bg-surface-2">
          Entrar para comentar
        </button>
      )}
      {error && <SectionError message={error} />}
    </section>
  );
}
