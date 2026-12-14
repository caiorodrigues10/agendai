import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuEye as Eye,
  LuEyeOff as EyeOff,
  LuFilm as Film,
  LuGripVertical as GripVertical,
  LuImage as ImageIcon,
  LuLoaderCircle as Loader2,
  LuPlus as Plus,
  LuTrash2 as Trash2,
} from 'react-icons/lu';
import { PageHeader } from '../../components/patterns/PageHeader';
import { SmartSelect } from '../../components/ui/SmartSelect';
import { useBarbershop } from '../../contexts/BarbershopContext';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import {
  showcaseApi,
  ShowcaseEntry,
  ShowcaseImageAuthorization,
  ShowcaseMode,
} from '../../infra/showcaseApi';
import { getErrorMessage } from '../../utils/errorMessage';

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Rascunho',
  PUBLISHED: 'Publicado',
  HIDDEN: 'Oculto',
};

export const ShowcasePanel: React.FC = () => {
  const { barbershopId } = useBarbershopFilters();
  const { services, staff, feed, loading: feedLoading, feedError } = useBarbershop();
  const [entries, setEntries] = useState<ShowcaseEntry[]>([]);
  const [loadedBarbershopId, setLoadedBarbershopId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'DRAFT' | 'PUBLISHED' | 'HIDDEN'>('ALL');
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  // Create form
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPostId, setNewPostId] = useState('');
  const [newMode, setNewMode] = useState<ShowcaseMode>('direct_service');
  const [newAuthorization, setNewAuthorization] =
    useState<ShowcaseImageAuthorization>('team_confirmed');
  const [newServiceId, setNewServiceId] = useState('');
  const [newStaffId, setNewStaffId] = useState('');

  useEffect(() => {
    if (!barbershopId) return;
    let active = true;
    showcaseApi
      .listEntries(barbershopId)
      .then(result => {
        if (active) {
          setEntries(result);
          setError('');
          setLoadedBarbershopId(barbershopId);
        }
      })
      .catch(err => {
        if (active) {
          setEntries([]);
          setError(getErrorMessage(err, 'Erro ao carregar showcase.'));
          setLoadedBarbershopId(barbershopId);
        }
      });
    return () => {
      active = false;
    };
  }, [barbershopId]);

  const loading = Boolean(barbershopId && loadedBarbershopId !== barbershopId);
  const currentEntries = barbershopId && loadedBarbershopId === barbershopId ? entries : [];
  const availableFeedPosts = feed.filter(
    post => !currentEntries.some(entry => entry.postId === post.id)
  );
  const visibleEntries =
    filter === 'ALL' ? currentEntries : currentEntries.filter(entry => entry.status === filter);

  const handleCreate = async () => {
    if (!barbershopId || !newTitle.trim() || !newPostId) return;
    setCreating(true);
    setError('');
    try {
      const entry = await showcaseApi.createEntry(barbershopId, {
        postId: newPostId,
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
        mode: newMode,
        imageAuthorization: newAuthorization,
        serviceId: newServiceId || undefined,
        staffId: newStaffId || undefined,
      });
      setEntries(prev => [entry, ...prev]);
      setFilter('ALL');
      setShowCreate(false);
      setNewTitle('');
      setNewDescription('');
      setNewPostId('');
      setNewMode('direct_service');
      setNewAuthorization('team_confirmed');
      setNewServiceId('');
      setNewStaffId('');
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao criar resultado.'));
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (entry: ShowcaseEntry) => {
    if (!barbershopId) return;
    try {
      const updated =
        entry.status === 'PUBLISHED'
          ? await showcaseApi.hideEntry(barbershopId, entry.id)
          : await showcaseApi.publishEntry(barbershopId, entry.id);
      setEntries(prev => prev.map(e => (e.id === entry.id ? updated : e)));
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao alterar status.'));
    }
  };

  const handleDelete = async (entryId: string) => {
    if (!barbershopId) return;
    try {
      await showcaseApi.deleteEntry(barbershopId, entryId);
      setEntries(prev => prev.filter(e => e.id !== entryId));
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao remover.'));
    }
  };

  const handleDragStart = (idx: number) => {
    if (filter === 'ALL') setDragIdx(idx);
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    if (filter !== 'ALL') return;
    e.preventDefault();
    if (dragIdx === null || dragIdx === idx) return;
    const reordered = [...entries];
    const [moved] = reordered.splice(dragIdx, 1);
    reordered.splice(idx, 0, moved);
    setEntries(reordered);
    setDragIdx(idx);
  };

  const handleDragEnd = async () => {
    setDragIdx(null);
    if (!barbershopId || filter !== 'ALL') return;
    const order = entries.map((e, i) => ({ id: e.id, position: i }));
    try {
      await showcaseApi.reorder(barbershopId, order);
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao reordenar.'));
    }
  };

  if (barbershopId && loading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <Loader2 className="animate-spin text-accent" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Resultados do seu trabalho"
        description="Apresente os trabalhos do salão."
        actions={
          <button
            onClick={() => setShowCreate(!showCreate)}
            type="button"
            aria-expanded={showCreate}
            className="min-h-11 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-bold text-accent-fg"
          >
            {showCreate ? 'Fechar cadastro' : 'Criar resultado'}
          </button>
        }
      />

      {error && <p className="text-xs text-error">{error}</p>}

      {/* Create form */}
      {showCreate && (
        <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
          {feedLoading ? (
            <p role="status" className="text-sm text-text-secondary">
              Carregando publicações do feed...
            </p>
          ) : feedError ? (
            <p role="alert" className="text-sm text-danger">
              {feedError} Atualize a página e tente novamente.
            </p>
          ) : availableFeedPosts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-bg p-4">
              <p className="text-sm font-semibold text-text-primary">
                {feed.length === 0
                  ? 'Não há publicações no feed para mostrar nos Resultados.'
                  : 'Todas as publicações disponíveis já estão nos Resultados.'}
              </p>
              <p className="mt-1 text-xs text-text-secondary">
                Crie uma publicação para poder adicioná-la aos resultados do salão.
              </p>
              <Link
                to="/app/posts?novo=1"
                className="mt-3 inline-flex min-h-10 items-center rounded-lg bg-accent px-3 text-xs font-bold text-accent-fg"
              >
                Criar publicação
              </Link>
            </div>
          ) : (
            <>
              <SmartSelect
                value={newPostId || null}
                onChange={val => setNewPostId(val ?? '')}
                options={availableFeedPosts.map(post => ({
                  value: post.id,
                  label: post.title?.trim() || post.content.trim() || post.id,
                }))}
                placeholder="Post do feed *"
                size="sm"
                aria-label="Post do feed"
                required
              />
              <input
                type="text"
                placeholder="Título do resultado"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                className="w-full rounded-xl border border-border bg-bg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
              />
              <textarea
                placeholder="Descrição (opcional)"
                value={newDescription}
                onChange={e => setNewDescription(e.target.value)}
                rows={2}
                className="w-full rounded-xl border border-border bg-bg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none resize-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <SmartSelect
                  value={newMode}
                  onChange={val => setNewMode((val as ShowcaseMode) ?? 'direct_service')}
                  options={[
                    { value: 'direct_service', label: 'Agendar serviço' },
                    { value: 'whatsapp_evaluation', label: 'Avaliação no WhatsApp' },
                  ]}
                  placeholder="Modo"
                  size="sm"
                  aria-label="Modo"
                  clearable={false}
                />
                <SmartSelect
                  value={newAuthorization}
                  onChange={val =>
                    setNewAuthorization((val as ShowcaseImageAuthorization) ?? 'team_confirmed')
                  }
                  options={[
                    { value: 'team_confirmed', label: 'Autorizada pela equipe' },
                    { value: 'no_identifiable_client', label: 'Sem cliente identificável' },
                    { value: 'pending_review', label: 'Pendente de revisão' },
                  ]}
                  placeholder="Autorização da imagem"
                  size="sm"
                  aria-label="Autorização da imagem"
                  clearable={false}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <SmartSelect
                  value={newServiceId || null}
                  onChange={val => setNewServiceId(val ?? '')}
                  options={services.map(s => ({ value: s.id, label: s.name }))}
                  placeholder="Serviço (opcional)"
                  size="sm"
                  aria-label="Serviço"
                />
                <SmartSelect
                  value={newStaffId || null}
                  onChange={val => setNewStaffId(val ?? '')}
                  options={staff.map(s => ({ value: s.id, label: s.name }))}
                  placeholder="Profissional (opcional)"
                  size="sm"
                  aria-label="Profissional"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => void handleCreate()}
                  disabled={creating || !newTitle.trim() || !newPostId}
                  className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-bold text-accent-fg disabled:opacity-50"
                >
                  {creating ? <Loader2 className="animate-spin" size={14} /> : <Plus size={14} />}
                  Criar
                </button>
                <button
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-text-secondary hover:bg-surface-2"
                >
                  Cancelar
                </button>
              </div>
            </>
          )}
        </div>
      )}

      <div role="group" aria-label="Filtrar resultados" className="flex flex-wrap gap-2">
        {(
          [
            ['ALL', 'Todos'],
            ['DRAFT', 'Rascunhos'],
            ['PUBLISHED', 'Publicados'],
            ['HIDDEN', 'Ocultos'],
          ] as const
        ).map(([s, label]) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setDragIdx(null);
              setFilter(s);
            }}
            aria-pressed={filter === s}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
              filter === s
                ? 'bg-accent text-accent-fg'
                : 'bg-surface text-text-secondary hover:bg-surface-2'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {filter !== 'ALL' && entries.length > 0 && (
        <p className="text-xs text-text-muted">Para reordenar, selecione “Todos”.</p>
      )}

      {visibleEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
          <ImageIcon size={32} className="mx-auto text-text-muted" />
          <p className="mt-2 text-sm text-text-secondary">
            {currentEntries.length === 0
              ? 'Nenhum resultado publicado ainda.'
              : 'Nenhum resultado nesta situação.'}
          </p>
        </div>
      ) : (
        <ol aria-label="Resultados do Showcase" className="space-y-2">
          {visibleEntries.map((entry, idx) => (
            <li
              key={entry.id}
              draggable={filter === 'ALL'}
              onDragStart={() => handleDragStart(idx)}
              onDragOver={e => void handleDragOver(e, idx)}
              onDragEnd={() => void handleDragEnd()}
              className={`flex items-center gap-3 rounded-2xl border bg-surface p-3 transition-colors ${
                dragIdx === idx ? 'border-accent bg-accent/5' : 'border-border'
              }`}
            >
              <GripVertical
                size={16}
                className={`shrink-0 text-text-muted ${filter === 'ALL' ? 'cursor-grab' : 'cursor-not-allowed'}`}
              />

              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                {entry.mediaType?.startsWith('video') ? (
                  <div className="flex h-full items-center justify-center">
                    <Film size={16} className="text-text-muted" />
                  </div>
                ) : entry.mediaUrl ? (
                  <img
                    src={entry.mediaUrl}
                    alt={entry.altText || entry.title}
                    loading="lazy"
                    decoding="async"
                    width={48}
                    height={48}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <ImageIcon size={16} className="text-text-muted" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-text-primary">{entry.title}</p>
                <p className="text-xs text-text-muted">
                  {entry.serviceName || 'Sem serviço'} · {entry.mode}
                </p>
              </div>

              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  entry.status === 'PUBLISHED'
                    ? 'bg-success/15 text-success'
                    : entry.status === 'DRAFT'
                      ? 'bg-warning/15 text-warning'
                      : 'bg-surface-2 text-text-muted'
                }`}
              >
                {STATUS_LABELS[entry.status] ?? entry.status}
              </span>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => void handleToggleStatus(entry)}
                  className="rounded-lg p-2 text-text-muted hover:bg-surface-2"
                  title={entry.status === 'PUBLISHED' ? 'Ocultar' : 'Publicar'}
                >
                  {entry.status === 'PUBLISHED' ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
                <button
                  onClick={() => void handleDelete(entry.id)}
                  className="rounded-lg p-2 text-text-muted hover:bg-error/10 hover:text-error"
                  title="Remover"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};
