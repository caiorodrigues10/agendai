import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type OutreachSettings } from '../../../infra/adminOutreachApi';
import { card, input, primary, secondary, type TabProps } from './shared';

/** Reduz a foto para JPEG de até 1280px antes de enviar. */
async function toJpeg(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

function Photo({ src, onRemove }: { src: string; onRemove?: () => void }) {
  return (
    <figure className="space-y-1">
      <img src={src} alt="Foto do bot" className="h-32 w-32 rounded-xl object-cover" />
      {onRemove && <button type="button" className={secondary} onClick={onRemove}>Remover</button>}
    </figure>
  );
}

export function BotContent({ canManage, busy, run }: TabProps) {
  const [s, setS] = useState<OutreachSettings | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { api.settings().then(setS).catch(() => setFailed(true)); }, []);
  if (!s) return <div className={card}>{failed ? 'Não foi possível carregar. Recarregue a página.' : 'Carregando…'}</div>;

  const set = (patch: Partial<OutreachSettings>) => setS((old) => ({ ...old!, ...patch }));
  const pick = (files: FileList | null, first: boolean) => {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    void run(async () => {
      const images = await Promise.all(list.map(toJpeg));
      if (first) set({ firstImage: images[0] });
      else setS((old) => ({ ...old!, extraImages: [...old!.extraImages, ...images].slice(0, 5) }));
    });
  };

  return (
    <fieldset className={card} disabled={!canManage || busy}>
      <h2 className="text-lg font-bold">Primeira mensagem</h2>
      <textarea className={input} rows={4} maxLength={1000} aria-label="Primeira mensagem" value={s.firstMessage} onChange={(e) => set({ firstMessage: e.target.value })} />
      <p className="text-xs text-text-muted">Se preenchida, substitui o texto de todas as campanhas. Vazia, vale o texto de cada campanha. Aceita {'{{nome}}'} e {'{oi|olá}'}.</p>
      {s.firstImage ? <Photo src={s.firstImage} onRemove={() => set({ firstImage: null })} /> : <p className="text-sm">Usando a arte padrão.</p>}
      <label className="block text-sm">Trocar a primeira foto <input type="file" accept="image/*" onChange={(e) => { pick(e.target.files, true); e.target.value = ''; }} /></label>

      <h2 className="text-lg font-bold">Quando a pessoa demonstrar interesse</h2>
      <textarea className={input} rows={4} maxLength={1000} aria-label="Mensagem de interesse" placeholder="Vazia: usa a mensagem padrão. {{link}} vira o endereço do site." value={s.followUpMessage} onChange={(e) => set({ followUpMessage: e.target.value })} />
      <div className="flex flex-wrap gap-3">
        {s.extraImages.map((src, i) => <Photo key={i} src={src} onRemove={() => set({ extraImages: s.extraImages.filter((_, j) => j !== i) })} />)}
      </div>
      <label className="block text-sm">Adicionar fotos (até 5) <input type="file" accept="image/*" multiple onChange={(e) => { pick(e.target.files, false); e.target.value = ''; }} /></label>

      <button type="button" className={primary} onClick={() => void run(() => api.saveSettings(s), 'Mensagens e fotos salvas.')}>Salvar mensagens e fotos</button>
    </fieldset>
  );
}
