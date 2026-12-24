import React, { useCallback, useEffect, useState } from 'react';
import {
  adminOutreachApi as api,
  type OutreachCampaign,
  type OutreachLead,
  type OutreachOverview,
  type OutreachRecipient,
  type Paged,
} from '../../infra/adminOutreachApi';
import { SectionError } from '../../components/patterns';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { INTERNAL_PERMISSIONS, hasInternalPermission } from '../../utils/internalPermissions';
import { WhatsAppTabs } from './WhatsAppTabs';

const LABEL: Record<string, string> = {
  NEW: 'Novo', SENT: 'Enviado', REPLIED: 'Respondeu', OPTED_OUT: 'Saiu da lista', INVALID: 'Número inválido',
  DRAFT: 'Rascunho', RUNNING: 'Enviando', PAUSED: 'Pausada', COMPLETED: 'Concluída', CANCELED: 'Cancelada',
  PENDING: 'Na fila', SENDING: 'Enviando', FAILED: 'Falhou', SKIPPED: 'Pulado',
};
const STATE = { open: 'Conectado', connecting: 'Conectando', close: 'Desconectado', unreachable: 'Sem resposta' };
const input = 'w-full min-h-11 rounded border border-border bg-transparent px-3 py-2 text-sm';
const primary = 'min-h-11 rounded bg-accent px-4 text-sm font-bold text-accent-fg hover:bg-accent-hover disabled:opacity-60';
const secondary = 'min-h-11 rounded border border-border px-3 text-sm disabled:opacity-60';
const box = 'space-y-3 rounded border border-border p-4';

interface Confirm { title: string; message: string; run: () => Promise<unknown> }

function Pager({ meta, onPage }: { meta: Paged<unknown>['meta']; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(meta.total / meta.limit));
  if (pages === 1) return null;
  return (
    <div className="flex items-center gap-2 text-sm">
      <button type="button" className={secondary} disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Anterior</button>
      <span>Página {meta.page} de {pages}</span>
      <button type="button" className={secondary} disabled={meta.page >= pages} onClick={() => onPage(meta.page + 1)}>Próxima</button>
    </div>
  );
}

