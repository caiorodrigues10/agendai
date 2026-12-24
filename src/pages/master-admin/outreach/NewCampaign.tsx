import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api } from '../../../infra/adminOutreachApi';
import { READY_MESSAGE } from './readyMessage';
import { card, input, primary, secondary, type TabProps } from './shared';

export function NewCampaign({ busy, run }: Pick<TabProps, 'busy' | 'run'>) {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [preview, setPreview] = useState({ of: '', text: '' });

  useEffect(() => {
    if (!message.trim()) return undefined;
    let active = true;
    const timer = window.setTimeout(() => {
      api.preview(message)
        .then((r) => { if (active) setPreview({ of: message, text: r.text }); })
        .catch(() => { if (active) setPreview({ of: message, text: message }); });
    }, 600);
    return () => { active = false; window.clearTimeout(timer); };
  }, [message]);

  const save = () =>
    run(async () => {
      const image = imageUrl.trim();
      await api.create({ name, message, ...(image ? { imageUrl: image } : {}) });
      setName('');
      setMessage('');
      setImageUrl('');
    }, 'Rascunho salvo. Agora é só iniciar na lista abaixo.');

  return (
    <div className={`${card} grid gap-5 space-y-0 lg:grid-cols-2`}>
      <div className="space-y-3">
        <h2 className="text-lg font-bold">Nova campanha</h2>
        <button type="button" className={secondary} onClick={() => { setMessage(READY_MESSAGE); if (!name.trim()) setName('Apresentação do AgendaJá'); }}>Usar mensagem pronta</button>
        <input className={input} maxLength={160} aria-label="Nome da campanha" placeholder="Nome da campanha" value={name} onChange={(e) => setName(e.target.value)} />
        <textarea className={input} rows={6} maxLength={1000} aria-label="Mensagem" placeholder="Escreva a mensagem (mínimo de 20 caracteres)" value={message} onChange={(e) => setMessage(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          {[['Nome', '{{nome}}'], ['Link do site', '{{link}}'], ['Saudação variada', '{Olá|Oi|E aí}']].map(([label, token]) => (
            <button key={token} type="button" className={secondary} onClick={() => setMessage((m) => `${m}${m && !m.endsWith(' ') ? ' ' : ''}${token}`)}>{label}</button>
          ))}
        </div>
        <input className={input} type="url" aria-label="Imagem" placeholder="Link da imagem (https), opcional" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
        <button type="button" className={primary} disabled={busy || name.trim().length < 3 || message.trim().length < 20} onClick={save}>Salvar rascunho</button>
      </div>
      <div className="flex min-h-64 flex-col justify-end gap-2 rounded-3xl bg-surface-2 p-4">
        <p className="text-center text-xs text-text-muted">Como chega para a Maria</p>
        {imageUrl.startsWith('https://') && <img src={imageUrl} alt="Imagem da campanha" className="max-h-48 self-end rounded-2xl object-cover" />}
        <p className="max-w-[90%] self-end whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-accent p-3 text-sm text-accent-fg">
          {!message.trim() && 'Sua mensagem aparece aqui.'}
          {message.trim() && (preview.of === message ? preview.text : 'Atualizando…')}
        </p>
      </div>
    </div>
  );
}
