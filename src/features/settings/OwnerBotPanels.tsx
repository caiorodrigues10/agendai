import React from 'react';
import {
  ownerBotActionLabel,
  OWNER_BOT_ALERT_LABELS,
  OWNER_BOT_ALERT_TYPES,
  type OwnerBotActionLogEntry,
  type OwnerBotAlertType,
  type OwnerBotCatalog,
  type OwnerBotPreferences,
  type OwnerBotStatus,
} from '../../infra/ownerBotApi';
import { Button } from '../../components/ui/Button';
import {
  LuBan as Ban,
  LuCheck as Check,
} from 'react-icons/lu';

export function formatDateTime(value: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export const CapabilitiesList: React.FC<{ highlights: string[] }> = ({ highlights }) => (
  <div className="mb-4">
    <p className="text-sm font-bold text-text-primary mb-2">O que posso fazer por aqui</p>
    <ul className="space-y-1.5">
      {highlights.map(item => (
        <li key={item} className="text-sm text-text-secondary flex items-start gap-2">
          <Check size={14} className="mt-0.5 text-success shrink-0" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  </div>
);

export const RecentActionsList: React.FC<{ actions: OwnerBotStatus['recentActions'] }> = ({
  actions,
}) => {
  const today = new Date();
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  const days = new Map<string, typeof actions>();
  actions.slice(0, 5).forEach(action => {
    const date = new Date(action.createdAt);
    const key = date.toDateString();
    const label =
      key === today.toDateString()
        ? 'Hoje'
        : key === yesterday.toDateString()
          ? 'Ontem'
          : date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
    days.set(label, [...(days.get(label) ?? []), action]);
  });

  return (
    <div>
      <p className="text-sm font-bold text-text-primary mb-3">Últimas ações pelo assistente</p>
      <div className="space-y-4" data-testid="owner-bot-history">
        {Array.from(days).map(([day, items]) => (
          <div key={day}>
            <p className="mb-1.5 text-xs font-semibold text-text-muted">{day}</p>
            <ul className="divide-y divide-border rounded-xl border border-border">
              {items.map(action => {
                const failed = ['BLOCKED', 'FAILED', 'ERROR'].includes(action.status);
                return (
                  <li key={action.id} className="flex items-center gap-3 px-3 py-2.5">
                    <span
                      aria-hidden="true"
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        failed ? 'bg-border text-text-secondary' : 'bg-accent/10 text-success'
                      }`}
                    >
                      {failed ? '!' : <Check size={14} />}
                    </span>
                    <span className="min-w-0 flex-1 text-sm text-text-primary">
                      {ownerBotActionLabel(action.action)}
                      {failed && <span className="block text-xs text-text-muted">Não concluída</span>}
                    </span>
                    <time dateTime={action.createdAt} className="text-xs tabular-nums text-text-muted">
                      {new Date(action.createdAt).toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};

const PANEL_ANIMATION = `
@media (prefers-reduced-motion: no-preference) {
  .ob-reveal { animation: ob-reveal .25s ease-out both; }
}
@keyframes ob-reveal { from { opacity: 0; transform: translateY(-6px) } to { opacity: 1; transform: none } }
`;

const PreferenceRow: React.FC<{
  icon: string;
  title: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: (checked: boolean) => void;
  children?: React.ReactNode;
}> = ({ icon, title, hint, checked, disabled, onToggle, children }) => (
  <div
    className={`rounded-xl border p-3 transition-colors ${checked ? 'border-accent/40 bg-accent/5' : 'border-border'}`}
  >
    <label className="flex cursor-pointer items-center gap-3">
      <span aria-hidden="true" className="text-2xl">{icon}</span>
      <span className="flex-1">
        <span className="block text-sm font-bold text-text-primary">{title}</span>
        <span className="block text-xs text-text-muted">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={e => onToggle(e.target.checked)}
      />
      <span
        aria-hidden="true"
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-focus ${checked ? 'bg-accent' : 'bg-border-strong'}`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`}
        />
      </span>
    </label>
    {checked && children ? <div className="ob-reveal mt-3 pl-11">{children}</div> : null}
  </div>
);

export const PreferencesPanel: React.FC<{
  prefs: OwnerBotPreferences;
  onPatch: (patch: Partial<OwnerBotPreferences>) => void;
  onSave: () => void;
  disabled?: boolean;
}> = ({ prefs, onPatch, onSave, disabled }) => {
  // Nenhum salvo = todos ligados (regra do back-end).
  const chosen = OWNER_BOT_ALERT_TYPES.filter(t => prefs.alertTypes.includes(t));
  const activeTypes = chosen.length > 0 ? chosen : OWNER_BOT_ALERT_TYPES;
  const toggleAlertType = (type: OwnerBotAlertType) => {
    const next = activeTypes.includes(type)
      ? activeTypes.filter(t => t !== type)
      : [...activeTypes, type];
    // Para desligar tudo existe a chave "Alertas proativos".
    if (next.length === 0) return;
    onPatch({ alertTypes: next.length === OWNER_BOT_ALERT_TYPES.length ? [] : next });
  };
  const timeField = (label: string, value: string, onChange: (value: string) => void) => (
    <label className="flex items-center gap-2 text-sm text-text-secondary">
      {label}
      <input
        type="time"
        value={value}
        disabled={disabled}
        onChange={e => onChange(e.target.value)}
        className="rounded-lg border border-border bg-surface px-2 py-1 text-text-primary"
      />
    </label>
  );

  return (
    <div className="mb-4 space-y-2 rounded-2xl border border-border bg-bg p-4" data-testid="owner-bot-prefs">
      <style>{PANEL_ANIMATION}</style>
      <p className="text-base font-bold text-text-primary">Preferências do assistente</p>
      <p className="pb-1 text-xs text-text-muted">Escolha o que o robô manda para você e toque em salvar.</p>

      <PreferenceRow
        icon="☀️"
        title="Enviar briefing de manhã"
        hint="Sua agenda do dia, logo cedo."
        checked={prefs.briefingEnabled}
        disabled={disabled}
        onToggle={briefingEnabled => onPatch({ briefingEnabled })}
      >
        {timeField('Enviar às', prefs.briefingTime, briefingTime => onPatch({ briefingTime }))}
      </PreferenceRow>
      <PreferenceRow
        icon="🌙"
        title="Enviar resumo à noite"
        hint="Como foi o dia no salão."
        checked={prefs.summaryEnabled}
        disabled={disabled}
        onToggle={summaryEnabled => onPatch({ summaryEnabled })}
      >
        {timeField('Enviar às', prefs.summaryTime, summaryTime => onPatch({ summaryTime }))}
      </PreferenceRow>
      <PreferenceRow
        icon="🔔"
        title="Alertas proativos"
        hint="Avisos na hora em que algo precisa de atenção."
        checked={prefs.alertsEnabled}
        disabled={disabled}
        onToggle={alertsEnabled => onPatch({ alertsEnabled })}
      >
        <div className="flex flex-wrap gap-2" data-testid="owner-bot-alert-types">
          {OWNER_BOT_ALERT_TYPES.map(type => {
            const on = activeTypes.includes(type);
            return (
              <button
                key={type}
                type="button"
                aria-pressed={on}
                disabled={disabled}
                onClick={() => toggleAlertType(type)}
                className={`flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                  on ? 'border-accent bg-accent text-accent-fg' : 'border-border text-text-secondary'
                }`}
              >
                {on && <Check size={12} />}
                {OWNER_BOT_ALERT_LABELS[type]}
              </button>
            );
          })}
        </div>
      </PreferenceRow>

      <Button type="button" disabled={disabled} onClick={onSave} className="mt-2 flex w-full items-center justify-center gap-2">
        <Check size={16} /> Salvar preferências
      </Button>
    </div>
  );
};

const CATEGORY_ICONS: Record<string, string> = {
  AGENDA: '📅',
  CLIENTES: '👥',
  FINANCEIRO: '💰',
  EQUIPE: '✂️',
  ESTOQUE: '📦',
  SERVICOS: '🧾',
  MARKETING: '📣',
  OPERACAO: '🏪',
  CONTA: '⚙️',
};

export const CatalogPanel: React.FC<{ catalog: OwnerBotCatalog; botPhone?: string | null }> = ({
  catalog,
  botPhone,
}) => (
  <div className="mb-4 rounded-2xl border border-border bg-bg p-4" data-testid="owner-bot-catalog">
    <style>{PANEL_ANIMATION}</style>
    <p className="text-base font-bold text-text-primary">
      O que o assistente sabe fazer por aqui ({catalog.total})
    </p>
    <p className="mb-3 text-xs text-text-muted">
      Toque em um assunto{botPhone ? ' e depois em uma frase para enviar no WhatsApp.' : ' para ver exemplos.'}
    </p>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {catalog.categories.map(cat => (
        <details key={cat.id} className="group rounded-xl border border-border bg-surface open:col-span-full open:border-accent/50">
          <summary className="flex cursor-pointer list-none items-center gap-2 p-3 transition hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="text-xl">{CATEGORY_ICONS[cat.id] ?? '💬'}</span>
            <span className="flex-1 text-sm font-bold text-text-primary">{cat.label}</span>
            <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent">{cat.commands.length}</span>
          </summary>
          <ul className="ob-reveal grid gap-2 p-3 pt-0 sm:grid-cols-2">
            {cat.commands.map(cmd => {
              const example = cmd.examples[0];
              return (
                <li key={cmd.id} className="rounded-lg border border-border bg-bg p-3">
                  <p className="text-sm text-text-primary">{cmd.description}</p>
                  <p className="mb-2 text-xs text-text-muted">{cmd.riskLabel}</p>
                  {example && botPhone ? (
                    <a
                      href={`https://wa.me/${botPhone}?text=${encodeURIComponent(example)}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-block rounded-2xl rounded-br-sm bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/25"
                    >
                      {example}
                    </a>
                  ) : example ? (
                    <span className="inline-block rounded-2xl bg-surface-2 px-3 py-1.5 text-xs text-text-secondary">{example}</span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </details>
      ))}
    </div>
  </div>
);

export const ActionLogsPanel: React.FC<{ logs: OwnerBotActionLogEntry[] }> = ({ logs }) => (
  <div className="rounded-xl border border-border bg-bg p-4 mb-4" data-testid="owner-bot-audit">
    <p className="text-sm font-bold text-text-primary mb-2">Auditoria de ações</p>
    <ul className="space-y-1">
      {logs.map(log => (
        <li key={log.id} className="text-xs text-text-secondary flex justify-between gap-3">
          <span>
            {ownerBotActionLabel(log.action)}
            {log.riskClass ? ` · ${log.riskClass}` : ''} · {log.status}
          </span>
          <span className="text-text-muted">{formatDateTime(log.createdAt)}</span>
        </li>
      ))}
    </ul>
  </div>
);

/** Bloqueio/desbloqueio do assistente (estado vindo das preferências). */
export const BlockingSection: React.FC<{
  busy: boolean;
  onUnblock: () => void;
}> = ({ busy, onUnblock }) => {
  return (
    <div
      className="rounded-xl border border-danger/30 bg-danger/5 p-4 mb-4"
      data-testid="owner-bot-blocked"
    >
      <p className="text-sm font-bold text-danger flex items-center gap-2">
        <Ban size={16} /> WhatsApp desconectado
      </p>
      <p className="text-sm text-text-secondary mt-1">
        O robô não responde nem envia avisos. Para voltar a usar, toque em Reconectar.
      </p>
      <div className="mt-3">
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={onUnblock}
          className="flex items-center gap-2"
        >
          <Check size={16} /> Reconectar
        </Button>
      </div>
    </div>
  );
};