export const WhatsAppOutreachPage: React.FC = () => {
  const { user } = useAuth();
  const canManage = hasInternalPermission(user?.internalPermissions, INTERNAL_PERMISSIONS.WHATSAPP_MANAGE);

  const [overview, setOverview] = useState<OutreachOverview | null>(null);
  const [leads, setLeads] = useState<Paged<OutreachLead> | null>(null);
  const [campaigns, setCampaigns] = useState<Paged<OutreachCampaign> | null>(null);
  const [recipients, setRecipients] = useState<(Paged<OutreachRecipient> & { id: string }) | null>(null);
  const [leadPage, setLeadPage] = useState(1);
  const [campaignPage, setCampaignPage] = useState(1);
  const [status, setStatus] = useState('');
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');

  const [list, setList] = useState('');
  const [source, setSource] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [preview, setPreview] = useState('');
  const [limit, setLimit] = useState('');
  const [phone, setPhone] = useState('');
  const [pairing, setPairing] = useState<{ qr: string | null; code: string | null } | null>(null);

  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  const load = useCallback(async () => {
    try {
      const [o, l, c] = await Promise.all([
        api.overview(),
        api.leads(leadPage, status, search),
        api.campaigns(campaignPage),
      ]);
      setOverview(o);
      setLeads(l);
      setCampaigns(c);
      setLoadError('');
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Não foi possível carregar.');
    }
  }, [leadPage, status, search, campaignPage]);

  useEffect(() => { void load(); }, [load]);

  const connected = overview?.instance.state === 'open';
  const live = Boolean(pairing && !connected) || Boolean(campaigns?.data.some((c) => c.status === 'RUNNING'));
  useEffect(() => {
    if (!live) return undefined;
    const timer = window.setInterval(() => void load(), 10_000);
    return () => window.clearInterval(timer);
  }, [live, load]);

  const run = async (task: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
      if (done) setNotice(done);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível concluir.');
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const importList = () =>
    run(async () => {
      const r = await api.importLeads(list, source.trim());
      setList('');
      setNotice(`${r.imported} adicionados, ${r.alreadyExisted} já existiam, ${r.optedOutIgnored} tinham saído, ${r.invalid} inválidos.`);
    });

  const readFile = async (file?: File) => {
    if (file) setList(await file.text());
  };

  const connect = () =>
    run(async () => {
      const r = await api.provision(phone.trim() || undefined);
      setPairing({ qr: r.qrBase64, code: r.pairingCode });
      if (!r.webhookRegistered) setError('O webhook não foi registrado: o "SAIR" não será recebido. Não inicie campanhas antes de corrigir.');
    });

  const showRecipients = (id: string, page = 1) =>
    run(async () => setRecipients({ id, ...(await api.recipients(id, page)) }));

  if (!overview) {
    return loadError
      ? <SectionError message={loadError} onRetry={load} />
      : <div className="p-6 text-text-muted">Carregando…</div>;
  }

  return (
    <div className="p-6 space-y-4">
      <WhatsAppTabs />
      <h1 className="text-xl font-bold">Divulgação</h1>
      <p className="text-sm text-text-muted">
        WhatsApp: {STATE[overview.instance.state]}. Hoje: {overview.sentToday} de {overview.limits.dailyLimit} envios,
        das {overview.limits.windowStartHour}h às {overview.limits.windowEndHour}h. Contatos novos na fila: {overview.leads.NEW ?? 0}.
      </p>
      {loadError && <p role="alert" className="text-sm text-danger">{loadError}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}

      {canManage && !connected && (
        <section className={box}>
          <h2 className="font-bold">Conectar o número de divulgação</h2>
          {!overview.instance.configured ? (
            <p className="text-sm">Defina EVOLUTION_OUTREACH_INSTANCE_NAME no servidor para liberar a conexão.</p>
          ) : (
            <>
              <input className={input} aria-label="Número do chip" placeholder="Número com DDI (vazio para usar QR code)" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <button type="button" className={primary} disabled={busy} onClick={connect}>Conectar</button>
              {pairing?.code && <p className="text-sm">Código de pareamento: <strong>{pairing.code}</strong></p>}
              {pairing?.qr && (
                <img className="h-64 w-64" alt="QR code de conexão" src={pairing.qr.startsWith('data:') ? pairing.qr : `data:image/png;base64,${pairing.qr}`} />
              )}
            </>
          )}
        </section>
      )}
      {canManage && connected && (
        <button type="button" className={secondary} onClick={() => setConfirm({ title: 'Desconectar número', message: 'Os envios param até você conectar de novo.', run: async () => { await api.logout(); setPairing(null); } })}>
          Desconectar número
        </button>
      )}

      <section className={box}>
        <h2 className="font-bold">Contatos</h2>
        {canManage && (
          <>
            <textarea className={input} rows={5} aria-label="Lista de contatos" placeholder={'Um por linha:\nMaria;11912345678\n11987654321'} value={list} onChange={(e) => setList(e.target.value)} />
            <input type="file" accept=".csv,.txt" aria-label="Arquivo CSV" className="text-sm" onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = ''; }} />
            <input className={input} maxLength={120} aria-label="Origem" placeholder="Origem (ex.: indicações)" value={source} onChange={(e) => setSource(e.target.value)} />
            <button type="button" className={primary} disabled={busy || !list.trim()} onClick={importList}>Adicionar contatos</button>
          </>
        )}
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setSearch(typed.trim()); setLeadPage(1); }}>
          <input className={`${input} max-w-xs`} maxLength={80} aria-label="Buscar contato" placeholder="Nome ou telefone" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <select className={`${input} max-w-48`} aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setLeadPage(1); }}>
            <option value="">Todos os status</option>
            {['NEW', 'SENT', 'REPLIED', 'OPTED_OUT', 'INVALID'].map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}
          </select>
          <button type="submit" className={secondary}>Buscar</button>
        </form>
        {leads?.data.length === 0 && <p className="text-sm text-text-muted">Nenhum contato encontrado.</p>}
        <ul className="space-y-2">
          {leads?.data.map((lead) => (
            <li key={lead.id} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="flex-1">{lead.name || 'Sem nome'}, {lead.phone} ({LABEL[lead.status]}{lead.source ? `, ${lead.source}` : ''})</span>
              {canManage && lead.status !== 'OPTED_OUT' && (
                <button type="button" className={secondary} onClick={() => setConfirm({ title: 'Bloquear contato', message: `${lead.name || lead.phone} não receberá mais mensagens.`, run: () => api.optOut(lead.id) })}>Bloquear</button>
              )}
            </li>
          ))}
        </ul>
        {leads && <Pager meta={leads.meta} onPage={setLeadPage} />}
      </section>

      {canManage && (
        <section className={box}>
          <h2 className="font-bold">Nova campanha</h2>
          <input className={input} maxLength={160} aria-label="Nome da campanha" placeholder="Nome da campanha" value={name} onChange={(e) => setName(e.target.value)} />
          <textarea className={input} rows={4} maxLength={1000} aria-label="Mensagem" placeholder="{Olá|Oi} {{nome}}! ..." value={message} onChange={(e) => { setMessage(e.target.value); setPreview(''); }} />
          <p className="text-xs text-text-muted">{'Use {{nome}}, {{link}} e variações como {Olá|Oi}. Mínimo de 20 caracteres. O aviso para sair da lista é incluído automaticamente.'}</p>
          <input className={input} type="url" aria-label="Imagem" placeholder="Link da imagem (https), opcional" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondary} disabled={busy || !message.trim()} onClick={() => run(async () => setPreview((await api.preview(message)).text))}>Ver prévia</button>
            <button type="button" className={primary} disabled={busy || name.trim().length < 3 || message.trim().length < 20} onClick={() => run(async () => { await api.create({ name, message, ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}) }); setName(''); setMessage(''); setImageUrl(''); setPreview(''); setCampaignPage(1); }, 'Rascunho salvo.')}>Salvar rascunho</button>
          </div>
          {preview && <p className="whitespace-pre-wrap rounded border border-border p-3 text-sm">{preview}</p>}
        </section>
      )}

      <section className={box}>
        <h2 className="font-bold">Campanhas</h2>
        {canManage && (
          <input className={`${input} max-w-xs`} type="number" min={1} max={5000} aria-label="Limite de contatos" placeholder="Máximo de contatos ao iniciar" value={limit} onChange={(e) => setLimit(e.target.value)} />
        )}
        {campaigns?.data.length === 0 && <p className="text-sm text-text-muted">Nenhuma campanha ainda.</p>}
        <ul className="space-y-3">
          {campaigns?.data.map((c) => (
            <li key={c.id} className="space-y-2 border-t border-border pt-3 text-sm">
              <p><strong>{c.name}</strong> ({LABEL[c.status]}): {c.sentCount} de {c.recipientCount} enviados, {c.failedCount} falhas, {c.skippedCount} pulados.</p>
              {c.pauseReason && <p className="text-danger">{c.pauseReason}</p>}
              <div className="flex flex-wrap gap-2">
                {canManage && c.status === 'DRAFT' && (
                  <button type="button" className={primary} disabled={!connected} onClick={() => setConfirm({ title: 'Iniciar campanha', message: `Os envios de "${c.name}" começam dentro da janela e da cota diária.`, run: () => api.action(c.id, 'start', limit ? { limit: Number(limit) } : {}) })}>Iniciar</button>
                )}
                {canManage && c.status === 'RUNNING' && <button type="button" className={secondary} disabled={busy} onClick={() => run(() => api.action(c.id, 'pause'))}>Pausar</button>}
                {canManage && c.status === 'PAUSED' && <button type="button" className={primary} disabled={busy} onClick={() => run(() => api.action(c.id, 'resume'))}>Retomar</button>}
                {canManage && ['DRAFT', 'RUNNING', 'PAUSED'].includes(c.status) && (
                  <button type="button" className={secondary} onClick={() => setConfirm({ title: 'Cancelar campanha', message: `"${c.name}" não poderá ser retomada.`, run: () => api.action(c.id, 'cancel') })}>Cancelar</button>
                )}
                <button type="button" className={secondary} onClick={() => showRecipients(c.id)}>Ver destinatários</button>
              </div>
              {recipients?.id === c.id && (
                <>
                  {recipients.data.length === 0 && <p className="text-text-muted">Sem destinatários ainda.</p>}
                  <ul>
                    {recipients.data.map((r) => (
                      <li key={r.id}>{r.lead.name || r.lead.phone}: {LABEL[r.status] ?? r.status}{r.error ? ` (${r.error})` : ''}</li>
                    ))}
                  </ul>
                  <Pager meta={recipients.meta} onPage={(page) => void showRecipients(c.id, page)} />
                </>
              )}
            </li>
          ))}
        </ul>
        {campaigns && <Pager meta={campaigns.meta} onPage={setCampaignPage} />}
      </section>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        loading={busy}
        onConfirm={() => { if (confirm) void run(confirm.run); }}
        onCancel={() => { if (!busy) setConfirm(null); }}
      />
    </div>
  );
};
export default WhatsAppOutreachPage;
