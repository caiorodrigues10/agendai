import { useContext, useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ModalShell } from '../../components/patterns/ModalShell';
import { Button } from '../../components/ui/Button';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { SmartSelect } from '../../components/ui/SmartSelect';
import { BarbershopContext } from '../../contexts/BarbershopContext';
import { postsApi, type PostMedia } from '../../infra/postsApi';
import { ManualPostSchema, type ManualPostFormData } from '../../schemas';
import { isAdvertisingRestricted } from '../../shared/segments';
import type { FeedPost } from '../../types';
import { getErrorMessage } from '../../utils/errorMessage';
import { clearDraft, readDraft, writeDraft, type DraftEnvelope } from './draftStorage';
import { PostPhotoField } from './PostPhotoField';

interface LocalDraft extends DraftEnvelope, ManualPostFormData {
  primaryMediaId: string | null;
  savedPostId?: string;
}

export interface ManualPostEditorProps {
  post: FeedPost | null;
  barbershopId: string;
  userId: string;
  mediaLibrary: PostMedia[];
  mediaLoading?: boolean;
  mediaError?: boolean;
  onMediaUploaded: (media: PostMedia) => void;
  onMediaRemoved?: (id: string) => void;
  onRetryMedia?: () => void;
  onClose: () => void;
  onSaved: (status: 'draft' | 'published', post: FeedPost) => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
}

const linkOptions = [
  { value: 'appointments', label: 'Agenda' },
  { value: 'queue', label: 'Fila' },
  { value: 'both', label: 'Fila e agenda' },
] as const;

