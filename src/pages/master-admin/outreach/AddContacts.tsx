import React, { useState } from 'react';
import { adminOutreachApi as api } from '../../../infra/adminOutreachApi';
import { isValidPhone, parseList } from './phone';
import { card, input, primary, secondary, type TabProps } from './shared';

export function AddContacts({ busy, run }: Pick<TabProps, 'busy' | 'run'>) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [list, setList] = useState('');
  const [source, setSource] = useState('');
  const [result, setResult] = useState('');
  const rows = parseList(list);
  const valid = rows.filter((r) => r.valid);

  const save = (text: string, clear: () => void) =>
    run(async () => {
      const r = await api.importLeads(text, source.trim());
      clear();
      setResult(`${r.imported} adicionados, ${r.alreadyExisted} já existiam, ${r.optedOutIgnored} tinham saído, ${r.invalid} inválidos.`);
    });

  const readFile = async (file?: File) => {
    if (!file) return;
    const text = await file.text();
    setList((current) => (current ? `${current}\n${text}` : text));
  };

  return (
    <div className={card}>
      <h2 className="text-lg font-bold">Adicionar contatos</h2>
      <input className={input} maxLength={120} aria-label="Origem" placeholder="De onde vieram? Ex.: indicações (opcional)" value={source} onChange={(e) => setSource(e.target.value)} />
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void save(`${name.replace(/[;,]/g, ' ')};${phone.replace(/[;,]/g, '')}`, () => { setName(''); setPhone(''); }); }}>
        <input className={`${input} flex-1 basis-40`} aria-label="Nome" placeholder="Nome" value={name} onChange={(e) => setName(e.target.value)} />
        <input className={`${input} flex-1 basis-40`} inputMode="tel" aria-label="Telefone" placeholder="(11) 91234-5678" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <button type="submit" className={primary} disabled={busy || !isValidPhone(phone)}>Adicionar</button>
      </form>
      {phone.replace(/\D/g, '').length >= 10 && !isValidPhone(phone) && <p className="text-sm text-danger">Confira o DDD e o número do celular.</p>}

      <label
        className="block cursor-pointer rounded-2xl border-2 border-dashed border-border p-6 text-center text-sm hover:border-accent"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); void readFile(e.dataTransfer.files[0]); }}
      >
        <strong className="block">Arraste um CSV aqui ou clique para escolher</strong>
        <span className="text-text-muted">Colunas: nome e telefone</span>
        <input type="file" accept=".csv,.txt" className="sr-only" onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      <textarea className={input} rows={3} aria-label="Colar lista" placeholder="Ou cole a lista, um contato por linha" value={list} onChange={(e) => setList(e.target.value)} />

      {rows.length > 0 && (
        <>
          <p className="text-sm font-bold">{valid.length} prontos para salvar, {rows.length - valid.length} com problema</p>
          <ul className="max-h-56 divide-y divide-border overflow-auto rounded-xl border border-border text-sm">
            {[...rows].sort((a, b) => Number(a.valid) - Number(b.valid)).slice(0, 100).map((r, i) => (
              <li key={`${i}-${r.line}`} className={`flex justify-between gap-2 px-3 py-2 ${r.valid ? '' : 'text-danger'}`}>
                <span className="truncate">{r.name || 'Sem nome'}</span>
                <span>{r.phone || r.line}{r.valid ? '' : ' (inválido)'}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} disabled={busy || valid.length === 0 || valid.length > 2000} onClick={() => save(valid.map((r) => `${r.name};${r.phone}`).join('\n'), () => setList(''))}>Salvar {valid.length} contatos</button>
            <button type="button" className={secondary} onClick={() => setList('')}>Limpar</button>
          </div>
          {valid.length > 2000 && <p className="text-sm text-danger">Envie no máximo 2.000 por vez.</p>}
        </>
      )}
      {result && <p role="status" className="rounded-xl bg-surface-2 p-3 text-sm">{result}</p>}
    </div>
  );
}
