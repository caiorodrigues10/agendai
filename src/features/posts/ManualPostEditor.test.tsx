import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { postsApi, type PostMedia } from '../../infra/postsApi';
import type { FeedPost } from '../../types';
import { draftKey } from './draftStorage';
import { ManualPostEditor, type ManualPostEditorProps } from './ManualPostEditor';

const post: FeedPost = {
  id: 'post-1', type: 'announcement', content: 'Legenda original', title: 'Título original',
  status: 'draft', createdAt: 1, likes: 0, postMode: 'both',
};
const photo: PostMedia = {
  id: 'foto-1', url: '/foto.jpg', mimeType: 'image/jpeg', size: 1000, createdAt: '2026-12-01', inGallery: false,
};
const localKey = draftKey('user', 'salon', 'new');

function openEditor(overrides: Partial<ManualPostEditorProps> = {}) {
  const props: ManualPostEditorProps = {
    barbershopId: 'salon', userId: 'user', post: null, mediaLibrary: [],
    onClose: vi.fn(), onSaved: vi.fn(), showToast: vi.fn(), onMediaUploaded: vi.fn(), ...overrides,
  };
  return { ...render(<ManualPostEditor {...props} />), props };
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(postsApi, 'create').mockResolvedValue(post);
  vi.spyOn(postsApi, 'update').mockResolvedValue(post);
  vi.spyOn(postsApi, 'publish').mockResolvedValue({ ...post, status: 'published' });
});

it('publica título e legenda sem consultar o gerador ou exigir foto', async () => {
  const templates = vi.spyOn(postsApi, 'templates');
  const preview = vi.spyOn(postsApi, 'preview');
  const { props } = openEditor();
  fireEvent.change(screen.getByRole('textbox', { name: 'Título' }), { target: { value: 'Novos horários' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Legenda' }), { target: { value: 'Atendimento até as 20h.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));
  await waitFor(() => expect(props.onSaved).toHaveBeenCalledWith('published', expect.objectContaining({ id: post.id })));
  expect(postsApi.create).toHaveBeenCalledWith(expect.objectContaining({
    title: 'Novos horários', content: 'Atendimento até as 20h.', primaryMediaId: null, status: 'draft',
  }));
  expect(postsApi.publish).toHaveBeenCalledWith(post.id);
  expect(templates).not.toHaveBeenCalled();
  expect(preview).not.toHaveBeenCalled();
  expect(localStorage.getItem(localKey)).toBeNull();
});

it('impede publicação vazia e permite salvar o rascunho incompleto', async () => {
  const { props } = openEditor();
  fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Adicione um título');
  expect(postsApi.create).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
  await waitFor(() => expect(props.onSaved).toHaveBeenCalledWith('draft', expect.objectContaining({ id: post.id })));
  expect(postsApi.publish).not.toHaveBeenCalled();
});

it('retoma o texto do rascunho anterior e uma publicação interrompida, inclusive após reabrir', async () => {
  localStorage.setItem(localKey, JSON.stringify({
    version: 2, title: 'Meu rascunho', content: 'Legenda', templateKey: 'agenda-aberta', savedAt: 1,
  }));
  vi.mocked(postsApi.publish).mockRejectedValueOnce(new Error('Serviço indisponível'));
  const first = openEditor();
  expect(screen.getByRole('textbox', { name: 'Título' })).toHaveValue('Meu rascunho');
  fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Serviço indisponível');
  first.unmount();
  const { props } = openEditor();
  fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));
  await waitFor(() => expect(props.onSaved).toHaveBeenCalledWith('published', expect.objectContaining({ id: post.id })));
  expect(postsApi.create).toHaveBeenCalledTimes(1);
  expect(postsApi.publish).toHaveBeenNthCalledWith(2, post.id);
});

it('edita o post publicado no mesmo registro e preserva a arte e o vídeo legados', async () => {
  const { props } = openEditor({
    post: { ...post, status: 'published', templateKey: 'antes-depois', imageUrl: '/arte.png', videoUrl: '/video.mp4', primaryMediaId: photo.id },
    mediaLibrary: [photo],
  });
  expect(screen.getByRole('img', { name: 'Foto do post' })).toHaveAttribute('src', '/arte.png');
  fireEvent.change(screen.getByRole('textbox', { name: 'Título' }), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
  await waitFor(() => expect(props.onSaved).toHaveBeenCalledWith('published', expect.objectContaining({ id: post.id })));
  expect(postsApi.update).toHaveBeenCalledWith(post.id, { title: null, content: post.content });
  expect(postsApi.create).not.toHaveBeenCalled();
  expect(postsApi.publish).not.toHaveBeenCalled();
});

it('permite escolher foto da biblioteca e publicar só a foto', async () => {
  const { props } = openEditor({ mediaLibrary: [photo] });
  fireEvent.click(screen.getByRole('button', { name: 'Biblioteca de fotos' }));
  fireEvent.click(screen.getByRole('button', { name: 'Selecionar foto 1' }));
  expect(screen.getByRole('img', { name: 'Foto do post' })).toHaveAttribute('src', photo.url);
  fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));
  await waitFor(() => expect(props.onSaved).toHaveBeenCalledWith('published', expect.objectContaining({ id: post.id })));
  expect(postsApi.create).toHaveBeenCalledWith(expect.objectContaining({ primaryMediaId: photo.id }));
});

it('remove explicitamente a arte antiga ao salvar o rascunho editado', async () => {
  const { props } = openEditor({ post: { ...post, imageUrl: '/arte.png' } });
  fireEvent.click(screen.getByRole('button', { name: 'Remover do post' }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
  await waitFor(() => expect(props.onSaved).toHaveBeenCalledWith('draft', expect.objectContaining({ id: post.id })));
  expect(postsApi.update).toHaveBeenCalledWith(post.id, expect.objectContaining({ primaryMediaId: null }));
  expect(postsApi.create).not.toHaveBeenCalled();
});

it('valida o arquivo e usa a foto enviada pelo usuário ao criar o post', async () => {
  const upload = vi.spyOn(postsApi, 'uploadMedia').mockResolvedValue(photo);
  const { props } = openEditor();
  const input = screen.getByLabelText('Arquivo de foto');
  fireEvent.change(input, { target: { files: [new File(['texto'], 'foto.txt', { type: 'text/plain' })] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('Formato inválido');
  expect(upload).not.toHaveBeenCalled();
  const file = new File(['imagem'], 'foto.jpg', { type: 'image/jpeg' });
  fireEvent.change(input, { target: { files: [file] } });
  await waitFor(() => expect(props.onMediaUploaded).toHaveBeenCalledWith(photo));
  expect(upload).toHaveBeenCalledWith('salon', file);
  fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));
  await waitFor(() => expect(props.onSaved).toHaveBeenCalledWith('published', expect.objectContaining({ id: post.id })));
  expect(postsApi.create).toHaveBeenCalledWith(expect.objectContaining({ primaryMediaId: photo.id }));
});