export function ManualPostEditor({
  post, barbershopId, userId, mediaLibrary, mediaLoading, mediaError, onMediaUploaded,
  onMediaRemoved, onRetryMedia, onClose, onSaved, showToast,
}: ManualPostEditorProps) {
  const settings = useContext(BarbershopContext)?.settings;
  const restricted = isAdvertisingRestricted(settings?.businessSegment);
  const fixedMode = restricted || settings?.operationMode === 'APPOINTMENTS_ONLY' ? 'appointments'
    : settings?.operationMode === 'QUEUE_ONLY' ? 'queue' : null;
  const [draft] = useState(() => post ? null : readDraft<LocalDraft>(userId, barbershopId, 'new', 2));
  const savedPostId = useRef(post?.id ?? draft?.savedPostId);
  const published = post?.status === 'published';
  const { register, handleSubmit, control, watch, setError, clearErrors, formState: { errors } } =
    useForm<ManualPostFormData>({
      resolver: zodResolver(ManualPostSchema),
      mode: 'onBlur',
      defaultValues: {
        title: post?.title ?? draft?.title ?? '',
        content: post?.content ?? draft?.content ?? '',
        postMode: fixedMode ?? post?.postMode ?? draft?.postMode ?? 'both',
        ctaText: post?.ctaText ?? draft?.ctaText ?? '',
      },
    });
  const [title, content, postMode, ctaText] = watch(['title', 'content', 'postMode', 'ctaText']);
  // undefined preserva inclusive a imagem pronta de uma publicação antiga.
  const [photoChange, setPhotoChange] = useState<string | null | undefined>(post ? undefined : draft?.primaryMediaId);
  const primaryMediaId = photoChange === undefined ? post?.primaryMediaId ?? null : photoChange;
  const selectedPhoto = mediaLibrary.find(photo => photo.id === primaryMediaId);
  const photoUrl = photoChange === undefined && post?.imageUrl ? post.imageUrl : selectedPhoto?.url;
  const [mediaBusy, setMediaBusy] = useState(false);
  const [action, setAction] = useState<'draft' | 'publish' | 'update' | null>(null);
  const saving = useRef(false);
  const finished = useRef(false);
  const busy = mediaBusy || action !== null;

  useEffect(() => {
    if (post || finished.current) return;
    writeDraft<LocalDraft>(userId, barbershopId, 'new', 2, {
      title, content, postMode, ctaText, primaryMediaId, savedPostId: savedPostId.current,
    });
  }, [post, userId, barbershopId, title, content, postMode, ctaText, primaryMediaId]);

  const save = async (values: ManualPostFormData, target: 'draft' | 'publish' | 'update') => {
    if (saving.current || mediaBusy) return;
    if (target !== 'draft' && !values.title && !values.content && !primaryMediaId && !photoUrl && !post?.videoUrl) {
      setError('title', { message: 'Adicione um título, uma legenda ou uma foto para publicar.' }, { shouldFocus: true });
      return;
    }
    saving.current = true;
    setAction(target);
    clearErrors('root');
    try {
      const mode = fixedMode ?? values.postMode;
      const buttonText = restricted ? undefined : values.ctaText || null;
      let saved: FeedPost;
      if (savedPostId.current) {
        saved = await postsApi.update(savedPostId.current, {
          title: values.title || null,
          content: values.content,
          ...(mode !== post?.postMode && { postMode: mode }),
          ...(buttonText !== undefined && (!post || buttonText !== (post.ctaText ?? null)) && { ctaText: buttonText }),
          ...(photoChange !== undefined && { primaryMediaId: photoChange }),
        });
      } else {
        saved = await postsApi.create({
          barbershopId, type: 'announcement', status: 'draft', title: values.title || undefined,
          content: values.content, primaryMediaId, postMode: mode, ctaText: buttonText || undefined,
        });
        savedPostId.current = saved.id;
        // Se a publicação falhar, reabrir o editor retoma este rascunho.
        writeDraft<LocalDraft>(userId, barbershopId, 'new', 2, { ...values, primaryMediaId, savedPostId: saved.id });
      }
      if (target === 'publish') saved = await postsApi.publish(saved.id);
      finished.current = true;
      if (!post) clearDraft(userId, barbershopId, 'new');
      showToast(target === 'draft' ? 'Rascunho salvo.' : target === 'update' ? 'Alterações salvas.' : 'Post publicado no perfil.');
      onSaved(target === 'draft' ? 'draft' : 'published', saved);
    } catch (error) {
      setError('root', { message: getErrorMessage(error, 'Não foi possível salvar o post. Tente novamente.') });
    } finally {
      saving.current = false;
      setAction(null);
    }
  };

  return (
    <ModalShell open variant="sheet" titleId="post-editor-title" onClose={onClose} loading={busy}
      title={<h2 className="text-lg font-bold text-text-primary">{post ? 'Editar post' : 'Novo post'}</h2>}
      body={
        <form id="manual-post-form" noValidate className="space-y-4"
          onSubmit={handleSubmit(values => save(values, published ? 'update' : 'publish'))}>
          <Field label="Título" error={errors.title?.message}>
            <input {...register('title')} maxLength={200} className={FIELD_CONTROL} disabled={busy} />
          </Field>
          <Field label="Legenda" error={errors.content?.message}>
            <textarea {...register('content')} maxLength={5000} rows={4} className={FIELD_CONTROL} disabled={busy} />
          </Field>
          <PostPhotoField
            barbershopId={barbershopId} photoUrl={photoUrl} selectedId={primaryMediaId}
            mediaLibrary={mediaLibrary} mediaLoading={mediaLoading} mediaError={mediaError} disabled={busy}
            onChange={setPhotoChange} onBusy={setMediaBusy} onMediaUploaded={onMediaUploaded}
            onMediaRemoved={onMediaRemoved} onRetryMedia={onRetryMedia}
          />
          {!restricted && <details className="rounded-xl border border-border px-3">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-text-secondary">Link da publicação</summary>
            <div className="space-y-3 pb-3">
              {!fixedMode && <Controller control={control} name="postMode" render={({ field }) => (
                <SmartSelect label="Destino" options={[...linkOptions]} value={field.value} disabled={busy} clearable={false}
                  onChange={value => { if (value) field.onChange(value); }} />
              )} />}
              <Field label="Texto do botão" error={errors.ctaText?.message}>
                <input {...register('ctaText')} placeholder="Usar texto padrão" maxLength={120} className={FIELD_CONTROL} disabled={busy} />
              </Field>
            </div>
          </details>}
          {errors.root?.message && <p role="alert" className="text-sm text-danger">{errors.root.message}</p>}
        </form>
      }
      footer={
        <>
          {!published && <Button variant="secondary" className="flex-1" disabled={busy} loading={action === 'draft'}
            onClick={handleSubmit(values => save(values, 'draft'))}>Salvar rascunho</Button>}
          <Button type="submit" form="manual-post-form" className="flex-1" disabled={busy}
            loading={action === 'publish' || action === 'update'}>{published ? 'Salvar alterações' : 'Publicar'}</Button>
        </>
      }
    />
  );
}
