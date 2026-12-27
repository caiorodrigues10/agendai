import React, { useState } from 'react';
import { adminOutreachApi as api } from '../../../infra/adminOutreachApi';
import { CategorySelect } from './CategorySelect';
import { autoSend } from './autoSend';
import { isValidPhone, parseList } from './phone';
import { ACCEPTED_FILES, readContacts } from './readContacts';
import { card, input, primary, secondary, type TabProps } from './shared';
import { useCategories } from './useCategories';

export function AddContacts({ busy, run }: Pick<TabProps, 'busy' | 'run'>) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [list, setList] = useState('');
  const [source, setSource] = useState('');
  const [result, setResult] = useState('');
  const [auto, setAuto] = useState(true);
  const { list: categories, active, channel } = useCategories();
  const [chosen, setChosen] = useState('');
  const category = channel || chosen || active.id;
  const live = active.id === category || Boolean(categories.find((c) => c.id === category)?.ownNumber);
  const afterSave = async () => (auto && live ? ` ${await autoSend(category)}` : '');
  const rows = parseList(list);
  const valid = rows.filter((r) => r.valid);

  const save = (text: string, clear: () => void) =>
    run(async () => {
      const r = await api.importLeads(text, source.trim(), category);
      clear();
      const next = await afterSave().catch(() => ' Contato salvo. Confira a campanha antes de tentar iniciar de novo.');
      setResult(`${r.imported} adicionados, ${r.alreadyExisted} já existiam, ${r.optedOutIgnored} tinham saído, ${r.invalid} inválidos.${next}`);
    });

  const [fileNote, setFileNote] = useState('');

  // O back-end aceita até 2.000 por envio. O que não for salvo continua na caixa de texto.
  const saveRows = async (all: ReturnType<typeof parseList>) => {
    const good = all.filter((r) => r.valid);
    const total = { imported: 0, alreadyExisted: 0, optedOutIgnored: 0, invalid: 0 };
    setList(all.map((r) => r.line).join('\n'));
    for (let i = 0; i < good.length; i += 2000) {
      setResult(`Salvando ${i} de ${good.length}…`);
      const r = await api.importLeads(good.slice(i, i + 2000).map((v) => `${v.name};${v.phone}`).join('\n'), source.trim(), category);
      total.imported += r.imported;
      total.alreadyExisted += r.alreadyExisted;
      total.optedOutIgnored += r.optedOutIgnored;
      total.invalid += r.invalid;
    }
    const bad = all.filter((r) => !r.valid);
    setList(bad.map((r) => r.line).join('\n'));
    const summary = `${total.imported} adicionados, ${total.alreadyExisted} já existiam, ${total.optedOutIgnored} tinham saído, ${total.invalid + bad.length} inválidos.`;
    setResult(summary);
    const next = await afterSave().catch(() => 'Os contatos foram salvos, mas o envio não ligou. Confira a aba Campanhas.');
    setResult(`${summary}${next}`);
  };

  /** Planilha escolhida = contatos cadastrados, sem outro clique. */
  const importFiles = (files: File[]) => {
    if (busy || files.length === 0) return;
    void run(async () => {
      setResult('');
      setFileNote('Lendo arquivos…');
      const notes: string[] = [];
      const lines: string[] = [];
      for (const file of files) {
        try {
          const found = await readContacts(file);
          found.forEach((line) => lines.push(line));
          notes.push(`${file.name}: ${found.length} contatos lidos.`);
        } catch (e) {
          notes.push(`${file.name}: ${e instanceof Error ? e.message : 'não foi possível ler.'}`);
        }
      }
      setFileNote(notes.join(' '));
      if (lines.length > 0) await saveRows(parseList([list, ...lines].filter(Boolean).join('\n')));
    });
  };

  const saveAll = () => run(() => saveRows(rows));

  return (
    <div className={card}>
      <h2 className="text-lg font-bold">Adicionar contatos</h2>
      {!channel && <CategorySelect list={categories} value={category} onChange={setChosen} />}
      {!live && <p className="text-sm text-warning">Esta categoria está inativa. Os contatos serão apenas cadastrados.</p>}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={auto && live} disabled={busy || !live} onChange={(e) => setAuto(e.target.checked)} />
        Começar a enviar a mensagem pronta assim que os contatos forem salvos
      </label>
      <input className={input} maxLength={120} aria-label="Origem" placeholder="De onde vieram? Ex.: indicações (opcional)" value={source} onChange={(e) => setSource(e.target.value)} />
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void save(`${name.replace(/[;,]/g, ' ')};${phone.replace(/[;,]/g, '')}`, () => { setName(''); setPhone(''); }); }}>
        <input className={`${input} flex-1 basis-40`} aria-label="Nome" placeholder="Nome" value={name} onChange={(e) => setName(e.target.value)} />
        <input className={`${input} flex-1 basis-40`} inputMode="tel" aria-label="Telefone" placeholder="(11) 91234-5678" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <button type="submit" className={primary} disabled={busy || !isValidPhone(phone)}>{auto ? 'Adicionar e enviar' : 'Adicionar'}</button>
      </form>
      {phone.replace(/\D/g, '').length >= 10 && !isValidPhone(phone) && <p className="text-sm text-danger">Confira o DDD e o número do celular.</p>}

      <label
        className="block cursor-pointer rounded-2xl border-2 border-dashed border-border p-6 text-center text-sm hover:border-accent"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); importFiles(Array.from(e.dataTransfer.files)); }}
      >
        <strong className="block">Arraste planilhas aqui, ou clique para escolher: o cadastro é automático</strong>
        <span className="text-text-muted">Excel (.xlsx), CSV, TXT ou contatos do celular (.vcf). Vários arquivos de uma vez.</span>
        <input type="file" multiple accept={ACCEPTED_FILES} disabled={busy} className="sr-only" onChange={(e) => { importFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
      </label>
      {fileNote && <p role="status" className="text-sm">{fileNote}</p>}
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
            <button type="button" className={primary} disabled={busy || valid.length === 0} onClick={saveAll}>{auto && live ? 'Salvar e enviar para' : 'Salvar'} {valid.length} contatos</button>
            <button type="button" className={secondary} onClick={() => setList('')}>Limpar</button>
          </div>
        </>
      )}
      {result && <p role="status" className="rounded-xl bg-surface-2 p-3 text-sm">{result}</p>}
    </div>
  );
}
