import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type OutreachSettings } from '../../../infra/adminOutreachApi';
import { card, input, primary, secondary, type TabProps } from './shared';
import { READY_MESSAGE } from './readyMessage';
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
  const pick = (files: FileList | null, first: boolean) => {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    void run(async () => {
      const images = await Promise.all(list.map(toJpeg));
      if (first) set({ firstImage: images[0] });
      else setS((old) => ({ ...old!, extraImages: [...old!.extraImages, ...images].slice(0, 6) }));
    });
  };

  return (
    <fieldset className={card} disabled={!canManage || busy}>
      <h2 className="text-lg font-bold">Primeira mensagem</h2>
      <textarea className={input} rows={4} maxLength={1000} aria-label="Primeira mensagem" value={s.firstMessage} onChange={(e) => set({ firstMessage: e.target.value })} />
      {category === 'global' ? (
        <>
          <label className="flex gap-2 text-sm font-bold"><input type="checkbox" checked={s.overrideCampaigns} onChange={(e) => set({ overrideCampaigns: e.target.checked })} />Todos recebem esta mensagem</label>
          <p className="text-xs text-text-muted">Marcado: vale o texto acima. Desmarcado: vale o texto escrito em cada campanha.</p>
        </>
      ) : <p className="text-xs text-text-muted">Todos os contatos desta categoria recebem o texto acima.</p>}
      <p className="text-xs text-text-muted">Escreva {'{{nome}}'} onde quiser o nome da pessoa.</p>
      {s.firstImage ? <Photo src={s.firstImage} onRemove={() => set({ firstImage: null })} /> : <p className="text-sm">Usando a arte padrão.</p>}
      <label className="block text-sm">Trocar a primeira foto <input type="file" accept="image/*" onChange={(e) => { pick(e.target.files, true); e.target.value = ''; }} /></label>

      <h2 className="text-lg font-bold">Quando a pessoa demonstrar interesse</h2>
      <textarea className={input} rows={4} maxLength={1000} aria-label="Mensagem de interesse" placeholder="Vazia: usa a mensagem padrão. {{link}} vira o endereço do site." value={s.followUpMessage} onChange={(e) => set({ followUpMessage: e.target.value })} />
      <label className="block text-sm">Palavras que indicam interesse, separadas por vírgula
        <input className={input} maxLength={500} placeholder="Vazio: sim, quero, preço, como funciona…" value={s.interestWords} onChange={(e) => set({ interestWords: e.target.value })} />
      </label>
      <p className="text-xs text-text-muted">Se preencher, só as suas palavras valem. Respostas com "não" nunca contam.</p>
      <div className="flex flex-wrap gap-3">
        {s.extraImages.map((src, i) => <Photo key={i} src={src} onRemove={() => set({ extraImages: s.extraImages.filter((_, j) => j !== i) })} />)}
      </div>
      <p className="text-sm font-bold">Fotos da 2ª resposta: {s.extraImages.length} de 6</p>
      <label className="block text-sm">Adicionar fotos (até 6) <input type="file" accept="image/*" multiple onChange={(e) => { pick(e.target.files, false); e.target.value = ''; }} /></label>

      <h2 className="text-lg font-bold">Prévia da conversa</h2>
      <div className="space-y-2">
        <Bubble image={s.firstImage ?? art} text={(category !== 'global' || s.overrideCampaigns) && s.firstMessage ? sample(s.firstMessage) : category === 'global' ? sample(READY_MESSAGE) : '(sem mensagem salva)'} />
        <Bubble mine={false} text={s.interestWords.split(',')[0].trim() || 'quero'} />
        <Bubble text={sample(s.followUpMessage || FOLLOW_UP)} />
        {s.extraImages.map((src, i) => <Bubble key={i} image={src} />)}
      </div>

      <button type="button" className={primary} onClick={() => void run(async () => { await api.saveSettings(s, category); window.dispatchEvent(new Event('outreach-settings-saved')); }, 'Mensagens e fotos salvas.')}>Salvar mensagens e fotos</button>
    </fieldset>
  );
}

export function BotContent(props: TabProps) {
  const { list, active } = useCategories();
  const [id, setId] = useState('global');
  const [name, setName] = useState('');

  const create = () =>
    void props.run(async () => {
      const newId = `cat-${Date.now().toString(36)}`;
      await api.saveSettings({ name: name.trim(), firstMessage: '', followUpMessage: '', firstImage: null, extraImages: [], overrideCampaigns: false, interestWords: '' }, newId);
      window.dispatchEvent(new Event('outreach-settings-saved'));
      setId(newId);
      setName('');
    }, 'Categoria criada.');

  return (
    <div className="space-y-3">
      <div className={card}>
        <label className="block text-sm font-bold">Categoria
          <select className={input} value={id} onChange={(e) => setId(e.target.value)}>
            {list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {props.canManage && (
          <div className="flex flex-wrap gap-2">
            <input className={input} maxLength={60} aria-label="Nome da nova categoria" placeholder="Nova categoria, ex.: Salão de beleza" value={name} onChange={(e) => setName(e.target.value)} />
            <button type="button" className={secondary} disabled={props.busy || name.trim().length < 2} onClick={create}>Criar categoria</button>
          </div>
        )}
        <p className="text-sm">Rodando agora: <strong>{active.name}</strong></p>
        {props.canManage && id !== active.id && (
          <button type="button" className={primary} disabled={props.busy} onClick={() => void props.run(async () => {
            await api.activate(id);
            window.dispatchEvent(new Event('outreach-settings-saved'));
          }, 'Categoria trocada. Agora cadastre os contatos e inicie ou mantenha a campanha dela.')}>Rodar esta categoria</button>
        )}
      </div>
      <CategoryContent key={id} category={id} {...props} />
    </div>
  );
}
