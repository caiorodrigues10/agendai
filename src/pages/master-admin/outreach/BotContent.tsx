import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type OutreachSettings } from '../../../infra/adminOutreachApi';
import { card, input, primary, secondary, type TabProps } from './shared';
import { READY_MESSAGE } from './readyMessage';
import { ActivateCategory } from './CampaignState';
import { CategorySelect } from './CategorySelect';
import { useCategories } from './useCategories';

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

function Bubble({ text, image, mine = true }: { text?: string; image?: string | null; mine?: boolean }) {
  return (
    <div className={`max-w-[80%] space-y-1 rounded-2xl p-2 text-sm ${mine ? 'ml-auto border border-accent' : 'bg-surface-2'}`}>
      {image && <img src={image} alt="" className="w-48 rounded-xl" />}
      {text && <p className="whitespace-pre-wrap break-words">{text}</p>}
    </div>
  );
}

const FOLLOW_UP = 'Que bom! 😊 Olha mais um pouco do AgendaJá. O primeiro mês é grátis, depois é só R$ 15 por mês:\nhttps://agendaja.dev.br/';

/** Mostra um exemplo: nome "Maria" e a primeira opção de cada {a|b}. */
const sample = (text: string) =>
  text.replace(/\{\{\s*nome\s*\}\}/gi, 'Maria').replace(/\{\{\s*link\s*\}\}/gi, 'https://agendaja.dev.br/').replace(/\{([^{}|]+)\|[^{}]*\}/g, '$1');

function CategoryContent({ canManage, busy, run, category }: TabProps & { category: string }) {
  const [s, setS] = useState<OutreachSettings | null>(null);
  const [failed, setFailed] = useState(false);
  const [art, setArt] = useState<string | null>(null);
  useEffect(() => { api.defaultImage().then((r) => setArt(r.image && `data:image/png;base64,${r.image}`)).catch(() => setArt(null)); }, []);
  useEffect(() => { api.settings(category).then((r) => setS(category !== 'global' ? r : { ...r, firstMessage: r.firstMessage || READY_MESSAGE, followUpMessage: r.followUpMessage || FOLLOW_UP })).catch(() => setFailed(true)); }, [category]);
  if (!s) return <div className={card}>{failed ? 'Não foi possível carregar. Recarregue a página.' : 'Carregando…'}</div>;

  const set = (patch: Partial<OutreachSettings>) => setS((old) => ({ ...old!, ...patch }));
  const pick = (files: FileList | null, target: 'firstImage' | 'secondImage' | 'extra') => {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    void run(async () => {
      const images = await Promise.all(list.map(toJpeg));
      if (target !== 'extra') set({ [target]: images[0] });
      else setS((old) => ({ ...old!, extraImages: [...old!.extraImages, ...images].slice(0, 6) }));
    });
  };

  return (
    <fieldset className={card} disabled={!canManage || busy}>
      <h2 className="text-lg font-bold">Primeira mensagem</h2>
      <textarea className={input} rows={4} maxLength={1000} aria-label="Primeira mensagem" value={s.firstMessage} onChange={(e) => set({ firstMessage: e.target.value })} />
      <p className="text-xs text-text-muted">Escreva {'{{nome}}'} onde quiser o nome da pessoa.</p>
      {s.firstImage && <p className="text-sm font-bold">1ª no envio (vai junto com o texto)</p>}
      {s.firstImage ? <Photo src={s.firstImage} onRemove={() => set(category === 'global' ? { firstImage: null } : { firstImage: s.secondImage ?? null, secondImage: null })} /> : <p className="text-sm">{category === 'global' ? 'Usando a arte padrão.' : 'Sem foto: sai só o texto até você enviar uma.'}</p>}
      <label className="block text-sm">Trocar a primeira foto <input type="file" className="mt-2 block w-full min-h-11 text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border file:border-border file:bg-surface-2 file:px-4 file:text-sm file:font-bold file:text-text-primary" accept="image/*" onChange={(e) => { pick(e.target.files, 'firstImage'); e.target.value = ''; }} /></label>
      {s.secondImage && <p className="text-sm font-bold">2ª no envio (vai logo depois, sem texto)</p>}
      {s.secondImage && <Photo src={s.secondImage} onRemove={() => set({ secondImage: null })} />}
      {s.firstImage && s.secondImage && <button type="button" className={secondary} onClick={() => set({ firstImage: s.secondImage, secondImage: s.firstImage })}>Inverter a ordem das fotos</button>}
      <label className="block text-sm">{s.secondImage ? 'Trocar a segunda foto' : 'Adicionar segunda foto (opcional)'} <input type="file" disabled={category !== 'global' && !s.firstImage} className="mt-2 block w-full min-h-11 text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border file:border-border file:bg-surface-2 file:px-4 file:text-sm file:font-bold file:text-text-primary" accept="image/*" onChange={(e) => { pick(e.target.files, 'secondImage'); e.target.value = ''; }} /></label>

      <h2 className="text-lg font-bold">Quando a pessoa demonstrar interesse</h2>
      <textarea className={input} rows={4} maxLength={1000} aria-label="Mensagem de interesse" placeholder="Vazia: usa a mensagem padrão. {{link}} vira o endereço do site." value={s.followUpMessage} onChange={(e) => set({ followUpMessage: e.target.value })} />
      <div className="flex flex-wrap gap-3">
        {s.extraImages.map((src, i) => <Photo key={i} src={src} onRemove={() => set({ extraImages: s.extraImages.filter((_, j) => j !== i) })} />)}
      </div>
      <p className="text-sm font-bold">Fotos da 2ª resposta: {s.extraImages.length} de 6</p>
      <label className="block text-sm">Adicionar fotos (até 6) <input type="file" className="mt-2 block w-full min-h-11 text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border file:border-border file:bg-surface-2 file:px-4 file:text-sm file:font-bold file:text-text-primary" accept="image/*" multiple onChange={(e) => { pick(e.target.files, 'extra'); e.target.value = ''; }} /></label>

      <h2 className="text-lg font-bold">Prévia da conversa</h2>
      <div className="space-y-2">
        <Bubble image={s.firstImage ?? (category === 'global' ? art : null)} text={s.firstMessage ? sample(s.firstMessage) : category === 'global' ? sample(READY_MESSAGE) : '(sem mensagem salva)'} />
        {s.secondImage && <Bubble image={s.secondImage} />}
        <Bubble mine={false} text="quero" />
        <Bubble text={sample(s.followUpMessage || FOLLOW_UP)} />
        {s.extraImages.map((src, i) => <Bubble key={i} image={src} />)}
      </div>

      <button type="button" className={primary} onClick={() => void run(async () => { await api.saveSettings(s, category); }, 'Mensagens e fotos salvas.')}>Salvar mensagens e fotos</button>
    </fieldset>
  );
}

export function BotContent(props: TabProps) {
  const { list, active, channel } = useCategories();
  const [chosen, setId] = useState(active.id);
  const id = channel || chosen || active.id;
  const separate = list.find((c) => c.id === id)?.ownNumber;

  return (
    <div className="space-y-3">
      {!channel && (
        <div className={card}>
          <CategorySelect list={list} value={id} onChange={setId} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">{separate ? 'Esta categoria envia pelo número próprio dela.' : <>Envios ativos em <strong>{active.name}</strong>. Editar mensagens não troca a categoria de envio.</>}</p>
            <ActivateCategory id={id} {...props} />
          </div>
        </div>
      )}
      {id && <CategoryContent key={id} category={id} {...props} />}
    </div>
  );
}
