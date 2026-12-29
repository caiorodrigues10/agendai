import React, { useEffect, useState } from 'react';
import { adminOutreachApi as api, type FinderStatus } from '../../../infra/adminOutreachApi';
import { card, input, primary, type TabProps } from './shared';

const when = (at: number | null) => (at ? new Date(at).toLocaleString('pt-BR') : 'ainda não rodou');

/** Andamento do robô que procura contatos. */
export function ContactRobot({ canManage, busy, run }: Omit<TabProps, 'ask'>) {
  const [status, setStatus] = useState<FinderStatus | null>(null);
  const [link, setLink] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    const load = () => {
      if (document.hidden) return;
      api.finder()
        .then((data) => { if (current) { setStatus(data); setFailed(false); } })
        .catch(() => { if (current) setFailed(true); });
    };
    load();
    const timer = window.setInterval(load, 15_000);
    return () => { current = false; window.clearInterval(timer); };
  }, []);

  const receita = status?.receita;
  const save = () => run(async () => {
    setStatus(await api.saveFinderLink(link.trim()));
    setLink('');
  }, 'Endereço salvo. O robô tenta de novo em alguns minutos.');

  return (
    <section className={card} aria-label="Robô de contatos">
      <h2 className="text-lg font-bold">Robô de contatos</h2>
      {failed && <p role="alert" className="text-sm text-danger">Não foi possível consultar o robô.</p>}
      {status && receita && (
        <>
          <p className="text-sm">
            <strong className="text-2xl tabular-nums">{receita.added.toLocaleString('pt-BR')}</strong> contatos novos da Receita
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
            <div className="h-full rounded-full bg-accent transition-[width] duration-700 ease-out" style={{ width: `${(receita.filesDone / receita.files) * 100}%` }} />
          </div>
          <p className="text-xs text-text-muted">
            Base {receita.month ?? 'ainda não localizada'}: {receita.filesDone} de {receita.files} arquivos
            {receita.linesRead > 0 && `, ${receita.linesRead.toLocaleString('pt-BR')} linhas do atual`}. Última atividade: {when(receita.lastRunAt)}.
          </p>
          <p className="text-xs text-text-muted">Mapa aberto: próximo estado é o {status.map.statesDone + 1}º de 27. Última busca: {when(status.map.lastRunAt)}.</p>
          {status.overture && (
            <p className="text-xs text-text-muted">
              Overture Maps: {status.overture.added.toLocaleString('pt-BR')} contatos novos, {status.overture.filesDone} de {status.overture.files || '?'} arquivos.
              {status.overture.error && <span className="block text-danger">{status.overture.error}</span>}
            </p>
          )}
          {status.sites && (
            <p className="text-xs text-text-muted">
              Sites dos salões: {status.sites.added.toLocaleString('pt-BR')} contatos novos em {status.sites.read.toLocaleString('pt-BR')} sites lidos. Última leitura: {when(status.sites.lastRunAt)}.
            </p>
          )}
          {receita.error && <p role="alert" className="text-sm text-danger">{receita.error}</p>}
          {canManage && (
            <details>
              <summary className="min-h-11 cursor-pointer py-3 text-sm">Endereço da Receita mudou?</summary>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input className={input} aria-label="Novo link da base da Receita" maxLength={300} placeholder="https://arquivos.receitafederal.gov.br/index.php/s/..." value={link} onChange={(e) => setLink(e.target.value)} />
                <button type="button" className={primary} disabled={busy || !link.trim()} onClick={save}>Salvar link</button>
              </div>
            </details>
          )}
        </>
      )}
    </section>
  );
}
